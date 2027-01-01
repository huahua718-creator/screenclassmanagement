import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const g=vm.createContext({});
for(const file of ['Code.gs','sky.js'])vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),g);

test('construction progress distinguishes voting, funding and scheduled reopening',()=>{
 const vote={options:[{name:'天空書屋',cost:30}],winner:'天空書屋',balance:20,total:30,cast:4};
 const funding=g.skyBuildProgress({...vote,status:'集資中'});
 assert.match(funding.title,/還差 10 點/);
 assert.equal(funding.max,30);assert.equal(funding.value,20);
 const voting=g.skyBuildProgress({...vote,open:true,threshold:18});
 assert.match(voting.detail,/再 14 票/);
 assert.equal(voting.max,18);assert.equal(voting.value,4);
 const impossible=g.skyBuildProgress({...vote,open:true,threshold:31,minimum:31});
 assert.match(impossible.detail,/最低票數超過班級人數/);
 const waiting=g.skyBuildProgress({...vote,status:'已落成',nextAt:'2027-01-05 08:00'});
 assert.match(waiting.detail,/2027-01-05 08:00/);
 assert.equal(waiting.max,undefined);
});

test('daily construction goal rounds up and distinguishes available work from a longer goal',()=>{
 const vote={options:[{name:'天空書屋',cost:30}],winner:'天空書屋',balance:10,status:'集資中'};
 const goal=(rate,done=0,total=3,extra={})=>g.skyBuildProgress({...vote,todayWork:{rate,done,total},...extra}).goal;
 assert.match(goal(10),/再完成 2 項班務就能落成/);
 assert.match(goal(7),/再完成 3 項/);
 assert.match(goal(7,2),/還需 3 項班務 · 今天可做 1 項/);
 assert.match(goal(7,3),/今日班務已完成/);
 assert.match(goal(7,0,0),/今日無班務/);
 assert.match(goal(0),/不計點/);
 assert.match(goal(10,0,5,{balance:0,earned:10,spent:25}),/再完成 5 項/);
 assert.equal(goal(10,4),'');
 assert.equal(g.skyBuildProgress(vote).goal,'');
 for(const status of ['投票中','已落成','平手'])assert.ok(!goal(10,0,3,{status}));
});
test('opening ceremony seats the whole class, then cheers and settles for the photo',()=>{
 for(const n of [1,15,16,30,31,60]){
  const at=t=>Array.from({length:n},(_,i)=>g.skyParade(i,n,t));
  assert.ok(at(0).every(a=>a.x<0||a.x>360));
  assert.ok(at(2).every(a=>a.pose.kind==='walk'));
  const photo=at(9);
  assert.equal(new Set(photo.map(a=>[a.x,a.y].join())).size,n);
  assert.ok(photo.every(a=>a.x>=10&&a.x<=350&&a.y<=192&&a.jump===0&&a.pose.kind==='talk'));
  assert.ok(at(5).every(a=>a.pose.gesture==='揮手'));
  assert.ok(at(5).some(a=>a.jump>0));
 }
});
test('avatar validation rejects invalid parts including formulas',()=>{
 const v=[3,5,3,5,4];
 assert.equal(g.skyLook_(v),v);
 for(const invalid of [undefined,{},[],[1,2,3,4,5],[0,0,0,0,-1],['=1',0,0,0,0]])assert.throws(()=>g.skyLook_(invalid));
});
test('avatar update uses authenticated seat and preserves other students',()=>{
 const rows=[['05','0','1','2','3','4','old']];
 const sheet={getLastRow:()=>rows.length+1,getRange:i=>({getDisplayValues:()=>rows.map(r=>r.map(String)),setNumberFormat(){return this},setValues:([row])=>rows[i-2]=row})};
 const ss={getSheetByName:()=>sheet};
 const a=[1,2,3,4,0];
 g.skyStudent_(ss,'16',a,'now');
 g.skyStudent_(ss,'16',a,'again');
 assert.equal(rows.length,2);assert.equal(rows[0][6],'old');
 assert.deepEqual(Array.from(g.skyStudent_(ss,'16')),a);
});
test('construction counts each day once and keeps past unlocks even if reopened',()=>{
 const d='2026-04-16',rows=[['天空書屋','150',''],['櫻花亭','50',''],['星空觀測站','300','']];
 const progress=daily=>g.skyProgress_(daily,10,rows,d);
 const a=progress([[d,5,6],[d,6,6],['2026-04-17',6,6]]);
 assert.equal(a.points,60);assert.equal(a.buildings[0].fresh,false);
 assert.equal(a.buildings[1].date,'');rows[1][2]=d;
 assert.equal(progress([]).buildings[0].date,d);
 assert.equal(progress([['2026-04-10',10,10],[d,5,5]]).buildings[1].fresh,false);
});
test('class, exams and quiet hours disable animation, breaks allow campus',()=>{
 for(const s of [{period:true},{name:'午休'},{scene:'上課'},{name:'早自習'}])assert(g.skyClassTime(s));
 assert(!g.skyClassTime());assert(!g.skyClassTime({name:'下課'}));
});
test('30 students have separate activity areas with and without new buildings',()=>{
 for(const buildings of [[],[0],[1],[0,1,2]]){
  const places=g.skyPlaces(30,buildings);
  for(const [kind,n] of Object.entries({ball:4,read:4,talk:8,walk:14})){
   assert.equal(places.filter(p=>p.kind===kind).length,n);
  }
  for(let n=0;n<600;n++){
   const cast=places.map(p=>g.skyPose(p,n/10,30));
   let overlaps=0;
   cast.forEach((a,i)=>{
    assert(a.x>80&&a.x<1450&&a.y>400&&a.y<850);
    for(const b of cast.slice(0,i)){
     const size=(a.size+b.size)/2;
     if(Math.abs(a.x-b.x)<24*size&&Math.abs(a.y-b.y-32*(a.size-b.size))<56*size)overlaps++;
    }
   });
   assert(overlaps<=2);
  }
 }
});
test('play follows a continuous path through the hoop and returns to the dribbler',()=>{
 const players=g.skyPlaces(30).filter(p=>p.kind==='ball');
 const ball=t=>g.skyBall(players.map(p=>g.skyPose(p,t,30)),t);
 assert.equal(ball(5.8).x,1347);
 assert.equal(ball(5.8).y,347);
 assert(ball(5.2).y<347);
 for(const t of [2,2.8,4.3,4.6,5.8,6.24,6.8,7.8,9]){
  const a=ball(t-.001),b=ball(t+.001);
  assert(Math.hypot(a.x-b.x,a.y-b.y)<3);
 }
});
test('variable rosters retain every student and avoid incomplete basketball teams',()=>{
 for(const n of [0,1,2,6,9,16,29,31,40,60]){
  const places=g.skyPlaces(n);
  assert.equal(places.length,n);
  assert([0,4].includes(places.filter(p=>p.kind==='ball').length));
 }
});
const election=(seats=['01','02','03'])=>{
 const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../Code.gs',import.meta.url),'utf8'),ctx);
 ctx.routineDigest_=JSON.stringify;
 const ledger=[],config=['一','開放','','2',''],rows=[['櫻花亭','50',''],['天空書屋','150',''],['星空觀測站','300','']];
 function run(seat,choice,points=60,version=run.version){
   const w=ctx.skyProgress_([],10,rows,'2026-12-23');w.points=points;
   const result=ctx.skyElection_(w,seats,config,ledger,'2026-12-23 12:00:00',seat,choice===undefined?null:{choice,version});
   if(result.write)ledger[result.index<0?ledger.length:result.index]=result.write;
   run.version=result.vote.version;
   return result.vote;
 }
 run();return {run,config,rows};
};
test('one authenticated seat per round, private totals and stable prices',()=>{
 const {run,rows}=election();
 assert.throws(()=>run('04',0));assert.throws(()=>run('01',3));assert.throws(()=>run('01',0,60,'stale'));
 const a=run('01',1);assert.equal(a.cast,1);assert.ok(!('votes' in a.options[0]));
 assert.throws(()=>run('01',2));rows[1][1]='10';
 run('02',0);const b=run('03',1);assert.equal(b.status,'集資中');assert.equal(b.options[1].votes,2);
 assert.equal(run(null,undefined,180).balance,30);
 assert.equal(run(null,undefined,180).spent,150);
});
test('ties, quorum, pause, deadline and subsequent rounds',()=>{
 const {run,config}=election();
 config[1]='暫停';assert.throws(()=>run('01',0));config[1]='開放';
 run('01',0);run('02',1);config[1]='開票';assert.equal(run().status,'平手');
 config[0]='二';config[2]='2026-12-23 12:00';config[1]='開放';assert.equal(run().status,'未達門檻');
 config[0]='三';config[2]='';config[4]='櫻花亭';run();assert.throws(()=>run('01',2));
 run('01',0);run('02',0);config[1]='開票';assert.equal(run().balance,10);
 config[0]='四';config[1]='開放';config[4]='';assert.equal(run().options.length,2);
});
test('30 students rotate through real doors with unique chairs and no duplicate actors',()=>{
 const world={avatars:Array.from({length:30},(_,i)=>[i]),buildings:[0,1,2].map(id=>({id,date:'2026-12-23'})),preferences:['探索','悠閒','閱讀','運動']};
 const places=g.skyAssign(world,0);
 assert.equal(places.find(p=>p.index===0).visit.id,2);
 assert.equal(places.find(p=>p.index===1).visit.id,0);
 assert.equal(places.find(p=>p.index===2).visit.id,1);
 assert.equal(places.find(p=>p.index===3).kind,'ball');
 const seen=new Set();
 for(let t=0;t<110;t+=.5){
   const people=places.map(p=>g.skyTrip(p,t,30));
   assert.equal(new Set(people.map(a=>a.index)).size,30);
   const inside=people.filter(a=>a.phase==='inside');
   assert.equal(new Set(inside.map(a=>a.id+':'+a.chair)).size,inside.length);
   for(const a of people){
     assert.ok(Number.isFinite(a.x+a.y));
     if(a.phase)seen.add(a.index+a.phase);
   }
 }
 assert.equal(seen.size,26*3);
 world.buildings=[];
 assert.ok(g.skyAssign(world,0).every(a=>!a.visit));
});
test('construction uses locked ballot cost and student preferences accept only preset choices',()=>{
 for(const [balance,stage] of [[0,0],[29,0],[30,1],[69,1],[70,2],[99,2]]){
   const v={status:'集資中',balance,winner:'天空書屋',options:[{name:'天空書屋',cost:100}]};
   assert.equal(g.skyProject({vote:v}).stage,stage);
   v.status='已落成';assert.equal(g.skyProject({vote:v}),null);
 }
 assert.equal(g.skyPreference_('閱讀'),'閱讀');
 assert.throws(()=>g.skyPreference_('=1'));
});
test('six bridges and four styles per level, no skipping or double spending',()=>{
 const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../Code.gs',import.meta.url),'utf8'),ctx);
 ctx.routineDigest_=JSON.stringify;
 const rows=ctx.cityDefaults_().reverse(),ledger=[];
 const world={points:1000,buildings:['櫻花亭','天空書屋','星空觀測站'].map((name,id)=>({name,id,date:id===1?'2026-12-01':'',cost:50}))};
 const round=(name,seat,choice,version)=>{
   world.projects=ctx.cityPlan_(rows,ledger,world.buildings).projects;
   const a=ctx.skyElection_(world,['01','02'],[name,'開放','','1',''],ledger,'2026-12-23 10:00:00',seat,seat?{version,choice}:null);
   if(a.write)ledger[a.index<0?ledger.length:a.index]=a.write;
   return a.vote;
 };
 const v=round('A');assert.equal(v.options.length,12);
 assert.throws(()=>round('A','01',25,v.version));
 round('A','01',3,v.version);assert.equal(round('A','02',3,v.version).balance,820);
 const w=round('B');assert.ok(!w.options.some(o=>o.id===3));
 round('B','01',23,w.version);assert.equal(round('B','02',23,w.version).balance,700);
 const z=round('C');assert.equal(world.buildings[1].style,'玻璃');assert.equal(world.buildings[1].level,2);
 assert.ok(z.options.some(o=>o.id===25));assert.equal(z.spent,300);
});
test('weekly missions persist on reopening, award once and exclude future days',()=>{
 const rows=[['週任務','本週班務','3','花圃'],['累積','累積點數','100','彩旗']];
 const check=(week,archive)=>g.cityGoals_([['2026-12-22','3'],['2027-01-01','6']],[],rows,archive,week,'2026-12-23',100,[]);
 const a=check('2026-12-21',[]);assert.equal(a.awards.length,2);assert.equal(a.tasks[0].value,3);
 assert.equal(check('2026-12-21',a.awards).awards.length,0);
 assert.equal(check('2026-12-28',a.awards).tasks[0].done,false);
});
test('completed tiers retire every finish, including after a reload',()=>{
 const rows=g.cityDefaults_(),history=[];
 const buildings=[0,1,2].map(id=>({id,date:'2026-12-23'}));
 for(const [i,[name]] of rows.entries()){
   const row=[];row[6]='已落成';row[7]=name+(i<6?'':'・玻璃');row[9]='2026-12-23';history.push(row);
 }
 for(let i=0;i<2;i++){
   const plan=g.cityPlan_(rows,history,buildings);
   assert.equal(plan.projects.filter(p=>!p.date&&!p.disabled).length,0);
   assert.ok(buildings.every(b=>b.level===4));
 }
 history.pop();
 const partial=g.cityPlan_(rows,history,buildings).projects.filter(p=>!p.date&&!p.disabled);
 assert.equal(partial.length,4);assert.ok(partial.every(p=>p.level===4&&p.base===2));
});
test('six island stages render animated visitors across a full play cycle',()=>{
 let calls=0;
 const pen=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(obj,k)=>obj[k]||(()=>{})});
 const canvas=()=>({getContext:()=>pen});
 const ctx=vm.createContext({document:{createElement:canvas}});
 vm.runInContext(readFileSync(new URL('../city.js',import.meta.url),'utf8'),ctx);
 for(let id=0;id<6;id++){
   let t=0;const visitors=[[0],[1],[2],[3]];
   const draw=ctx.islandStage(canvas(),id,{city:{season:'冬'},avatars:visitors},(_,look,x,y)=>{assert.ok(visitors.includes(look)&&Number.isFinite(x+y));calls++},()=>t);
   for(t=0;t<9;t+=.25)draw();
 }
 assert.equal(calls,6*36*4);
});
test('V3.8.2 bridge itineraries are continuous, shared and capacity limited',()=>{
 const g=vm.createContext({});
 vm.runInContext(readFileSync(new URL('../city.js',import.meta.url),'utf8'),g);
 for(const count of [6,2,0]){
   const w={avatars:Array.from({length:30},(_,i)=>[i]),city:{islands:Array.from({length:6},(_,i)=>({id:i+3,date:i<count?'built':''}))}};
   const seen=new Set();let last;
   for(let t=0;t<190;t+=.25){
     const cast=g.cityTraffic(w,t),chairs=new Set();
     assert.equal(cast.length,30);
     for(const a of cast){
       assert.equal(a.look[0],a.index);assert.ok(a.id<count);
       if(last)assert.ok(Math.hypot(a.x-last[a.index].x,a.y-last[a.index].y)<38);
       if(a.phase==='visit'){
         assert.ok(!chairs.has(a.id+':'+a.chair));chairs.add(a.id+':'+a.chair);
         seen.add(a.index+':'+a.id);
       }
     }
     last=cast;
   }
   assert.equal(seen.size,count*30);
 }
});
test('outfit milestones, locked gear and identity-bound travel',()=>{
 const world={city:{islands:[3,4,5,6,7,8].map(id=>({id,date:''})),events:[]},buildings:[],avatars:[[0,1,0,1,0,0,0,0,0]]};
 const unlocked=g.skyWardrobe_(world);
 assert.equal(unlocked.filter(Boolean).length,3);
 for(const parts of [[8,0,0,0],[0,6,0,0],[0,0,'=1',0],[9,1,0,0]])assert.throws(()=>g.skyWear_(parts,unlocked));
 world.life={routes:[null],unlocked};
 const rows=[];
 const sheet={getRange:()=>({setNumberFormat(){return this},setValues:([r])=>rows.push(r)})};
 const c={seats:['01'],today:'2026-12-26',lifeRows:[],ss:{getSheetByName:()=>sheet}};
 const req={op:'travel',seatNo:'02',island:3,slot:'2026-12-26-end'};
 assert.throws(()=>g.skyLifeSave_(c,world,'01',req));assert.throws(()=>g.skyLifeSave_(c,world,'',req));
 world.city.islands.forEach(b=>b.date='2026-12-26');world.buildings=[{id:1,level:4}];
 assert.throws(()=>g.skyLifeSave_(c,world,'01',{...req,slot:'2026-12-25-end'}));
 g.skyLifeSave_(c,world,'01',req);assert.equal(rows[0][0],'01');
 assert.equal(g.skyWardrobe_(world).filter(Boolean).length,8);
 world.city.events=Array(10).fill(['','','','任務']);
 assert.ok(g.skyWardrobe_(world).every(Boolean));
});
test('30 requests rotate fairly through four places and expire at next break',()=>{
 const g=vm.createContext({});vm.runInContext(readFileSync(new URL('../city.js',import.meta.url),'utf8'),g);
 const w={city:{islands:[{id:3,date:'ok'},{id:4,date:'ok'}]},avatars:Array.from({length:30},(_,i)=>[i]),life:{slot:'a',routes:Array(30).fill([4,'a'])}};
 const visitors=new Set();
 for(let t=0;t<256;t++){
   const inside=g.cityTraffic(w,t).filter(a=>a.phase==='visit');
   assert.equal(new Set(inside.map(a=>a.chair)).size,inside.length);assert.ok(inside.length<=4);
   inside.forEach(a=>{assert.equal(a.id,1);visitors.add(a.index)});
 }
 assert.equal(visitors.size,30);
 w.life.slot='b';assert.ok(g.cityTraffic(w,5).some(a=>a.id===0));
});
test('V3.9 council restricts review, hides results, blocks duplicates and tracks execution',()=>{
 const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../Code.gs',import.meta.url),'utf8'),ctx);ctx.routineDigest_=JSON.stringify;
 const cfg=[['開放提案','是'],['審核代號','chief'],['執行代號','rep'],['提案類別','活動'],['最低票數','2']];
 const a={seat:'01'},b={seat:'02'},chief={staff:['班長','chief'],role:'班長'},rep={staff:['副班長','rep'],role:'副班長'};
 const rules=w=>ctx.councilRules_(cfg,w);
 let rows=[];
 const act=(who,input,stamp='2026-12-26 10:00:00')=>rows=[ctx.councilChange_(rows,rules(who),who,['01','02'],{id:'p',...input},stamp,'p')];
 const view=w=>ctx.councilView_(rows,w,rules(w));
 const submit={op:'propose',category:'活動',title:'週五',note:'選活動',options:['電影','桌遊']};
 assert.throws(()=>act(a,{...submit,title:'=1'}));
 act(a,submit);assert.equal(view(b).length,0);
 const review={op:'reviewProposal',approve:true};
 assert.throws(()=>act(rep,review));act(chief,review);
 const vote={op:'castProposal',version:view(a)[0].version,choice:0};
 assert.throws(()=>act(a,{...vote,choice:2}));assert.throws(()=>act(a,vote,'2026-12-29 10:00:00'));
 act(a,vote);assert.equal(view(chief)[0].counts,null);assert.throws(()=>act(a,vote));
 const copy=rows[0].slice();ctx.councilClose_(copy,'now');assert.equal(copy[7],'未達門檻');
 act(b,{...vote,choice:1});assert.equal(view(b)[0].status,'平手');
 rows=[];act(a,submit);act(chief,review);act(a,vote);act(b,vote);
 assert.equal(view(b)[0].result,'電影');
 const finish={op:'finishProposal',note:'已辦理'};assert.throws(()=>act(chief,finish));act(rep,finish);assert.equal(view(a)[0].status,'已完成');
});
test('V3.9 repeatable projects require max campus and retain prior levels and charges',()=>{
 const ctx=vm.createContext({});vm.runInContext(readFileSync(new URL('../Code.gs',import.meta.url),'utf8'),ctx);ctx.routineDigest_=JSON.stringify;
 const world={buildings:[{id:0,level:3,date:'ok'}],points:150};
 const rows=ctx.civicDefaults_(),history=[],plans=Array(6).fill({date:'ok'});
 const town=()=>ctx.civicPlan_(rows,history,world,plans);
 assert.ok(town().extras.every(p=>p.disabled));world.buildings[0].level=4;
 for(let i=0;i<2;i++){
   world.projects=town().extras;
   const run=ballot=>ctx.skyElection_(world,['01'],[String(i),'開放','','1',''],history,'2026-12-26 12:00:00','01',ballot);
   const v=run().vote;const result=run({version:v.version,choice:45+i*6});history.push(result.write);
   assert.equal(result.vote.balance,150-40*(i+1));assert.equal(town().levels[0].tier,i+1);
 }
});

