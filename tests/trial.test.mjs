import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrial,applyTrial,taipei} from '../trial-core.mjs';
import {handle} from '../api/trial.mjs';

function setup(){
  const {state,passwords}=createTrial('七年三班');
  const run=(action,params={})=>applyTrial(state,{...params,action});
  const campus=(params={})=>run('campusDesk',{pass:passwords.teacher,day:taipei().slice(0,10),...params});
  return {state,passwords,run,campus};
}
test('trial starts with real V4 views, matched assignments, sample city and 30 avatars',()=>{
  const {run,campus}=setup();
  const plan=run('getClassPlanner');
  assert.equal(plan.sky.avatars.length,30);
  assert.equal(plan.sky.city.islands.filter(x=>x.date).length,6);
  assert.equal(plan.sky.vote.open,true);
  assert.equal(run('getTodayTasks').length,4);
  assert.equal(Object.values(run('getUnsettledMissingItems')).flat().length,5);
  assert.deepEqual(Array.from(plan.campus.progress,x=>x.done),[27,28]);
  assert.equal(campus().hub.projects[0].tasks.length,3);
  assert.equal(campus().hub.meetings.length,1);
  const auth={mode:'student',seatNo:'01',pwd:'1234',pass:''};
  campus({...auth,op:'avatar',look:[2,4,1,3,2]});
  assert.equal(run('trialSeats')[0].look[0],2);
  const vote=campus(auth).vote;
  campus({...auth,op:'vote',choice:vote.options[0].id,version:vote.version});
  assert.equal(run('getClassPlanner').sky.vote.cast,1);
});
test('student construction progress uses the saved daily rate and excludes personal check-ins',()=>{
  for(const rate of [0,7]){
    const {state,run}=setup();
    const auth={mode:'student',seatNo:'01',pwd:'1234'};
    const day=taipei().slice(0,10);
    state.sheets['班務日結'].push([day,0,0,0,0,String(rate)]);
    const view=run('campusDesk',auth);
    assert.ok(view.workVersion);
    assert.equal(view.vote.todayWork.rate,rate);
    const id=view.tasks.find(t=>t.personal).id;
    const checked=run('campusDesk',{...auth,day,op:'personal',id});
    assert.equal(checked.vote.earned,view.vote.earned);
    const work=run('getClassPlanner').routine.items.find(t=>!t.duty);
    const request={...auth,day,workVersion:view.workVersion,item:work.id,op:'完成'};
    run('changeRoutine',request);
    assert.throws(()=>run('changeRoutine',request),/班務已更新/);
    const after=run('campusDesk',auth);
    assert.equal(after.vote.earned-view.vote.earned,rate);
    assert.equal(after.vote.todayWork.done,1);
    assert.equal(after.vote.todayWork.total,view.vote.todayWork.total);
  }
});
test('steward setup upgrades existing sheets once and respects teacher switches without changing the work version',()=>{
  const {state,run}=setup();
  const sheet=state.sheets['自主班務設定'];
  const plan=()=>run('getClassPlanner').routine;
  const before=plan();
  assert.equal(before.steward.grace,15);
  const setting=k=>sheet.find(row=>row[0]===k);
  setting('逾時寬限分鐘')[1]='0';
  sheet.splice(sheet.indexOf(setting('班務逾時提示')),1);
  assert.equal(plan().steward.grace,0);
  setting('班務逾時提示')[1]='停用';
  assert.equal(plan().steward.alerts,false);
  setting('逾時寬限分鐘')[1]='-1';
  assert.equal(plan().steward.grace,15);
  setting('智慧班務管家')[1]='停用';
  assert.equal(plan().steward,undefined);
  assert.equal(plan().version,before.version);
  assert.equal(sheet.filter(row=>row[0]==='班務逾時提示').length,1);
});
test('teacher tracking is private, rejects stale changes, and clears on the shared board completion',()=>{
  const {state,run,campus,passwords}=setup();
  const s=state.sheets,day=taipei().slice(0,10);
  s['班務工作'].push(['每日','確認器材','1234567','','']);
  const view=campus(),item=view.tasks.find(t=>t.label==='確認器材').id;
  const change={item,op:'trackRoutine',follow:true,workVersion:view.workVersion};
  assert.throws(()=>campus({...change,pass:passwords.leader}),/僅限教師/);
  const student={mode:'student',seatNo:'01',pwd:'1234',pass:''};
  assert.throws(()=>campus({...change,...student}),/僅限教師/);
  assert.throws(()=>campus({...change,day:'2026-01-01'}),/日期/);
  const tracked=campus(change);
  assert.ok(tracked.brief.watch.some(t=>t.id===item&&t.since));
  assert.throws(()=>campus(change),/追蹤狀態/);
  assert.equal(campus(student).brief,undefined);
  assert.equal(campus({pass:passwords.leader}).brief,undefined);
  const board=run('getClassPlanner');
  assert.equal(board.brief,undefined);
  assert.equal(board.routine.version,view.workVersion);
  assert.ok(!JSON.stringify(board).includes('追蹤項目'));
  const unpin=campus({...change,follow:false});
  assert.ok(!unpin.brief.watch.some(t=>t.id===item));
  campus(change);
  run('changeRoutine',{day,item,op:'完成',workVersion:board.routine.version});
  const refreshed=campus().brief;
  assert.equal(refreshed.done,view.brief.done+1);
  assert.ok(!refreshed.watch.some(t=>t.id===item));
  assert.throws(()=>campus(change),/班務已變更/);
  const daily=s['教師班務追蹤'].filter(r=>r[0]===day);
  assert.equal(daily.length,1);
  assert.equal(daily[0][1],refreshed.summary);
  assert.equal(daily[0][2],'[]');
});
test('teacher reminders honor independent thresholds, attendance and unassigned switches',()=>{
  const {state,campus}=setup(),s=state.sheets;
  const set=(key,value)=>{s['自主班務設定'].find(r=>r[0]===key)[1]=value};
  s['班務工作'].push(['每日','主持班會','1234567','','','輪值主持']);
  s['出缺席紀錄'].push([taipei().slice(0,10),'01','請假','待確認']);
  const b=campus().brief;
  assert.ok(b.watch.some(t=>t.reason==='待指派'));
  assert.ok(b.alerts.some(a=>a.tab==='點名'));
  set('未指派提醒','停用');set('點名待確認提醒','停用');set('教師逾時分鐘','停用');
  const after=campus().brief;
  assert.equal(after.watch.length,0);
  assert.ok(!after.alerts.some(a=>a.tab==='點名'));
});
test('teacher permissions and current staff grants are enforced server-side',()=>{
  const {run,passwords,campus}=setup();
  const info=campus({op:'v4',cmd:'edit',sheet:'幹部名冊'}).hub.editor;
  assert.equal(info.rows[0][2],'');
  const change={op:'v4',cmd:'save',sheet:'幹部名冊',index:0,version:info.version,values:info.rows[0]};
  change.values[4]='FALSE';
  assert.throws(()=>campus({...change,pass:passwords.leader}));
  campus(change);
  assert.throws(()=>campus(change),/已變更/);
  assert.throws(()=>run('changeClassPlanner',{kind:'調課',pass:passwords.leader}),/未獲授權/);
  const msg={type:'提醒事項',title:'帶水壺',date:taipei().slice(0,10)};
  assert.throws(()=>run('trialNotice',{...msg,pass:passwords.study}),/僅限教師/);
  run('trialNotice',{...msg,pass:passwords.teacher});
  assert.equal(run('getTodayTasks').at(-1).range,msg.title);
  assert.throws(()=>run('trialNotice',{...msg,title:'<img>',pass:passwords.teacher}));
  const order=run('trialSeats').map(x=>x.no);
  assert.equal(run('swapSeats',{from:0,to:1,order,pass:passwords.teacher})[0].no,'02');
});
test('same-name classrooms remain isolated, writes keep expiry, stale writes fail',async()=>{
  const map=new Map();
  let stale=false;
  function store([cmd,key,value,extra,old,next]){
    if(cmd==='GET')return map.get(key);
    if(cmd==='SET'){assert.equal(old,604800);map.set(key,value);return 'OK'}
    if(!next)return 1;
    assert.match(key,/KEEPTTL/);
    if(stale||map.get(extra)!==old)return 0;
    map.set(extra,next);return 1;
  }
  const req=async(action,trialId,params={})=>handle(new Request('https://example.org/api/trial',{method:'POST',
    headers:{'content-type':'application/json'},body:JSON.stringify({action,trialId,name:'同名班',...params})}),store);
  const a=await (await req('create')).json(),b=await (await req('create')).json();
  assert.notEqual(a.id,b.id);
  const params={pass:a.passwords.teacher,type:'作業',date:taipei().slice(0,10),title:'國文'};
  assert.equal((await req('trialNotice',a.id,params)).status,200);
  assert.equal((await (await req('getTodayTasks',b.id)).json()).data.length,4);
  assert.equal((await (await req('status',a.id)).json()).expires,a.expires);
  stale=true;
  assert.equal((await req('trialNotice',a.id,params)).status,409);
  map.clear();
  assert.equal((await req('status',a.id)).status,410);
});

