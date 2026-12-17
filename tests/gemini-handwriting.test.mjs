import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import route from '../api/gemini-handwriting.mjs';

const secret = 'a'.repeat(64);
const accessCode = 'a-long-test-passcode';
const digest = value => createHash('sha256').update(value).digest();
const image = { date: '2026-12-10', mimeType: 'image/jpeg', imageBase64: '/9j/AA==' };
const items = {
  regularItems: [{ type: '提醒事項', range: '帶水', executionDate: '2026-12-11' }],
  missingItems: [{ targetItem: '書', studentNos: ['3', '7'] }]
};
const geminiResult = { candidates: [{ content: { parts: [{ text: JSON.stringify(items) }] } }] };

test('Vercel validates credentials, image and durable quota before calling Gemini', async t => {
  t.mock.method(Date, 'now', () => Date.UTC(2026, 11, 10, 10, 0, 30));
  const env = {
    ...process.env,
    GEMINI_FALLBACK_CLIENTS: JSON.stringify({ 'test-class': digest(secret).toString('hex') }),
    GEMINI_FALLBACK_API_KEY: 'test-shared-gemini-key',
    UPSTASH_REDIS_REST_URL: 'https://example.test/redis',
    UPSTASH_REDIS_REST_TOKEN: 'test-redis-token'
  };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push(url);
    if (url === (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL)) {
      assert.equal(options.headers.Authorization, `Bearer ${env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN}`);
      const [command, , keyCount, ...args] = JSON.parse(options.body);
      sharedKeys.push(args.slice(0,4));
      assert.equal(command, 'EVAL');
      assert.equal(keyCount, 4);
      assert.match(args[0], /class:test-class:minute:/);
      assert.match(args[2], /global:minute:/);
      assert.deepEqual(args.slice(4), [5, 30, 30, 50370, 20, 30, 100, 50370]);
      if (quotaResult === null) return Response.json({error: 'Redis error'}, {status: 500});
      return Response.json({result: quotaResult});
    }
    assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\//);
    assert.equal(options.headers['x-goog-api-key'], env.GEMINI_FALLBACK_API_KEY);
    const payload = JSON.parse(options.body);
    assert.equal(payload.generationConfig.maxOutputTokens, 2048);
    const schema=payload.generationConfig.responseSchema;
    if(schema.type==='ARRAY'||schema.properties.studentNos||schema.properties.seat_number) {
      assert(!options.body.includes('untrusted'));
      return Response.json(geminiResult);
    }
    if (payload.generationConfig.responseSchema.properties.rows) {
      assert.match(payload.contents[0].parts[0].text, /課表/);
      assert(!options.body.includes('untrusted'));
      return Response.json({candidates:[{content:{parts:[{text:JSON.stringify({rows})}]}}]});
    }
    assert.match(payload.contents[0].parts[0].text, /2026-12-11/);
    if (firstModelUnavailable && url.includes('gemini-3.1-flash-lite')) {
      return Response.json({error: {code: 503}}, {status: 503});
    }
    return Response.json(geminiResult);
  });
  t.mock.property(process, 'env', env);
  const requests = [];
  const sharedKeys = [];
  const rows=Array.from({length:8},()=>Array(5).fill('英文'));
  const schedule={...image,task:'schedule',prompt:'untrusted'};
  let quotaResult = 0;
  let firstModelUnavailable = false;
  const send = (body = image, token = `test-class.${secret}`) => route.fetch(new Request('https://example.test/api', {
    method: 'POST', body: JSON.stringify(body), headers: {Authorization: `Bearer ${token}`}
  }));

  assert.equal((await send(image, `test-class.${'0'.repeat(64)}`)).status, 401);
  assert.equal((await send({...image, mimeType: 'image/png'})).status, 400);
  assert.equal((await send({...image, date: '2026-02-30'})).status, 400);
  assert.equal((await send({...image, imageBase64: 'A'.repeat(3000000)})).status, 413);
  assert.equal(requests.length, 0);
  quotaResult = 30;
  const limited = await send();
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '30');
  quotaResult = null;
  assert.equal((await send()).status, 503);
  assert.deepEqual(requests, [env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_URL]);
  quotaResult = 0;
  const accepted = await send();
  assert.equal(accepted.status, 200);
  assert.deepEqual(JSON.parse((await accepted.json()).text), items);

  env.KV_REST_API_URL = env.UPSTASH_REDIS_REST_URL;
  env.KV_REST_API_TOKEN = env.UPSTASH_REDIS_REST_TOKEN;
  delete env.UPSTASH_REDIS_REST_URL;
  delete env.UPSTASH_REDIS_REST_TOKEN;
  assert.equal((await send()).status, 200);

  assert.equal((await send({...image,task:'other'})).status,400);
  assert.equal((await send(schedule,'invalid')).status,401);
  const response = await send(schedule);
  assert.deepEqual(JSON.parse((await response.json()).text), {rows});
  assert.deepEqual(sharedKeys.at(-1), sharedKeys.at(-2));
  quotaResult = 60;
  assert.equal((await send(schedule)).status, 429);
  quotaResult = 0;
  const wav=Buffer.from('524946462600000057415645666d74201000000001000100803e0000007d00000200100064617461020000000000','hex');
  for (const task of ['audio','missingAudio','studentPhoto']) {
    const body={...image,task,prompt:'untrusted'};
    if(task!=='studentPhoto'){
      assert.equal((await send(body)).status,400);
      body.mimeType='audio/wav';
      assert.equal((await send(body)).status,400);
      body.imageBase64=wav.toString('base64');
    }
    assert.equal((await send(body,'invalid')).status,401);
    assert.equal((await send(body)).status,200);
    assert.deepEqual(sharedKeys.at(-1),sharedKeys[0]);
    quotaResult=60;
    assert.equal((await send(body)).status,429);
    quotaResult=0;
  }
  rows[0][0] = '=bad';
  assert.equal((await send(schedule)).status, 502);
  firstModelUnavailable = true;
  assert.equal((await send()).status, 200);
  assert.equal(requests.at(-4), env.KV_REST_API_URL);
  assert.match(requests.at(-3), /gemini-3\.1-flash-lite/);
  assert.equal(requests.at(-2), env.KV_REST_API_URL);
  assert.match(requests.at(-1), /gemini-3\.6-flash/);
});