const flagRow=()=>['第一屆','開放','','2','','','','','','',''];
const voteFlag=(row,seat,color='海洋藍',icon='山峰')=>g.flagRound_([row],['01','02'],'2026-12-27 09:00',seat,{round:'第一屆',color,icon});
test('flag votes require a current round and an authenticated unique seat, with no public early counts',()=>{
 const r=flagRow();
 for(const s of ['','03'])assert.throws(()=>voteFlag(r,s));
 assert.throws(()=>voteFlag(r,'01','不存在'));
 assert.throws(()=>voteFlag(r,'01','海洋藍','=1'));
 const a=voteFlag(r,'01');assert.equal(a.view.counts,null);assert.equal(a.view.cast,1);
 r.splice(4,7,...a.write);assert.throws(()=>voteFlag(r,'01'));
 r[0]='第二屆';assert.throws(()=>voteFlag(r,'02'));
 r[0]='第一屆';r[1]='暫停';assert.throws(()=>voteFlag(r,'02'));
 r[1]='開放';r[2]='2026-12-27 09:00';assert.throws(()=>voteFlag(r,'02'));
 assert.match(g.flagRound_([r],['01','02'],r[2]).view.status,/未達/);
});
test('flag winners are independent and frozen, ties retain the incumbent component',()=>{
 const r=flagRow();r.splice(4,7,...voteFlag(r,'01').write);
 const b=voteFlag(r,'02','莓果紅');
 assert.equal(b.view.color,'翡翠綠');assert.equal(b.view.icon,'山峰');
 assert.equal(b.view.counts[1][2],2);
 r.splice(4,7,...b.write);assert.equal(g.flagRound_([r],[],'later').write,null);
 const next=flagRow();next[0]='第二屆';
 assert.equal(g.flagRound_([r,next],[],'later').view.icon,'山峰');
 assert.throws(()=>g.flagRound_([r,r],[],'later'));
});
test('the public bench seats two students without duplicating avatars or changing hidden scenery',()=>{
 const w={buildings:[],avatars:Array(30).fill([]),town:{levels:[{},{},{},{visible:true,tier:1}]}};
 const places=g.skyAssign(w,0),pair=places.filter(a=>a.bench);
 assert.equal(pair.length,2);assert.equal(new Set(places.map(a=>a.index)).size,30);
 for(const p of pair)assert.ok([0,6,12].some(t=>g.skyTrip(p,t,30).kind==='read'));
 w.town.levels[3].visible=false;assert.ok(!g.skyAssign(w,0).some(a=>a.bench));
});

