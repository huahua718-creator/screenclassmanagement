import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createTrial,applyTrial,taipei} from '../trial-core.mjs';
import {randomUUID} from 'node:crypto';

const g=vm.createContext({});
vm.runInContext(readFileSync(new URL('../Code.gs',import.meta.url),'utf8'),g);
g.routineDigest_=JSON.stringify;
function setup(schedule='全自動',rate=60){
  const config=['第一輪','開放','','1','',schedule,String(rate),'1','08:00'];
  const history=[],roster=['a','b','c','d','e'];
  const state={points:50,now:'2027-01-04 08:00:00'};
  function run(seat,choice,version){
    const world={points:state.points,buildings:[0,1,2,45].map(id=>({id,name:'建築'+id,cost:50+id}))};
    const ballot=seat?{choice,version:version??run().version}:null;
    const r=g.skyElection_(world,roster,config,history,state.now,seat,ballot);
    if(r.write)history[r.index<0?history.length:r.index]=r.write;
    return r.vote;
  }
  return {history,config,state,run};
}

test('early close, duplicate and stale ballot protection, auto build once',()=>{
  const {run,state,history}=setup();
  const first=run();
  assert.equal(first.threshold,3);
  assert.equal(first.until,'2027-01-11 08:00');
  assert.equal(run('a',1).options[1].votes,undefined);
  assert.throws(()=>run('a',2),/限投/);
  run('b',1);
  assert.equal(run('c',1).status,'集資中');
  assert.equal(run().open,false);
  state.points=51;
  assert.equal(run().status,'已落成');
  assert.equal(run().previous,'建築1');
  assert.equal(run().options.some(o=>o.id===1),false);
  assert.throws(()=>run('d',0,first.version),/輪次/);
  assert.equal(run().balance,0);
  assert.equal(history.length,1);
});
test('weekly pause, frozen deadline, minimum participation and delayed sync',()=>{
  const {run,config,state,history}=setup('每週');
  config[3]='2';
  run('a',0);
  config[8]='09:00';
  config[1]='暫停';
  state.now='2027-01-11 08:01:00';
  assert.equal(run().status,'已暫停');
  config[1]='開放';
  assert.equal(run().status,'未達門檻');
  assert.equal(history[0][8],'0');
  assert.equal(run().nextAt,'2027-01-11 09:00');
  state.now='2027-01-11 09:00:00';
  run('a',0);run('b',0);
  assert.equal(run('c',0).status,'已落成');
  assert.equal(run().nextAt,'2027-01-18 09:00');
  state.now='2027-01-18 09:00:00';
  assert.equal(run().open,true);
  run('a',2);
  state.now='2027-01-26 12:00:00';
  assert.equal(run().status,'未達門檻');
  assert.equal(run().open,true);
});
test('single runoff includes only highest tied options, including civic projects',()=>{
  const {run,history}=setup('每週',80);
  for(let i=0;i<2;i++){
    run('a',0);run('b',45);run('c',0);
    assert.equal(run('d',45).status,'平手');
    if(!i){
      assert.equal(run().runoff,true);
      assert.equal(run().options.map(x=>x.id).join(','),'0,45');
      assert.throws(()=>run('a',2),/候選/);
    }
  }
  assert.equal(run().open,false);
  assert.equal(run().spent,0);
  assert.equal(history.length,2);
});
test('legacy manual migration preserves existing votes and avoids empty poll writes',()=>{
  const {run,config,history}=setup('');
  run('a',0);run('b',0);
  config[5]='全自動';
  assert.equal(run().cast,2);
  assert.equal(run('c',0).status,'已落成');
  config[1]='開票';
  assert.equal(run().open,false);
  assert.equal(history.length,1);
  config[6]='101';
  assert.throws(()=>run(),/F2/);
});
test('trial workbook defaults to 18 of 30 and leaves existing five-column sheets manual',()=>{
  const {state}=createTrial('測試');
  const plan=()=>applyTrial(state,{action:'getClassPlanner'}).sky.vote;
  assert.equal(plan().threshold,18);
  const rows=state.sheets['建設投票'];
  rows.forEach(r=>r.length=5);
  assert.equal(plan().schedule,'手動');
  assert.equal(rows[0].length,10);
  rows[0][5]='備註';rows[1][5]='自訂值';
  assert.equal(plan().schedule,'手動');
  assert.equal(rows[1][5],'自訂值');
});

test('30-person trial shares the 18th ballot and next round across student and display sessions',()=>{
  const {state}=createTrial('測試');
  const planner=()=>applyTrial(state,{action:'getClassPlanner'}).sky.vote;
  const first=planner(),choice=first.options[0].id;
  assert.ok(first.options[0].cost<=first.balance);
  for(const row of state.sheets.Students.slice(2,20)){
    row[2]=randomUUID().slice(0,8);
    applyTrial(state,{action:'campusDesk',mode:'student',seatNo:row[0],pwd:row[2],
      day:taipei().slice(0,10),op:'vote',choice,version:first.version});
  }
  const next=planner();
  assert.equal(next.previous,first.options[0].name);
  assert.equal(next.open,false);
  assert.ok(next.nextAt);
  assert.equal(next.cast,18);
  assert.equal(next.spent,first.spent+first.options[0].cost);
  assert.equal(planner().spent,next.spent);
  state.sheets['建設投票'][1][9]='0';
  const reopened=planner();
  assert.equal(reopened.open,true);
  assert.equal(reopened.cast,0);
});

test('starter candidates, saved ballot and cooldown across the configured opening minute',()=>{
  const {run,config,state,history}=setup('全自動',40);
  config[9]='5';
  state.points=60;
  const initial=run();
  assert.equal(initial.firstProject,true);
  assert.deepEqual(Array.from(initial.options,option=>option.id),[0,1]);
  run('a',0);
  config[4]='建築2';
  assert.equal(run('b',0).status,'已落成');
  assert.equal(history[0][8],'50');
  assert.equal(run().nextAt,'2027-01-09 08:00');
  state.now='2027-01-09 07:59:59';
  assert.equal(run().open,false);
  state.now='2027-01-09 08:00:00';
  assert.deepEqual(Array.from(run().options,option=>option.id),[2]);
});

test('changing the configured rate preserves historical points and applies to newly recorded days',()=>{
  const {state}=createTrial('測試');
  const planner=()=>applyTrial(state,{action:'getClassPlanner'}).sky;
  const ledger=state.sheets['班務日結'];
  ledger.forEach(row=>row.length=5);
  const old=planner();
  const config=state.sheets['自治設定'].find(row=>row[0]==='班務點數');
  config[1]='15';
  assert.equal(planner().points,old.points);
  const first=ledger.find(row=>row[1]===30||row[1]==='30');
  assert.equal(first[5],'10');
  const unused=g.planDate_(taipei().slice(0,10),-16);
  ledger.push([unused,2,2,0,0]);
  assert.equal(planner().points,old.points+30);
  assert.equal(ledger.at(-1)[5],'15');
});
