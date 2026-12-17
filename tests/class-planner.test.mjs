import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import * as rules from '../api/class-plan.mjs';
const gas = vm.createContext({});
vm.runInContext(readFileSync(new URL('../Code.gs', import.meta.url),'utf8'),gas);

test('swaps and empty slots are scoped to their own Monday',()=>{
  const base=Array(40).fill('');
  base[0]='國文';
  base[1]='英文';
  const events=[['','2026-12-14','調課','0','1'],['','2026-12-14','調課','1','7']];
  const result=rules.planWeek_(base,events,'2026-12-14');
  assert.equal(result[0],'英文');
  assert.equal(result[1],'');
  assert.equal(result[7],'國文');
  assert.deepEqual(rules.planWeek_(base,events,'2026-12-21'),base);
  assert.equal(base[0],'國文');
});

test('defer to next school day, exclude absentees and preserve order for named coverage',()=>{
  const date='2026-12-18';
  const roster=['A','B','C','D','E','F'];
  const events=[['',date,'順延','A','C'],['',date,'代班','B','F']];
  const run=(start,changes)=>rules.planDuties_(roster,2,date,start,changes);
  const days=run(date,events);
  assert.equal(days[0].assigned.join(),'C,F');
  assert.equal(days[0].available.join(),'D,E');
  assert.equal(days[1].date,'2026-12-21');
  assert.equal(days[1].assigned.join(),'A,D');
  assert.equal(run('2026-12-21',events)[0].assigned.join(),'A,D');
  assert.equal(days[2].assigned.join(),run(date,events.slice(0,1))[2].assigned.join());
  assert.equal(days[3].assigned.join(),'B,C');
  assert.throws(()=>rules.planDuties_(['A','A'],1,date,date,[]));
  assert.throws(()=>rules.planDuties_(roster,7,date,date,[]));
  assert.equal(rules.planDuties_([],1,date,date,[]).length,0);
});

test('Taiwan holidays and inclusive custom ranges do not consume duty turns',()=>{
  const off=rules.planCalendar_([['2026-12-18','2026-12-21'],['2026-12-23','']]);
  assert(off.has('2026-12-25') && off.has('2027-02-10'));
  const days=rules.planDuties_(['A','B','C'],1,'2026-12-17','2026-12-17',[],off);
  assert.equal(days[1].date,'2026-12-22');
  assert.equal(days[1].assigned[0],'B');
  assert.equal(days[2].date,'2026-12-24');
  assert.equal(days[3].date,'2026-12-28');
  assert.equal(days[3].assigned[0],'A');
  assert.throws(()=>rules.planCalendar_([['2026-12-20','2026-12-19']]));
  assert.throws(()=>rules.planCalendar_([['2026-02-30','']]));
});

test('planner rejects anonymous edits and reserves recognition and import for teachers',()=>{
  const sheet={getRange:()=>({getDisplayValues:()=>[['teacher-test'],['officer-test']]})};
  gas.CacheService={getScriptCache:()=>({get(){},put(){},remove(){}})};
  const check=input=>gas.plannerAuthorize_(sheet,input);
  assert.throws(()=>check({role:'教師'}));
  assert.throws(()=>check({pass:'officer-test',action:'recognizeSchedule'}));
  assert.throws(()=>check({pass:'officer-test',kind:'匯入課表'}));
  assert.equal(check({pass:'teacher-test',kind:'匯入課表'}),'教師');
  assert.equal(check({pass:'officer-test',kind:'修正課表'}),'幹部');
  assert.equal(gas.plannerRole_(['identical','identical'],'identical'),'');
});

test('reject empty, malformed and formula-based timetable imports',()=>{
  assert.throws(()=>gas.planGrid_(['國文']));
  assert.throws(()=>gas.planGrid_(Array(40).fill('')));
  assert.throws(()=>gas.planSubject_('  =1+2'));
  assert.equal(gas.planGrid_(Array(40).fill(' 國文 '))[0],'國文');
});