test('city guide prioritizes the configured scene and skips completed jobs',()=>{
 const d={guide:[['16:00','放學','班務','檢查'],['07:00','晨間','作業','整理']],open:1};
 assert.equal(g.cityGuide(d,'06:59',[],[]),null);
 assert.equal(g.cityGuide(d,'16:01',[{status:'已完成'}],[]).key,'求助');
 assert.equal(g.cityGuide(d,'07:30',[],[{title:'A',done:1,total:2}]).key,'作業');
 assert.equal(g.citySky({time:'自動',weather:'雨天'},'2026-12-27','19:01').phase,'夜晚');
});
test('delegation follows confirmed absence, excludes private content and ends upon return',()=>{
 const person=(id,sub,no)=>['班長',id,'','TRUE','','','','','','','',sub,'',no];
 const a=person('A','B','01'),b=person('B','','02'),c={people:[a,b],ss:{getSheetByName:()=>null},self:{},absent:['01'],tickets:[['id','2026-12-26 01:00:00','私人','私密','學生01','教師','待處理']]};
 assert.equal(g.deskOwner_(c,'A'),'B');
 const read=who=>g.serviceDesk_(c,who,{},'2026-12-27 10:00:00',[]);
 assert.equal(read({staff:b}).list.length,0);assert.equal(read({seat:'02'}).list.length,0);
 assert.equal(read({teacher:true}).list[0].overdue,true);assert.equal(read({seat:'01'}).list.length,1);
 c.absent=[];assert.equal(g.deskOwner_(c,'A'),'A');
});
test('weekly votes hide counts until closing, reject duplicates and award only once',()=>{
 const table={'每週挑戰':[['齊心','班務次數','2','花園','開放']],'挑戰票箱':[],'班級回憶館':[]};
 const c={today:'2026-12-21',seats:['01','02'],self:{挑戰開票:'自動'},tickets:[],ss:{getSheetByName:n=>({getLastRow:()=>table[n].length+1,getRange:i=>({getDisplayValues:()=>table[n],setNumberFormat(){return this},setValues:([r])=>table[n][i-2]=r})})}};
 const run=(seat,input)=>g.challenge_(c,{monday:'2026-12-21'},{row:[0,0,0,0,0,2]},seat,input);
 const vote={choice:0,version:run().version};
 assert.equal(run('01',vote).counts,null);assert.throws(()=>run('01',vote));
 assert.equal(run('02',vote).done,c.today);run();assert.equal(table['班級回憶館'].length,1);
});

