// Run from the repository root with node tests/planner-perf.mjs.
// GAS phase boundaries use the local high-resolution clock. No simulated network latency.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root=pathToFileURL(process.cwd()+'/').href;
const browser={};
vm.runInNewContext(readFileSync('campus.js','utf8').split('function campusDesk(')[0],browser);
const day='2027-01-04';
const src=readFileSync('trial-core.mjs','utf8').replaceAll('import.meta.url',JSON.stringify(root))
 .replace('./api/class-plan.mjs',root+'api/class-plan.mjs')
 .replace('const ctx={','const ctx={Date,performance,')
 .replace('const engine=',"class Date extends globalThis.Date { constructor(...args){super(...(args.length?args:['2027-01-04T02:00:00Z']))} static now(){return +new Date()} }\nconst engine=")
 .replace('function rules(state)','export function rules(state)')
 .replace('getLastRow:()=>rows.length','getLastRow:()=>(counts.reads++,rows.length)')
 .replace('const values=()=>Array.from','const values=()=>(counts.reads++,0)||Array.from')
 .replace('getSheetByName(name){','getSheetByName(name){counts.tabs++;')
 +'\nexport const counts={reads:0,tabs:0};';
async function build(rev){
 const code=rev==='local'?readFileSync('Code.gs','utf8'):execFileSync('git',['show',rev+':Code.gs'],{encoding:'utf8'});
 const instrument=code.replace(/(started=|const now=|total:)Date.now\(\)/g,'$1performance.now()');
 const mod=src.replace(/readFileSync\(new URL\('.\/Code.gs'.*?,'utf8'\)/,()=>JSON.stringify(instrument));
 const {rules,createTrial,counts}=await import('data:text/javascript;base64,'+Buffer.from(mod).toString('base64'));
 const {state,passwords}=createTrial('sample');
 const teacher={quick:true,action:'campusDesk',op:'read',pass:passwords.teacher};
 const student={quick:true,action:'campusDesk',op:'read',mode:'student',seatNo:state.sheets.Students[2][0],pwd:'1234'};
 const samples={};
 function cycle(i){
   const copy=structuredClone(state),s=copy.sheets,cache=new Map();
   let clock=0;
   const server=()=>{const ctx=rules(copy),book=ctx.book;
     book.getId=()=>'local';
     book.getSheets=()=>{const n=counts.tabs;const all=Object.keys(s).map(name=>({...book.getSheetByName(name),getName:()=>name}));counts.tabs=n+1;return all};
     ctx.CacheService.getScriptCache=()=>({
       get:k=>cache.get(k)?.end>clock?cache.get(k).value:null,
       put:(k,value,ttl)=>cache.set(k,{value,end:clock+ttl}),remove:k=>cache.delete(k)});
     return ctx;
   };
   const boards=browser.plannerSections(),desk=browser.plannerSections();
   function measure(label,input,sections){
     const ctx=server(),read=sections(),board=boards();
     counts.tabs=counts.reads=0;
     const start=performance.now();
     const report=input.op==='reportRoutine';
     const request={...input,diagnostics:true};
     if(rev==='local'&&input.mode==='student')request.tasksOnly=true;
     if(report||input.action==='getClassPlanner')request.boardVersions=board.versions;
     else request.deskVersions=read.versions;
     let log;
     ctx.console={info:line=>{const v=JSON.parse(line);if(v.type==='planner.ms')log=v}};
     const raw=ctx.classPlanner_(request);
     const {plannerMs,...out}=JSON.parse(JSON.stringify(raw));
     if(label==='settle')assert.ok(plannerMs?.stages?.weekAndCity>=0);
     const bytes=Buffer.byteLength(JSON.stringify(out));
     const requestBytes=Buffer.byteLength(JSON.stringify(request));
     const value=report?{...out,board:board.apply(out.board)}:read.apply(out);
     const ms=performance.now()-start;
     const timing=plannerMs||log;
     if(i>=5)(samples[label]??=[]).push({ms,bytes,requestBytes,...counts,...timing?.stages,core:timing?.total});
     return value;
   }
   const view=measure('coldBoard',{action:'getClassPlanner'},boards);
   assert.equal(view.sky.avatars.length,30);
   const task=view.routine.items.find(t=>!t.duty&&t.group==='值日'&&t.owner.includes(student.seatNo));
   assert.ok(task);
   const t=measure('teacher',teacher,desk);
   const u=measure('student',student,browser.plannerSections());
   const report={...student,day,item:task.id,workVersion:u.workVersion,op:'reportRoutine',operation:'完成',withBoard:true};
   const before=JSON.stringify(s['班級週報']);
   const r=measure('report',report,boards);
   if(rev==='local'){
     assert.equal(u.tasksOnly,true);
     assert.ok(!u.works&&!u.council);
     assert.equal(r.settleRoutine,true);
     assert.equal(r.routinePatch.routine.items.find(t=>t.id===task.id).status,'已完成');
     assert.equal(r.todayWork.done,u.todayWork.done+1);
     assert.equal(JSON.stringify(s['班級週報']),before);
     assert.equal(+s['班務日結'].find(row=>row[0]===day)[1],r.todayWork.done);
     const settle={action:'getClassPlanner',settleRoutine:true,timingTicket:r.timingTicket};
     assert.ok(settle.timingTicket);
     r.board=measure('settle',settle,boards);
     if(i===0)assert.equal(server().classPlanner_(settle).plannerMs,undefined);
   }
   assert.equal(r.board.routine.items.find(t=>t.id===task.id).status,'已完成');
   assert.equal(JSON.stringify(r.board.sky.avatars),JSON.stringify(view.sky.avatars));
   const next=measure('refresh',teacher,desk);
   assert.equal(next.brief.done,t.brief.done+1);
   assert.equal(s['教師班務追蹤'].at(-1)[1],next.brief.summary);
   const reread=measure('unchanged',teacher,desk);
   assert.deepEqual(JSON.parse(JSON.stringify(reread)),JSON.parse(JSON.stringify(next)));
   if(i===0){
     assert.throws(()=>server().classPlanner_({...report,tasksOnly:true}),/更新/);
     assert.equal(s['班務完成紀錄'].length,2);
     assert.throws(()=>server().classPlanner_({...teacher,pass:''}));
     if(rev==='local'){
       const ctx=server();
       // Even a rejected duplicate report conservatively invalidates the old token.
       const synced=desk();
       const reload=ctx.classPlanner_({...teacher,deskVersions:synced.versions});
       assert.ok(!reload.plannerUnchanged);
       synced.apply(reload);
       const auth={...teacher,deskVersions:desk().versions};
       assert.ok(ctx.classPlanner_(auth).plannerUnchanged);
       const cell=s['班務權限'][1];
       const old=cell[1];
       cell[1]='';
       assert.throws(()=>server().classPlanner_(auth),/通行碼/);
       cell[1]=old;
       assert.ok([...cache.keys()].some(k=>k.startsWith('plan:')));
       assert.ok(!JSON.stringify([...cache.values()]).includes(teacher.pass));
       const prev=boards();
       const full=prev.apply(ctx.classPlanner_({action:'getClassPlanner',boardVersions:prev.versions}));
       assert.equal(full.routine.items.find(t=>t.id===task.id).status,'已完成');
       const check=boards();
       const same=ctx.classPlanner_({action:'getClassPlanner',boardVersions:check.versions});
       assert.equal(same.plannerUnchanged,true);
       assert.equal(JSON.stringify(check.apply(same)),JSON.stringify(full));
       s['班級課表'][1][1]='新課程';
       ctx.onEdit({source:ctx.book});
       assert.ok(!server().classPlanner_(auth).plannerUnchanged);
       const fresh=measure('edit',{action:'getClassPlanner'},boards);
       assert.ok(JSON.stringify(fresh).includes('新課程'));
       s['班級課表'][1][1]='新課程二';
       clock+=46;
       assert.ok(JSON.stringify(measure('ttl',{action:'getClassPlanner'},boards)).includes('新課程二'));
       const bad=server();bad.CacheService.getScriptCache=()=>{throw Error('cache')};
       assert.equal(bad.classPlanner_({action:'getClassPlanner'}).sky.avatars.length,30);
     }
   }
 }
 return {cycle,samples,rev};
}
const pairs=await Promise.all(['80041d8','local'].map(build));
for(let i=0;i<56;i++)for(const pair of i%2?[...pairs].reverse():pairs)pair.cycle(i);
for(const {rev,samples} of pairs){
 const median=arr=>+arr.sort((a,b)=>a-b)[25].toFixed(3);
 for(const [name,rows] of Object.entries(samples)){
  console.log(rev,name,JSON.stringify(Object.fromEntries(Object.keys(rows[0]).filter(k=>rows[0][k]!=null).map(k=>[k,median(rows.map(r=>r[k]))]))));
 }
 console.log(rev,'report+settle+refresh',median(samples.report.map((r,i)=>r.ms+(samples.settle?.[i].ms||0)+samples.refresh[i].ms)));
}
