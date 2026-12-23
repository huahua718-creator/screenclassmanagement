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
 assert.equal(a.points,60);assert.equal(a.buildings[0].fresh,true);
 assert.equal(a.buildings[1].date,'');rows[1][2]=d;
 assert.equal(progress([]).buildings[0].date,d);
 assert.equal(progress([['2026-04-10',10,10],[d,5,5]]).buildings[1].fresh,true);
});
test('class, exams and quiet hours disable animation, breaks allow campus',()=>{
 for(const s of [{period:true},{name:'午休'},{scene:'上課'},{name:'早自習'}])assert(g.skyClassTime(s));
 assert(!g.skyClassTime());assert(!g.skyClassTime({name:'下課'}));
 for(let i=0;i<100;i++){const {x,y}=g.skyDestination();assert(x>=320&&x<=1190&&y>=560&&y<=820)}
});