test('teacher editor allowlist and code redaction',()=>{
 const row=['lead','01','hidden-pin','TRUE',...Array(10).fill('')];
 g.Utilities={base64EncodeWebSafe:()=> 'v',computeDigest:()=>[],DigestAlgorithm:{SHA_256:'SHA'}};
 const c={ss:{getSheetByName:()=>({getLastRow:()=>2,getRange:()=>({getDisplayValues:()=>[Array(14).fill(''),row]})})}};
 assert.throws(()=>g.hubSettings_(c,{seat:'01'},{sheet:'學生'}));
 assert.throws(()=>g.hubSettings_(c,{teacher:true},{sheet:'班務權限'}));
 const config=g.hubSettings_(c,{teacher:true},{sheet:'幹部名冊'});
 assert.ok(!JSON.stringify(config).includes('hidden-pin'));
 assert.throws(()=>g.hubSettings_(c,{teacher:true},{sheet:'幹部名冊',index:0,cmd:'save',version:'old',values:row}));
});
test('meeting speaking order and chair / writer separation',()=>{
 const m={agenda:['A','B'],step:0,chair:'01',writer:'02',queue:[],notes:[]};
 const run=(cmd,s)=>g.hubMeeting_(m,cmd,{note:'進度'},s,false,'2026-12-27 10:00');
 run('speak','03');assert.throws(()=>run('speak','03'));assert.throws(()=>run('minutes','03'));
 run('minutes','02');assert.throws(()=>run('advance','02'));run('advance','01');
 assert.equal(m.notes[0].topic,'A');run('adjourn','01');assert.throws(()=>run('speak','04'));
});
test('project task owner scope, progress, deadline and finalization',()=>{
 const p={members:['01'],lead:'01',due:'2027-01-03',tasks:[]};
 const run=(cmd,s,input={})=>g.hubProject_(p,cmd,{name:'認領',owner:'02',due:p.due,index:0,note:'完成',...input},s,false,['01','02','03'],'2026-12-27');
 assert.throws(()=>run('addTask','02'));assert.throws(()=>run('addTask','01',{due:'2027-01-04'}));
 run('addTask','01');run('join','03');assert.throws(()=>run('task','03'));assert.throws(()=>run('complete','01'));
 run('task','02');run('complete','01');assert.equal(p.closed,'2026-12-27');assert.throws(()=>run('task','02'));
});
test('semester rollover snapshots growth, preserves prior projects and rejects duplicate and unauthorized transitions',()=>{
 g.SpreadsheetApp={flush(){}};
 g.Utilities={base64EncodeWebSafe:()=> 'v',computeDigest:()=>[],DigestAlgorithm:{SHA_256:'SHA'}};
 const tables={'城市名片':[['城市名稱','天空']],'學期成長':[],'班級議會':[],'班務日結':[['2026-12-22','3','4','1','1']],
 '自治專案':[['id','第一學期','2026-12-22','設計','01','2027-01-02','{"tasks":[],"members":["01"],"lead":"01"}','ts']]};
 const c={today:'2026-12-27',tickets:[],seats:['01'],ss:{getSheetByName:n=>({getLastRow:()=>tables[n].length+1,getRange:i=>({getDisplayValues:()=>tables[n],setNumberFormat(){return this},setValues:rs=>tables[n].push(...rs)})})}};
 const run=(teacher,term='第一學期')=>g.hubDesk_(c,{}, {teacher},{term,cmd:'semester',name:'第二學期'},'2026-12-27 09:00:00');
 assert.throws(()=>run(false));const h=run(true);
 assert.equal(h.term,'第二學期');assert.equal(h.projects[0].name,'設計');assert.equal(h.history[0].growth[0][1],3);assert.equal(h.growth[0][1],0);
 assert.throws(()=>run(true,'第二學期'));assert.equal(tables['學期成長'].length,2);
});

