import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const g=vm.createContext({});
for(const file of ['Code.gs','sky.js'])vm.runInContext(readFileSync(new URL('../'+file,import.meta.url),'utf8'),g);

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
