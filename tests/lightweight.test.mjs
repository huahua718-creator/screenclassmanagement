import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createBoards} from '../class-boards.mjs';
import service,{projectPlan} from '../api/class-plan.mjs';
const gas=vm.createContext({Utilities:{
  formatDate:()=> '2026-12-14',DigestAlgorithm:{},
  computeDigest:(_,text)=>createHash('sha256').update(text).digest(),
  base64EncodeWebSafe:b=>b.toString('base64url')
}});
vm.runInContext(readFileSync(new URL('../Code.gs',import.meta.url),'utf8'),gas);
const dates={tomorrowStr:'2026-12-15',thisSaturdayStr:'2026-12-19',nextSundayStr:'2026-12-20',nextSaturdayStr:'2026-12-26'};
test('one board read, two weeks, unique missing seats and no completed records',async()=>{
  const raw={All_Records:[['A','next','2026/12/20',''],['B','now','2026-12-15','']],
    Missing_Items:[[1,'math','未繳'],[1,'math','未繳'],[3,'math','已繳']]};
  gas.getClassSpreadsheet=()=>({getSheetByName:name=>({getLastRow:()=>raw[name].length+1,
    getRange:(r,c,n,w)=>{assert.deepEqual([r,c,n,w],[2,3,raw[name].length,raw[name][0].length]);return {getValues:()=>raw[name]}}})});
  let calls=0;
  const boards=createBoards(async (action,data)=>{calls++;return gas.boardRead_(data)});
  const [a,b]=await boards.weeks(dates);
  assert.equal(calls,1);
  assert.equal(a[0].dateLabel,'12/15 (二)');
  assert.equal(b[0].range,'next');
  assert.deepEqual((await boards.query('getUnsettledMissingItems')).math,['01']);
  assert.throws(()=>gas.boardRead_({view:'reminders',from:'2026-01-01',to:'2026-12-01'}));
});
test('old classes are probed only once',async()=>{
  const calls=[];
  const client=createBoards(async action=>{calls.push(action);return {}});
  await client.weeks(dates);
  await client.query('getUnsettledMissingItems');
  assert.deepEqual(calls,['readBoard','getThisWeekReminders','getNextWeekReminders','getUnsettledMissingItems']);
});
test('only anonymous positions cross the network and zero is a valid position',async()=>{
  const d='2026-12-14',names=['小明','小花','阿文'];
  const payload=gas.plannerPayload_(d,d,names,1,d,[['2026-12-15','']],
    [['',d,'順延',names[0],names[1]],['',d,'調課','0','1','國文','英文','教師']]);
  assert.doesNotMatch(JSON.stringify(payload),/[\u3400-\u9fff]/);
  const call=body=>service.fetch(new Request('https://example.com',{method:'POST',body:JSON.stringify(body)}));
  const response=await (await call(payload)).json();
  const view=gas.plannerView_(response,Array.from({length:40},(_,i)=>i),names,d,d,2);
  assert.equal(view.grid[0],1);
  assert.equal(view.days[0].assigned[0],names[1]);
  assert.equal(view.days[1].assigned[0],names[0]);
  assert.equal(view.days[1].date,'2026-12-16');
  assert.equal((await call({...payload,swaps:[[0,40]]})).status,400);
  response.order[0]=0;
  assert.throws(()=>gas.plannerView_(response,[],names,d,d,2));
});
test('GAS rejects bad permissions and stale revisions, outage before swap never appends',()=>{
  const headers={'班級課表':'節次','值日輪值':'輪值順序（每列一人）','班務異動':'登記時間','班務權限':'班務角色','免輪值日期':'起始日','幹部名冊':'職務','作業清單':'繳交日期','作業收取紀錄':'登記時間'};
  let writes=0,requests=0;
  gas.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
  gas.CacheService={getScriptCache:()=>({get(){},put(){},remove(){}})};
  gas.getClassSpreadsheet=()=>({getSheetByName:name=>({getLastRow:()=>1,
    getRange:key=>({getDisplayValue:()=>headers[name],getValue:()=>true,
      getDisplayValues:()=>key==='B2:B3'?[['teacher1'],['student1']]:key==='B2:F9'?[Array.from({length:40},(_,i)=>String(i))]:[['小明','2026-12-14','1']],
      setNumberFormat(){return this},setValues(){writes++}})})});
  gas.UrlFetchApp={fetch:(url,{payload})=>{
    requests++;
    const data=JSON.parse(payload);
    return {getResponseCode:()=>data.swaps.length?503:200,getContentText:()=>JSON.stringify(projectPlan(data))};
  }};
  const input={action:'changeClassPlanner',kind:'調課',from:0,to:1};
  assert.throws(()=>gas.classPlanner_(input),/通行碼/);
  assert.equal(requests,0);
  input.pass='student1';
  assert.throws(()=>gas.classPlanner_(input),/重新整理/);
  input.revision=gas.classPlanner_({action:'getClassPlanner'}).revision;
  assert.throws(()=>gas.classPlanner_(input),/暫時/);
  assert.equal(writes,0);
});