test('Apps Script uses its own key first and gates backup before writing the same sheets', () => {
  const settings = { GEMINI_FALLBACK_TOKEN: `test-class.${secret}`, GEMINI_FALLBACK_ACCESS_SHA256: digest(accessCode).toString('hex') };
  const rows = { All_Records: [['header']], Missing_Items: [['header']] };
  const requests = [];
  const context = vm.createContext({
    PropertiesService: {getScriptProperties: () => ({getProperty: key => settings[key]})},
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({getSheetByName: name => rows[name] && ({
        getDataRange: () => ({getValues: () => rows[name].map(row => [...row])}),
        appendRow: row => rows[name].push(row)
      })}),
      flush() {}
    },
    Utilities: {
      DigestAlgorithm: {SHA_256: 'sha256'}, Charset: {UTF_8: 'utf-8'},
      computeDigest: (_algorithm, value) => [...digest(value)],
      formatDate: date => date.toISOString().slice(0, 10)
    },
    LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
    UrlFetchApp: {fetch(url, options) {
      if (!options.payload) return {getContentText: () => '{"models":[]}'};
      requests.push(url);
      if (url.includes('googleapis.com')) {
        assert.equal(options.headers['x-goog-api-key'], 'test-class-key');
        return {getContentText: () => JSON.stringify(geminiResult)};
      }
      assert.equal(options.headers.Authorization, `Bearer ${settings.GEMINI_FALLBACK_TOKEN}`);
      assert.equal(options.followRedirects, false);
      assert.deepEqual(JSON.parse(options.payload), image);
      return {getResponseCode: () => 200, getContentText: () => JSON.stringify({text: JSON.stringify(items)})};
    }}
  });
  vm.runInContext(readFileSync(new URL('../Code.gs', import.meta.url), 'utf8'), context);
  const send = code => JSON.parse(JSON.stringify(context.processHandwritingImage(
    `data:${image.mimeType};base64,${image.imageBase64}`, image.date, code
  )));
  settings.GEMINI_API_KEY = 'test-class-key';
  assert.deepEqual(send(), {success: true, regularAdded: 1, missingAdded: 2, recognitionSource: 'class'});
  assert.equal(requests.length, 1);
  delete settings.GEMINI_API_KEY;
  assert.equal(send().errorCode, 'FALLBACK_AUTH_REQUIRED');
  assert.equal(send('wrong-backup-passcode').errorCode, 'FALLBACK_AUTH_REQUIRED');
  assert.equal(requests.length, 1);
  rows.All_Records.length = 1;
  rows.Missing_Items.length = 1;
  assert.deepEqual(send(accessCode), {success: true, regularAdded: 1, missingAdded: 2, recognitionSource: 'vercel'});
  assert.equal(rows.All_Records[1][3], '帶水');
  assert.deepEqual(rows.Missing_Items.slice(1).map(row => row[2]), ['03', '07']);
  assert.deepEqual(send(accessCode), {success: true, regularAdded: 0, missingAdded: 0, recognitionSource: 'vercel'});
});

