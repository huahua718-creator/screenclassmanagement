import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../sample-class.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const gate = html.slice(html.indexOf('function publicDisplay()'),html.indexOf('function updateSystemModeUI()'));

test('public display excludes named trials, bound classes and mobile roles',()=>{
  const ctx=vm.createContext({userRole:'screen',isDemoMode:()=>true,getDemoTenantId:()=>'demo'});
  vm.runInContext(gate,ctx);
  assert.equal(ctx.publicDisplay(),true);
  for(const role of ['parent','teacher']){
    ctx.userRole=role;
    assert.equal(ctx.publicDisplay(),false);
  }
  ctx.userRole='screen';
  ctx.getDemoTenantId=()=>'trial';
  assert.equal(ctx.publicDisplay(),false);
  ctx.getDemoTenantId=()=>'demo';
  ctx.isDemoMode=()=>false;
  assert.equal(ctx.publicDisplay(),false);
});

test('all sample seats have a look, and only sample seats appear on missing board',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(source,ctx);
  assert.equal(vm.runInContext('new Set(sampleNames).size',ctx),30);
  assert.equal(vm.runInContext('new Set(sampleLooks.map(String)).size',ctx),30);
  const missing=Object.values(ctx.demoBoards('getUnsettledMissingItems')).flat();
  assert.equal(new Set(missing).size,5);
  assert.ok(missing.every(id=>Number(id)>=1 && Number(id)<=30));
  assert.equal(ctx.demoBoards('getTodayTasks').length,4);
});

test('both weeks stay populated on weekends and across the new year',()=>{
  for(let day=0;day<7;day++){
    class Today extends Date { constructor(){super(2026,11,27+day)} }
    const ctx=vm.createContext({Date:Today,formatDate:d=>d.getDay()});
    vm.runInContext(source,ctx);
    const current=ctx.demoBoards('getThisWeekReminders');
    assert.equal(current.length,2);
    assert.ok(current.every(item=>item.date>=day && item.date<=6));
    assert.deepEqual(Array.from(ctx.demoBoards('getNextWeekReminders'),item=>item.date),[1,3,5]);
  }
});
