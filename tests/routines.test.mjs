import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const ctx=vm.createContext({Utilities:{DigestAlgorithm:{},computeDigest:(_,text)=>createHash('sha256').update(text).digest(),base64EncodeWebSafe:b=>b.toString('base64url'),formatDate:()=> '2026-12-22 10:10:30'},SpreadsheetApp:{flush(){}}});
for(const f of ['Code.gs','routines.js']) vm.runInContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),ctx);
const state={today:'2026-12-22',revision:'a',grid:['語','數','','','','','英'],days:[{date:'2026-12-22',assigned:['代班A','B']}]};
const slots=[['第二節','09:10','09:50','2','',''],['第一節','8:20','09:00','1','2','帶尺']];
const items=[['值日','擦黑板','24','打掃','1'],['值日','午餐','135','',''],['每日','作業','','',''],['放學','電燈','','','']];
test('weekly grid, prep, break and dismissal boundaries in Taipei',()=>{
 const d=ctx.routineDay_(state,slots,items);
 assert.equal(d.slots[0].subject,'數');
 assert.equal(ctx.schoolMoment(d.slots,499*60+59).timer,'距上課 00:01');
 assert.equal(ctx.schoolMoment(d.slots,500*60).current.note,'帶尺');
 assert.equal(ctx.schoolMoment(d.slots,540*60).name,'下課');
 assert.equal(ctx.schoolMoment(d.slots,540*60).next.subject,'英');
 assert.equal(ctx.schoolMoment(d.slots,590*60).group,'放學');
});
test('weekday filter, substitutions, exempt day, weekend and invalid rows',()=>{
 const d=ctx.routineDay_(state,[...slots,slots[0],['X','8:77','12:00','','','']],items);
 assert.equal(d.errors.length,2);
 assert.equal(d.items.length,3);
 assert.equal(d.items[0].owner,'代班A');
 assert.equal(ctx.routineDay_({...state,days:[]},slots,items).items.length,2);
 assert.equal(ctx.routineDay_({...state,today:'2026-12-26'},slots,items).items.length,0);
});
test('steward handles time boundaries, unfinished work, grace, ties and unscheduled tasks without reordering source data',()=>{
 const r={slots:[{name:'早',start:440,end:480},{name:'掃',start:480,end:505},{name:'晚',start:920,end:950}],
  items:['晚','掃','','早','掃','未設定'].map((slot,id)=>({slot,id,status:'待完成'})),steward:{grace:15,alerts:true}};
 const queue=m=>ctx.routineQueue(r,m);
 assert.deepEqual(Array.from(queue(495),x=>x.item.id),[3,1,4,2,5,0]);
 assert.deepEqual(Array.from(queue(494),x=>x.rank),[1,1,2,3,4,5]);
 assert.equal(queue(495)[0].badge,'逾時 15 分');
 assert.equal(queue(479)[0].item.id,3);
 assert.equal(queue(480)[0].item.id,1);
 r.steward.grace=0;
 assert.equal(queue(480)[0].badge,'已逾時');
 r.steward.alerts=false;
 assert.ok(queue(510).every(x=>x.rank!==0));
 r.items[3].status='已完成';r.items[1].status='已確認';
 assert.equal(queue(510).length,4);
 r.slots.push({name:'掃',start:600,end:610});
 assert.equal(queue(510).find(x=>x.item.id===4).badge,'待核對');
 assert.equal(r.items[0].slot,'晚');
});
test('confirmation and reopening require staff',()=>{
 const item={status:'已完成'};
 for(const op of ['確認','重開']) assert.throws(()=>ctx.routineTransition_(item,op,'學生'));
 assert.equal(ctx.routineTransition_(item,'確認','幹部'),'已確認');
 assert.equal(ctx.routineTransition_(item,'重開','教師'),'待完成');
});
test('append exactly once, persist and reset on a new date',()=>{
 const sheet=rows=>({getLastRow:()=>rows.length+1,getRange:(i,j,n,w)=>({
  getDisplayValues:()=>rows.slice(i-2,i-2+n).map(r=>r.slice(j-1,j-1+w)),
  createTextFinder:d=>({matchEntireCell:()=>({findAll:()=>rows.flatMap((r,k)=>r[0]===d?[{getRow:()=>k+2}]:[])})}),
  setNumberFormat:()=>({setValues:values=>rows.push(...values)})
 })});
 const log=[],tabs={times:sheet(slots),work:sheet(items),log:sheet(log)};
 const read=()=>ctx.routines_(tabs,state,{});
 const day=read(),input={day:state.today,action:'changeRoutine',op:'完成',item:day.items[0].id,workVersion:day.version};
 ctx.routines_(tabs,state,input);
 assert.equal(read().items[0].status,'已完成');
 assert.throws(()=>ctx.routines_(tabs,state,input),/更新/);
 assert.equal(log.length,1);
 assert.equal(ctx.routines_(tabs,{...state,today:'2026-12-23'},{}).items[0].status,'待完成');
});
