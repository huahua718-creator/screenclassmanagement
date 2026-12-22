import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const g=vm.createContext({});
for(const f of ['Code.gs','campus.js'])vm.runInContext(fs.readFileSync(f,'utf8').replace("document.addEventListener('pointerdown',","(()=>{})('pointerdown',"),g);
const date='2026-12-22',row=(s,status)=>[date,'16',s,status];
test('V3.5 convert assignments and return slips, skip materials and exams',()=>{
 const guess=(kind,title)=>g.campusCandidate_(['','',kind,title,date],[['數學','','','','數習,數學','學藝']]);
 assert.equal(guess('作業','數習 p.10').owner,'學藝');
 assert.equal(guess('提醒事項','家長回條').title,'家長回條');
 assert.equal(guess('考試','數學'),null);
 assert.equal(guess('提醒事項','帶彩色筆'),null);
 assert.equal(guess('作業','=A1'),null);
});
test('V3.5 restrict by subject, duty, assigned substitute and reviewer',()=>{
 const staff=['學藝','T','','TRUE','','','','','','','數學','B','','16'];
 const sub=['代理','B','','TRUE','','','','','','','數學','','','17'];
 const roster=[staff,sub];
 assert.equal(g.scopeWork_(staff,'國語','',roster,[]),false);
 assert.equal(g.scopeWork_(staff,'數學','學藝',roster,[]),true);
 assert.equal(g.scopeWork_(sub,'數學','學藝',roster,[]),false);
 assert.equal(g.scopeWork_(sub,'數學','學藝',roster,['16']),true);
 const task={owner:'T',duty:'學藝',review:'教師'};
 assert.throws(()=>g.permitTask_(task,'完成','學生'));
 assert.throws(()=>g.permitTask_(task,'確認','幹部',staff));
 g.permitTask_(task,'完成','幹部',staff);
 g.permitTask_(task,'確認','教師');
});
test('V3.6 attendance changes only on teacher approval and can be corrected',()=>{
 const rows=[row('請假','待確認')];
 assert.equal(g.presence_(rows,date).absent.length,0);
 rows.push(row('請假','已確認'));
 assert.equal(g.presence_(rows,date).absent[0],'16');
 rows.push(row('到校','已確認'));
 assert.equal(g.presence_(rows,date).absent.length,0);
});
test('V3.6 leave and future work excluded, pending makeup remains open, resolved items count once',()=>{
 const c={seats:['16'],attendance:[],list:[[date,'數習'],['2026-12-24','國語']],history:[['',date,'數習','16','','未交'],['','2026-12-24','國語','16','','未交']]};
 const alerts=()=>g.campusAlerts_(g.workStats_(c),'2026-12-23','2026-12-21',1,3);
 assert.equal(alerts().length,1);assert.equal(alerts()[0].flag,true);
 c.attendance.push(row('請假','已確認'));assert.equal(alerts().length,0);assert.equal(g.workStats_(c)[0].total,0);
 c.attendance=[];c.history.push(['',date,'數習','16','','補交待確認']);assert.equal(alerts().length,1);
 c.history.push(['',date,'數習','16','','已補交']);assert.equal(alerts().length,0);
 assert.equal(g.workStats_(c)[0].late,1);
});
test('V3.5 auto display honors quiet time and manual scene selection',()=>{
 const nodes={campusScene:{},campusBar:{dataset:{}}};
 g.document={getElementById:k=>nodes[k]};
 const state={routine:{items:[],slots:[]},campus:{auto:true,reminders:[],progress:[],tomorrow:[],goal:50,points:10,reward:'閱讀'}};
 g.campusTick(state,{name:'午休'},43200);
 assert.match(nodes.campusScene.textContent,/安靜/);
 vm.runInContext("campusSelection='成長'",g);
 g.campusTick(state,{name:'午休'},43200);
 assert.match(nodes.campusScene.textContent,/10 \/ 50/);
});
