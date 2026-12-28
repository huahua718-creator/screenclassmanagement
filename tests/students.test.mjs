import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createTrial,applyTrial} from '../trial-core.mjs';

const plain=x=>JSON.parse(JSON.stringify(x));
function setup(){
  const {state,passwords}=createTrial('名冊測試');
  const call=(action,extra={})=>plain(applyTrial(state,{action,...extra}));
  const run=(cmd,args={})=>call('studentCenter',{cmd,pass:passwords.teacher,...args});
  const save=(rows,extra={})=>run('save',{version:run('read').version,rows,...extra});
  return {state,passwords,call,run,save,s:state.sheets};
}

test('CSV and pasted names accept reordered headings and detect duplicates and invalid styles',()=>{
  const parser=vm.runInNewContext(readFileSync(new URL('../students.js',import.meta.url),'utf8')+'\nStudentCenter');
  const parse=s=>plain(parser.parseRows(parser.parseText(s)));
  assert.deepEqual(parse('姓名,座號\n"陳,安",１'),[{id:'01',name:'陳,安'}]);
  assert.deepEqual(parse('02\t李晴\t馬尾\t黑\t暖杏\t湖水綠\t眼鏡')[0].look,[1,0,1,2,1]);
  assert.throws(()=>parse('1 姓甲\n01 姓乙'),/重複/);
  assert.throws(()=>parse('1 姓甲 短髮'),/全部/);
  assert.throws(()=>parse('01,=1'),/姓名/);
});

test('teacher only, stale data and invalid batches cannot overwrite students',()=>{
  const {run,save,passwords}=setup();
  assert.throws(()=>run('read',{pass:passwords.leader}));
  const start=run('read');
  assert.equal(start.rows.length,30);
  for(const bad of [{id:'1',name:'重複'},{id:'32',name:'=1'},{id:'33',name:'測試',look:[8,0,0,0,0]}])
    assert.throws(()=>save([{id:'01',name:'不應寫入'},bad]));
  assert.deepEqual(run('read'),start);
  const changed=save([{id:'01',name:'新姓名'}]);
  assert.deepEqual(changed.rows[0].look,start.rows[0].look);
  assert.throws(()=>save([{id:'01',name:'覆蓋'}],{version:start.version}),/重新載入/);
});

test('new credentials stay private and leaving disables login until restored',()=>{
  const {run,save,call}=setup();
  const batch=save(run('read').rows.map(({id,name})=>({id,name,reset:true})));
  assert.equal(new Set(batch.codes.map(x=>x.pwd)).size,30);
  const login=pwd=>call('validateStudentLogin',{seatNo:'01',pwd}).success;
  const pwd=batch.codes[0].pwd;
  assert.ok(login(pwd));
  assert.ok(!JSON.stringify([run('export'),run('read'),call('getStudentData')]).includes('"pwd"'));
  const left=run('leave',{id:'01',version:batch.version});
  assert.equal(login(pwd),false);
  assert.equal(call('trialSeats').length,29);
  const back=run('restore',{id:'01',version:left.version});
  assert.ok(login(back.codes[0].pwd));
  assert.equal(call('trialSeats').length,30);
});

test('renumber updates seating, project roles, assignments and appearances',()=>{
  const {run,call,state,s}=setup();
  state.order=call('trialSeats').map(x=>x.no);
  const {version,rows}=run('read');
  assert.throws(()=>run('move',{version,id:'01',to:'02'}));
  run('move',{version,id:'01',to:'45'});
  assert.equal(state.order[0],'45');
  assert.deepEqual(call('trialSeats')[0].look,rows[0].look);
  assert.equal(JSON.parse(s['自治專案'][1][6]).tasks[0].owner,'45');
  assert.ok(s['作業收取紀錄'].some(r=>r[3]==='45'));
  assert.ok(!s['作業收取紀錄'].some(r=>r[3]==='01'));
});

test('trial city transfer requires empty progress and preserves construction costs',()=>{
  const source=setup(),target=setup();
  source.s['建設票箱'][1][8]='10';
  const {rows,city}=source.run('export');
  assert.throws(()=>target.save(rows,{city}),/已有/);
  for(const key of ['建設票箱','班務日結'])target.s[key].length=1;
  target.s['校園建設'].slice(1).forEach(r=>r[2]='');
  target.s.Students.length=2;
  target.s['校園角色'].length=1;
  const result=target.save(rows,{city});
  assert.equal(result.codes.length,30);
  const restored=target.run('export');
  assert.deepEqual(restored.rows,rows);
  assert.deepEqual(restored.city,city);
  assert.equal(target.call('getClassPlanner').sky.avatars.length,30);
});