test('hub scripts coexist with the map and sky campus in the browser global scope',()=>{
 const page=vm.createContext({});
 for(const file of ['hub.js','city.js','sky.js'])vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),page);
 assert.equal(typeof page.renderClassHub,'function');assert.equal(typeof page.createCity,'function');
});

test('festival airborne phase has a rotating outdoor host, closes the canopy before landing',()=>{
 const world={avatars:Array.from({length:30},(_,i)=>[i]),buildings:[0,1,2].map(id=>({id,date:'2026-12-23',level:4})),town:{levels:Array.from({length:6},()=>({visible:true,tier:1}))}};
 const places=g.skyAssign(world,0);
 assert.equal(places[0].visit,undefined);
 assert.equal(places[0].kind,'walk');
 assert.notEqual(g.skyAssign(world,1)[0].index,places[0].index);
 assert.equal(g.skyFlight(0).open,0);
 assert.equal(g.skyFlight(3).open,1);
 assert.equal(g.skyFlight(8).open,0);
 assert.equal(g.skyFlight(8).height,0);
 for(let t=0;t<8;t+=.05){
   const pose=g.skyFlight(t);
   assert.ok(pose.height>=0&&pose.height<=1);
   if(pose.open>0)assert.ok(pose.height>0);
 }
});

test('Avatar 3.0 follows all eight headings, including doorways and turns',()=>{
 const portrait=vm.runInNewContext(readFileSync(new URL('../sky-avatar.js',import.meta.url),'utf8')+'\nSkyPortrait');
 for(let i=0;i<8;i++){
   const angle=i*Math.PI/4;
   assert.equal(portrait.heading(Math.cos(angle),Math.sin(angle)),i);
   assert.equal(portrait.heading(0,0,i),i);
 }
 const places=g.skyAssign({buildings:[0,1,2].map(id=>({id,date:'built'})),avatars:Array(30).fill([]),town:{}},0);
 const directions=new Set();
 for(let t=0;t<120;t+=.25)for(const p of places){
   const a=g.skyTrip(p,t,30);
   if(a.kind==='walk'&&a.phase!=='inside'&&(a.dx||a.dy))directions.add(portrait.heading(a.dx,a.dy));
 }
 assert.equal(directions.size,8);
});