test('screen retries through the page dialog and displays both saved counts', async () => {
  const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1];
  new vm.Script(script);
  const input = {value: ''};
  const calls = [];
  let closeDialog;
  const dialog = {
    addEventListener(event, listener) { assert.equal(event, 'close'); closeDialog = listener; },
    showModal() {
      assert.equal(this.returnValue, '');
      input.value = accessCode;
      this.returnValue = 'confirm';
      closeDialog();
    }
  };
  const context = vm.createContext({
    document: {getElementById: id => id === 'handwritingFallbackDialog' ? dialog : input},
    formatDate: () => image.date,
    async callGAS(action, payload) {
      assert.equal(action, 'processHandwritingImage');
      calls.push(payload.fallbackAccessCode);
      if (!payload.fallbackAccessCode) return {success: false, errorCode: 'FALLBACK_AUTH_REQUIRED'};
      return {success: true, regularAdded: 1, missingAdded: 2};
    }
  });
  vm.runInContext(script.slice(script.indexOf("let handwritingFallbackAccessCode = '';"), script.indexOf('// 大屏送出手寫內容')), context);
  const message = await context.registerHandwriting(image.imageBase64);
  assert.deepEqual(calls, ['', accessCode]);
  assert.equal(input.value, '');
  assert.match(message, /提醒事項新增：1 筆\n缺交事項新增：2 筆/);
});

test('schedule OCR only falls back for a missing class key and validates the grid', () => {
  const requests = [];
  let key = 'own', status = 200;
  const text = JSON.stringify({ rows: Array.from({length: 8}, () => Array(5).fill('國文')) });
  const gas=vm.createContext({
    Utilities: { formatDate: () => image.date },
    PropertiesService: { getScriptProperties: () => ({ getProperty: name =>
      name === 'GEMINI_FALLBACK_TOKEN' ? 'test-class.' + secret : null }) },
    UrlFetchApp: { fetch(url, options) {
      requests.push(url);
      const direct = url.includes('googleapis.com');
      if (direct) assert.equal(options.headers['x-goog-api-key'], key);
      else {
        assert.equal(options.headers.Authorization, 'Bearer test-class.' + secret);
        assert.deepEqual(JSON.parse(options.payload), {...image, task:'schedule'});
        assert.equal(options.followRedirects,false);
      }
      return {getResponseCode:()=>status,getContentText:()=>JSON.stringify(direct ?
        {candidates:[{content:{parts:[{text}]}}]} : {text})};
    }}
  });
  vm.runInContext(readFileSync(new URL('../Code.gs', import.meta.url), 'utf8'),gas);
  gas.getGeminiApiKey = strict => {assert.equal(strict,true);return key;};
  const run=()=>gas.recognizeSchedule_('data:image/jpeg;base64,'+image.imageBase64);
  assert.equal(run().recognitionSource,'class');
  status=429;
  assert.throws(run,/429/);
  assert(requests.every(url=>url.includes('googleapis.com')));
  key='';
  assert.throws(run,/用量上限/);
  status=200;
  const result=run();
  assert.equal(result.grid.length,40);
  assert.equal(result.recognitionSource,'vercel');
  assert.throws(()=>gas.scheduleResult_('{"rows":[]}', 'vercel'),/格式不完整/);
  gas.getGeminiApiKey=()=>{throw Error('settings unavailable');};
  assert.throws(run,/settings unavailable/);
  assert.equal(requests.length,4);
});

test('new copies use an independent credential, and only teachers can authorize handwriting',()=>{
  const state={SPREADSHEET_ID:'copy'};
  const props={getProperty:k=>state[k],setProperty:(k,v)=>{state[k]=v;}};
  const context=vm.createContext({
    PropertiesService:{getScriptProperties:()=>props},
    SpreadsheetApp:{openById:()=>({getSheetByName:()=>({getRange:()=>({getDisplayValues:()=>[['teacher-test'],['officer-test']]})})})},
    Utilities:{getUuid:()=>secret.slice(0,32)},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
    CacheService:{getScriptCache:()=>({get(){},put(){},remove(){}})}
  });
  vm.runInContext(readFileSync(new URL('../Code.gs',import.meta.url),'utf8'),context);
  assert.equal(context.classCredential_('ABC987'),'auto-abc987.'+secret);
  assert.equal(context.verifyHandwritingAccess_('officer-test'),false);
  assert.equal(context.verifyHandwritingAccess_('teacher-test'),true);
  assert.throws(()=>context.classCredential_(''));
  state.GEMINI_FALLBACK_TOKEN='legacy';
  assert.equal(context.classCredential_('ABC987'),'legacy');
  assert.equal(context.classSecret_(),'');
});

