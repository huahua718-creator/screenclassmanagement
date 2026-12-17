import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const gas = vm.createContext({});
vm.runInContext(readFileSync(new URL('../Code.gs', import.meta.url),'utf8'),gas);

test('swaps and empty slots are scoped to their own Monday',()=>{
  const base=Array(40).fill('');
  base[0]='國文';
  base[1]='英文';
  const events=[['','2026-12-14','調課','0','1'],['','2026-12-14','調課','1','7']];
  const result=gas.planWeek_(base,events,'2026-12-14');
  assert.equal(result[0],'英文');
  assert.equal(result[1],'');
  assert.equal(result[7],'國文');
  assert.deepEqual(gas.planWeek_(base,events,'2026-12-21'),base);
  assert.equal(base[0],'國文');
});

test('defer to next school day, exclude absentees and preserve order for named coverage',()=>{
  const date='2026-12-18';
  const roster=['A','B','C','D','E','F'];
  const events=[['',date,'順延','A','C'],['',date,'代班','B','F']];
  const run=(start,changes)=>gas.planDuties_(roster,2,date,start,changes);
  const days=run(date,events);
  assert.equal(days[0].assigned.join(),'C,F');
  assert.equal(days[0].available.join(),'D,E');
  assert.equal(days[1].date,'2026-12-21');
  assert.equal(days[1].assigned.join(),'A,D');
  assert.equal(run('2026-12-21',events)[0].assigned.join(),'A,D');
  assert.equal(days[2].assigned.join(),run(date,events.slice(0,1))[2].assigned.join());
  assert.equal(days[3].assigned.join(),'B,C');
  assert.throws(()=>gas.planDuties_(['A','A'],1,date,date,[]));
  assert.throws(()=>gas.planDuties_(roster,7,date,date,[]));
  assert.equal(gas.planDuties_([],1,date,date,[]).length,0);
});
