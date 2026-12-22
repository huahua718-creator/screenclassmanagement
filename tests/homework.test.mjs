import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const gas=vm.createContext({CacheService:{getScriptCache:()=>({get(){},put(){},remove(){}})}});
vm.runInContext(readFileSync('Code.gs','utf8'),gas);
const pin='officer-abc';
function authenticate(rows,pass=pin,extra={}){
 const roster={getLastRow:()=>rows.length+1,getRange:()=>({getDisplayValues:()=>rows})};
 const sheet={getParent:()=>({getSheetByName:()=>roster}),getRange:()=>({getDisplayValues:()=>[['teacher-abc'],['shared-abc']]})};
 return gas.plannerAuthorize_(sheet,{pass,...extra});
}
const row=['學藝','16',pin,'TRUE','TRUE','FALSE','FALSE','FALSE','TRUE','FALSE'];
test('individual roles enforce capabilities, including legacy board, edits and media',()=>{
 assert.equal(authenticate([], 'shared-abc'),'幹部');
 assert.throws(()=>authenticate([row],'shared-abc'));
 assert.equal(authenticate([row],pin,{action:'changeClassPlanner',kind:'調課'}),'幹部・學藝／16');
 for(const action of ['markSingleStudentCompleted','changeRoutine','recognizeSchedule','unlockStudentPhotos','changeClassPlanner']){
  assert.throws(()=>authenticate([row],pin,{action,role:'教師',kind:'修正課表'}));
  assert.equal(authenticate([row],'teacher-abc',{action,kind:'修正課表'}),'教師');
 }
 assert.throws(()=>authenticate([row,row]));
 assert.throws(()=>authenticate([[...row.slice(0,3),'FALSE']]));
 assert.throws(()=>authenticate([[row[0],row[1],'teacher-abc','TRUE']],'teacher-abc'));
});
test('separate collection and makeup rights prevent silent corrections and duplicate seats',()=>{
 const change=(from,to,rights,teacher=false,n=1)=>gas.workChanges_([{seat:'16',status:from},{seat:'17',status:'已交'}],Array(n).fill({seat:'16',status:to}),rights,teacher);
 assert.equal(change('未登記','未交',['收作業']).length,1);
 assert.throws(()=>change('未登記','未交',['收作業'],false,2));
 assert.throws(()=>change('未交','已交',['收作業','補交']));
 assert.throws(()=>change('未交','已補交',['收作業']));
 assert.throws(()=>change('未登記','已補交',['補交']));
 assert.equal(change('未交','補交待確認',['補交']).length,1);
 assert.equal(change('補交待確認','已補交',['補交']).length,1);
 assert.equal(change('已補交','未登記',['收作業'],true).length,1);
 assert.throws(()=>gas.workDate_('2026-02-30'));
 assert.throws(()=>gas.workTitle_(' =123'));
});
test('board retries never duplicate, close only the matching record',()=>{
 const rows=[[],['1','2026-12-22','16','數學','未繳','','手寫']];
 const sheet={getLastRow:()=>rows.length,getRange:(r,c,n,w)=>({
   getDisplayValues:()=>rows.slice(r-1,r-1+n).map(row=>row.map(String)),
   setNumberFormat(){return this},
   setValues(values){values.forEach((v,i)=>(rows[r-1+i]??=[]).splice(c-1,w,...v))}
 })};
 const sync=status=>gas.syncWorkBoard_(sheet,{date:'2026-12-22',title:'數學'},new Map([['16',status]]),'2026-12-22 08:00:00');
 sync('未交');sync('未交');sync('補交待確認');
 assert.equal(rows.length,3);assert.equal(rows[2][4],'未繳');
 sync('已補交');sync('已補交');
 assert.equal(rows[1][4],'未繳');assert.equal(rows[2][4],'已補交');
});