test('30 pupils rotate through outdoor stations without interrupting indoor visits',()=>{
 const places=g.skyAssign({buildings:[0,1,2].map(id=>({id,date:'built',level:3})),avatars:Array(30).fill([]),town:{}},0);
 function scene(t,weather,social=true){
   const cast=places.map(p=>g.skyTrip(p,t,30));
   g.skyRecess(cast,t,weather,social);
   assert.equal(new Set(cast.map(a=>a.index)).size,30);
   assert.ok(cast.every(a=>!a.phase||!a.gesture));
   return cast;
 }
 const dry=scene(0,'晴天');
 assert.ok(dry.some(a=>a.gesture==='跳繩'&&a.jump>0));
 assert.ok(dry.some(a=>a.gesture==='踢毽'));
 assert.ok(dry.some(a=>a.gesture==='拍照'));
 assert.ok(dry.some(a=>a.pass&&!a.pass.snow));
 const rain=scene(0,'雨天');
 assert.ok(rain.some(a=>a.shared>0));
 assert.ok(!rain.some(a=>a.jump||a.toss||a.pass));
 assert.ok(scene(0,'雪天').some(a=>a.pass?.snow));
 assert.ok(!scene(0,'雪天',false).some(a=>a.gesture));
 const stages=new Set(),visitors=new Set();
 for(let t=0;t<160;t++){
   for(const a of scene(t,'雪天')){
     if(a.snowman!==undefined)stages.add(a.snowman);
     if(a.station&&a.phase==='inside')visitors.add(a.index);
   }
 }
 assert.equal(stages.size,4);
 assert.equal(visitors.size,6);
});

