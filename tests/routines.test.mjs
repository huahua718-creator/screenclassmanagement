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
test('one-day weekend duty respects explicit weekdays, duplicates and next normal shift',()=>{
 const c={seats:['01','02'],absent:[]},date='2027-01-02';
 const next={date:'2027-01-04',assigned:['02 號']};
 const plan={today:date,days:[next],skipped:[],revision:'a'};
 const row=[date,'01','啟用'];
 ctx.holidayPlan_(plan,c,[row]);
 const d=ctx.routineDay_(plan,slots,[...items,['值日','返校整理','','','1']]);
 assert.equal(d.off,false);
 assert.equal(d.items.length,1);
 assert.equal(d.items[0].owner,'01 號');
 assert.equal(plan.days[1],next);
 const duplicate={today:date,days:[next],skipped:[]};
 ctx.holidayPlan_(duplicate,c,[row,row]);
 assert.equal(duplicate.days.length,1);
 assert.match(duplicate.warning,/重複/);
 const normal={today:next.date,days:[next],skipped:[]};
 ctx.holidayPlan_(normal,c,[[next.date,'01','啟用']]);
 assert.equal(normal.days.length,1);
 assert.equal(normal.days[0],next);
});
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
test('support is limited to allowed duties, private, exclusive, returnable and date scoped',()=>{
 const sheet={getLastRow:()=>1,getRange(){return this},setNumberFormat(){return this},setValues(){}};
 const c={today:state.today,self:{自主支援:'先求援',可支援值日:'擦黑板'},seats:['01','02','03'],absent:[],tickets:[],ss:{getSheetByName:()=>sheet}};
 const day={items:['擦黑板','清潔講桌','擦黑板','擦黑板'].map((label,i)=>({
  id:String(i),label,group:i===2?'每日':'值日',owner:'01 號',status:'待完成',duty:i===3?'班長':''
 }))};
 ctx.Utilities.getUuid=()=>String(c.tickets.length+1);
 const view=seat=>ctx.supportView_(c,{seat},day.items);
 const act=(seat,op,item='0')=>ctx.changeSupport_(day,c,{seat},{op,item});
 ctx.prepareSupport_(day,c);
 assert.equal(view('01').available.length,1);
 assert.equal(view('02').available.length,0);
 assert.throws(()=>act('02','takeSupport'));
 act('01','offerSupport');
 assert.equal(view('02').available[0].action,'takeSupport');
 assert.throws(()=>act('01','takeSupport'));
 for(const id of ['1','2','3'])assert.throws(()=>act('02','takeSupport',id));
 act('02','takeSupport');
 assert.throws(()=>act('03','takeSupport'));
 assert.throws(()=>act('03','returnSupport'));
 assert.equal(view('03').history.length,0);
 assert.equal(view('01').history[0].helper,'');
 assert.equal(ctx.supportView_(c,{teacher:true},day.items).history[0].helper,'學生02');
 assert.ok(!JSON.stringify(day).includes('學生02'));
 act('02','returnSupport');
 assert.equal(view('01').history[0].status,'已退回');
 c.self['自主支援']='開放';ctx.prepareSupport_(day,c);
 act('03','takeSupport');
 c.absent=['03'];ctx.prepareSupport_(day,c);
 assert.equal(view('02').available[0].action,'takeSupport');
 assert.throws(()=>act('03','takeSupport'));
 act('02','takeSupport');
 c.today='2026-12-23';ctx.prepareSupport_(day,c);
 assert.equal(view('02').history[0].status,'已到期');
 c.self['自主支援']='停用';ctx.prepareSupport_(day,c);
 assert.throws(()=>act('02','takeSupport'));
});
test('confirmed officer absence delegates only to a present officer and honors manual handoff',()=>{
 const rows=[['班長','A','','TRUE'],['學藝','B','','TRUE'],['總務','C','','TRUE']];
 rows[0][11]='B';rows.forEach((r,i)=>r[13]='0'+(i+1));
 const c={people:rows,self:{},absent:['01'],tickets:[],today:state.today};
 const job=()=>{const t={id:'x',duty:'班長'};ctx.campusTasks_({items:[t]},c);return t};
 assert.equal(job().owner,'B');
 assert.throws(()=>ctx.permitTask_(job(),'完成','幹部',rows[0]));
 ctx.permitTask_(job(),'完成','幹部',rows[1]);
 c.absent.push('02');assert.equal(job().owner,'待指派');
 c.absent.pop();c.self['班務代理']='停用';assert.equal(job().owner,'待指派');
 c.tickets.push(['',state.today,'交接','','','C','','','','x']);
 assert.equal(job().owner,'C');
 c.today='2026-12-23';assert.equal(job().owner,'待指派');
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