test('mascot election authenticates 30 students, hides live counts and unlocks companions from unique goals',()=>{
  const {state,run,campus}=setup();
  const plan=()=>run('getClassPlanner').sky.town.mascot;
  const f=plan();
  assert.equal(f.total,30);
  const vote={op:'mascotVote',round:f.round,choice:'雲朵柴犬'};
  const student=i=>({...vote,mode:'student',seatNo:String(i).padStart(2,'0'),pwd:'1234',pass:''});
  assert.throws(()=>campus(vote));
  assert.throws(()=>campus({...student(1),pwd:'wrong'}));
  assert.throws(()=>campus({...student(1),round:'old'}));
  assert.throws(()=>campus({...student(1),choice:'other'}));
  const first=campus(student(1)).mascot;
  assert.equal(first.voted,true);
  assert.equal(first.cast,1);
  assert.equal(first.counts,null);
  assert.throws(()=>campus(student(1)));
  for(let i=2;i<=30;i++)campus(student(i));
  const result=plan();
  assert.equal(result.winner,'雲朵柴犬');
  assert.deepEqual([...result.counts],[0,30,0]);
  assert.equal(result.unlocked[0],result.winner);
  const archive=state.sheets['班級回憶館'];
  for(let i=0;i<8;i++)archive.push(['永久|test'+i,'2026-12-01','test','獎勵','1','完成建設']);
  archive.push(archive.at(-1));
  assert.equal(plan().achievements,result.achievements+8);
  assert.equal(plan().unlocked.length,3);
  state.sheets['吉祥物票選'].push(['第二輪','開放','','1','3','8','','','','','']);
  assert.throws(()=>campus(student(1)));
  assert.equal(plan().winner,result.winner);
  assert.equal(plan().cast,0);
});