test('mascot ballot stays private, respects pauses, deadline and ties, retains previous winner',()=>{
 const now='2026-12-28 10:00',seats=['01','02'];
 const old=['first','開票','','1','3','8','01','[0,0,1]','已開票','雲朵貓咪',now];
 const row=['second','暫停','','1','2','5','','','','',''];
 const run=(count,seat='',choice)=>g.mascotRound_([old,row],seats,now,count,seat,choice&&{round:'second',choice});
 assert.throws(()=>run(0,'01','雲朵精靈'));
 row[1]='開放';
 const first=run(2,'01','雲朵精靈');
 assert.equal(first.view.counts,null);
 assert.equal(first.view.unlocked.length,2);
 row.splice(6,5,...first.write);
 const tie=run(5,'02','雲朵柴犬');
 assert.equal(tie.view.status,'平票');
 assert.equal(tie.view.winner,'雲朵貓咪');
 assert.equal(tie.view.unlocked.length,3);
 row[2]=now;row[3]='2';
 assert.throws(()=>run(0,'02','雲朵精靈'));
 assert.equal(run(0).view.status,'未達門檻');
 row[3]='1';
 assert.equal(run(0).view.winner,'雲朵精靈');
 row[7]='[0,0,0]';
 assert.throws(()=>run(0));
});