test('enrollment verifies the exact registered deployment, token and shared quota',async t=>{
  const env={GEMINI_FALLBACK_CLIENTS:'{}',GEMINI_FALLBACK_API_KEY:'server',
    KV_REST_API_URL:'https://example.test/cache',KV_REST_API_TOKEN:'redis'};
  t.mock.property(process,'env',env);
  const endpoint='https://script.google.com/macros/s/'+'a'.repeat(60)+'/exec';
  let registered=endpoint,relay=0,quota=0,lookups=0;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if(url===env.KV_REST_API_URL){
      const [command,,keys]=JSON.parse(opts.body);
      if(command==='EVAL'&&keys===4)quota++;
      return Response.json({result:command==='GET'?null:keys===1?1:0});
    }
    if(url.includes('googleapis.com')){relay++;return Response.json(geminiResult);}
    assert.equal(opts.headers,undefined);
    assert.equal(opts.body,undefined);
    if(url.endsWith('action=lookup&code=ABC987')){
      lookups++;
      return Response.json({success:true,code:'ABC987',gasUrl:registered});
    }
    assert.equal(url,endpoint+'?action=classOcrProof');
    return Response.json({digest:digest(secret).toString('hex')});
  });
  const send=(token=secret)=>route.fetch(new Request('https://example.test/api',{
    method:'POST',body:JSON.stringify(image),headers:{Authorization:'Bearer auto-abc987.'+token}
  }));
  assert.equal((await send()).status,401);
  assert.equal(lookups,0);
  env.GEMINI_FALLBACK_CLIENTS='{"auto-abc987":true}';
  assert.equal((await send('b'.repeat(64))).status,401);
  registered='https://example.test/?url='+endpoint;
  assert.equal((await send()).status,401);
  assert.equal(relay,0);
  registered=endpoint;
  assert.equal((await send()).status,200);
  env.GEMINI_FALLBACK_CLIENTS='{}';
  env.VERCEL_ENV='preview';
  assert.equal((await send()).status,401);
  env.VERCEL_ENV='production';
  assert.equal((await send()).status,200);
  env.GEMINI_AUTO_ENROLL='false';
  assert.equal((await send()).status,401);
  env.GEMINI_AUTO_ENROLL='true';
  assert.equal((await send()).status,200);
  env.GEMINI_FALLBACK_CLIENTS='{"auto-abc987":false}';
  assert.equal((await send()).status,401);
  assert.equal(relay,3);
  assert.equal(quota,3);
});

test('teacher-only voice and photo processing keeps class-key errors local', () => {
  const gas=vm.createContext({CacheService:{getScriptCache:()=>({get:()=>0,remove:()=>{}})}});
  vm.runInContext(readFileSync('Code.gs','utf8'),gas);
  const sheet={getRange:()=>({getDisplayValues:()=>[['teacher1'],['officer1']]})};
  for(const action of ['processAudioInput','processMissingAudio','uploadStudentPhoto']) {
    assert.throws(()=>gas.plannerAuthorize_(sheet,{action,pass:'officer1'}),/僅限教師/);
    assert.equal(gas.plannerAuthorize_(sheet,{action,pass:'teacher1'}),'教師');
  }
  let fallback=0;
  gas.getGeminiApiKey=strict=>{assert.equal(strict,true);return 'local'};
  gas.UrlFetchApp={fetch:(url,opts)=>{
    assert.equal(opts.headers['x-goog-api-key'],'local');
    return {getResponseCode:()=>403};
  }};
  gas.requestFallbackOcr_=()=>{fallback++;return JSON.stringify({targetItem:'',studentNos:['05','5','8'],targetDate:image.date})};
  const data={todayStr:image.date,base64Audio:'AAAA',mimeType:'audio/wav',action:'processMissingAudio',defaultItem:'自然習作'};
  for(const task of ['audio','missingAudio','studentPhoto']){
    assert.throws(()=>gas.mediaRecognition_(data,task,{data:'AAAA'}),/403/);
  }
  assert.equal(fallback,0);
  gas.getGeminiApiKey=()=>'';
  gas.saveNewMissingRecords=(item,seats)=>{assert.equal(item,'自然習作');assert.deepEqual([...seats],['05','08']);return {count:2}};
  assert.equal(gas.processVoice_(data).count,2);
  assert.equal(fallback,1);
  assert.throws(()=>gas.mediaText_(' =bad'));
  assert.throws(()=>gas.mediaDate_('2026-02-30'));
});
