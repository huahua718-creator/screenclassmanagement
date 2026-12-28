import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,generateKeyPairSync,sign,createHash} from 'node:crypto';
import {handle,ownerSession,fetchCount} from '../api/platform.mjs';

test('Google identity requires the owner, app audience, valid signature and a recent login',async()=>{
  const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const keys=async()=>new Map([['test',publicKey]]);
  const expected=createHash('sha256').update('test-owner').digest('hex');
  const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const now=Math.floor(Date.now()/1000);
  function token(extra={}){
    const data=encode({alg:'RS256',kid:'test'})+'.'+encode({iss:'accounts.google.com',sub:'test-owner',email_verified:true,
      aud:'828696260378-aliu6u4ugegarithj26tmtuf91evm0mp.apps.googleusercontent.com',iat:now,exp:now+3600,...extra});
    return data+'.'+sign('RSA-SHA256',Buffer.from(data),privateKey).toString('base64url');
  }
  assert.equal(await ownerSession(token(),keys,expected),true);
  for(const patch of [{sub:'teacher'},{aud:'other'},{iss:'test'},{exp:now},{iat:now-1900},{email_verified:false}])
    assert.equal(await ownerSession(token(patch),keys,expected),false);
  assert.equal(await ownerSession(token()+'xA',keys,expected),false);
  assert.equal(await ownerSession(token(),keys),false);
});
const post=body=>new Request('https://example.test/api/platform',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
test('public may read only the bulletin and unauthorized operations do not touch Redis',async()=>{
  let requests=[];
  const store=async c=>{requests.push(c);return '測試'};
  for(const action of ['read','daily','directory','syncDirectory','markTest','checkVersion','notice','trials'])
    assert.equal((await handle(post({action}),store)).status,401);
  assert.equal(requests.length,0);
  const r=await handle(new Request('https://example.test/api/platform'),store);
  assert.deepEqual(await r.json(),{notice:'測試'});
  assert.deepEqual(requests,[['GET','screen:ops:notice']]);
});
test('exclude and restore a test class across totals, trends and version buckets',async t=>{
  const original=process.env;process.env={...original,UPSTASH_REDIS_REST_TOKEN:'test'};t.after(()=>process.env=original);
  const digest=x=>createHmac('sha256','test').update(x).digest('hex');
  const tests=new Set(),id=digest('registered:ABCDEF');
  const load=async()=>({time:Date.now(),count:2,classes:[{code:'ABCDEF'},{code:'123456'}]});
  const store=async ([cmd,k,n,...args])=>{
    if(cmd==='EVAL')return [args.slice(0,7).map(x=>[digest('activity:'+x.slice(-10)+':ABCDEF'),'2020.1.1.1',digest('activity:'+x.slice(-10)+':123456'),'unknown']),[id,'300'],[],[...tests]];
    if(cmd==='SADD')return tests.add(n);
    if(cmd==='SREM')return tests.delete(n);
    if(cmd==='SET')return 'OK';
    if(cmd==='MGET')return [null,'0','13',null];
    if(cmd==='SCAN')return ['0',Array(2).fill('screen:trial:v4:'+'a'.repeat(40))];
    throw Error('unexpected');
  };
  const read=async (action,test)=> (await handle(post({action,code:'ABCDEF',test}),store,()=>true,load)).json();
  const data=await read('read');
  assert.equal(data.daily,0);assert.equal(data.used,13);assert.equal(data.days[0].count,2);
  assert.deepEqual(data.buckets,{latest:0,older:1,unknown:1});
  assert.equal(data.directory.classes[0].lastUsed,300);
  const marked=await read('markTest',true);
  assert.equal(marked.directory.count,1);assert.ok(marked.days.every(d=>d.count===1));
  assert.equal((await read('read')).buckets.older,0);
  assert.equal((await read('markTest',false)).directory.count,2);
  assert.deepEqual(await read('trials'),{count:1,partial:false});
});
test('admin settings validate bounds before writing',async()=>{
  const calls=[],save=async body=>(await handle(post(body),async x=>calls.push(x),()=>true)).status;
  assert.equal(await save({action:'daily',limit:1001}),400);
  assert.equal(await save({action:'notice',text:'<b>test</b>'}),400);
  assert.equal(await save({action:'directory',count:-1}),400);
  assert.equal(calls.length,0);
  assert.equal(await save({action:'daily',limit:0}),200);
  assert.equal(await save({action:'notice',text:'下課見'}),200);
  assert.deepEqual(calls,[['SET','screen:ops:daily','0'],['SET','screen:ops:notice','下課見']]);
});

test('only owner can sync, stale cache is labelled and manual updates are disabled',async()=>{
  const rows=new Map();
  const store=async ([command,k,v])=>command==='EVAL'?[[[],[],[],[],[],[],[]],[],[],[]]:command==='SET'?rows.set(k,v):rows.get(k);
  const load=async()=>({time:Date.now(),count:0,classes:[]});
  const sync=async fn=>(await handle(post({action:'syncDirectory'}),store,()=>true,fn)).json();
  const fail=async()=>{throw Error('unavailable')};
  assert.equal((await sync(fail)).directory,null);
  const result=await sync(load);
  assert.equal(result.directory.count,0);
  assert.deepEqual((await sync(fail)).directory,{count:0,time:result.directory.time,stale:true});
  assert.equal((await handle(post({action:'directory',count:50}),store,()=>true)).status,400);
});
test('only allowed fields pass through and redirect cannot forward credentials',async()=>{
  let calls=0;
  const time=Date.now();
  const value=await fetchCount('test',async(url,opts)=>{
    if(++calls===1)return Response.redirect('https://script.googleusercontent.com/macros/echo?k=1');
    assert.equal(opts.body,undefined);
    return Response.json({success:true,time,count:1,classes:[{code:'AB1234',gasUrl:'excluded'}]});
  });
  assert.deepEqual(value,{time,count:1,classes:[{code:'AB1234',registered:null,lookup:null}]});
  await assert.rejects(fetchCount('test',async()=>Response.redirect('https://example.org/macros/echo')));
  await assert.rejects(fetchCount('test',async()=>Response.json({success:false,count:0,time})));
});