test('three campus companions move in eight directions, fetch, shelter and read without joining airborne students',()=>{
 const ctx=vm.createContext({});
 for(const file of ['sky-avatar.js','mascots.js'])vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),ctx);
 const {update}=vm.runInContext('Mascots',ctx);
 const level={tier:1,visible:true},world={town:{levels:[,,,,level],mascot:{winner:'雲朵柴犬',unlocked:['雲朵柴犬','雲朵精靈','雲朵貓咪']}}};
 const state={},events=new Set(),directions=new Set();
 for(let frame=0;frame<1800;frame++){
   const cast=[{x:1020,y:650,index:1,kind:'walk',size:2},{x:450,y:700,index:2,kind:'read'},
     {x:750,y:600,index:3,kind:'walk',air:true}];
   const weather=['晴天','雨天','雪天'][Math.floor(frame/600)];
   const pets=update(state,world,cast,frame/20,{weather},true);
   assert.equal(pets.length,3);
   for(const p of pets){
     assert.notEqual(p.friend,3);
     if(p.moving)directions.add(p.dir);
     if(p.carry)events.add('fetch');
     if(p.star)events.add('star');
     if(p.pose==='sleep'&&p.event==='read')events.add('read');
     if(p.splash)events.add('rain');
     if(p.event==='snow')events.add('snow');
   }
 }
 assert.deepEqual(events,new Set(['fetch','star','read','rain','snow']));
 assert.equal(directions.size,8);
 level.visible=false;
 assert.equal(update(state,world,[],91,{},true).length,0);
});
