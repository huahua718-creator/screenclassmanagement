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
