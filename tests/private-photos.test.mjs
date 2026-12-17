import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

function setup(){
  const cache=new Map(), props={}, files=[];
  const gas=vm.createContext({
    CacheService:{getScriptCache:()=>({get:k=>cache.get(k),remove:k=>cache.delete(k),put:(k,v,ttl)=>{assert.equal(ttl,1800);cache.set(k,v)}})},
    PropertiesService:{getScriptProperties:()=>({getProperties:()=>props})},
    Utilities:{getUuid:()=>'a'.repeat(36),computeDigest:(_,x)=>x,DigestAlgorithm:{},base64EncodeWebSafe:x=>'revision-'+x,base64Encode:()=>'/9j/'},
    DriveApp:{getFileById(id){files.push(id);return {isTrashed:()=>false,getSize:()=>32,getMimeType:()=>'image/jpeg',getBlob:()=>({getBytes:()=>[]})}}}
  });
  vm.runInContext(readFileSync('Code.gs','utf8'),gas);
  return {gas,props,files,cache};
}

test('teacher-only unlock, session scope, incremental refresh and revocation',()=>{
  const {gas,props,files}=setup();
  const sheet={getRange:()=>({getDisplayValues:()=>[['teacher1'],['officer1']]})};
  gas.classPlanner_=input=>gas.plannerAuthorize_(sheet,input);
  gas.migratePhotos_=()=>0;
  const action='unlockStudentPhotos';
  assert.throws(()=>gas.photoSession_({action,pass:'officer1'}),/僅限教師/);
  assert.equal(gas.photoSession_({action:'getStudentPhotos',token:'b'.repeat(72)}).locked,true);
  const {token}=gas.photoSession_({action,pass:'teacher1'});
  props['privatePhoto.16']='registered';
  const req={action:'getStudentPhotos',token,fileId:'untrusted'};
  const result=gas.photoSession_(req);
  assert.match(result.photos[16],/^data:image\/jpeg/);
  assert.equal(Object.keys(gas.photoSession_({...req,known:result.versions}).photos).length,0);
  gas.photoSession_({action:'lockStudentPhotos',token});
  assert.equal(gas.photoSession_(req).locked,true);
  assert.deepEqual(files,['registered']);
});

test('legacy photos and credentials do not survive layout serialization',()=>{
  const {gas}=setup();
  const student={id:16,photoUrl:'private',fileId:'abc',token:'secret',preview:'data:image/jpeg;base64,/9j/'};
  const clean=JSON.parse(gas.layoutJson_({grid:[[{student}]],allStudents:[student]}));
  assert.deepEqual(clean,{grid:[[{student:{id:16}}]],allStudents:[{id:16}]});
});

test('private viewer never publishes or loads arbitrary Drive links',()=>{
  for(const f of ['Code.gs','Code_Demo.gs']) {
    const source=readFileSync(f,'utf8');
    new vm.Script(source);
    assert.doesNotMatch(source,/DriveApp\.Access\.ANYONE/);
  }
  for(const f of ['index.html','Seating.html']) {
    for(const [,code] of readFileSync(f,'utf8').matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(code);
  }
});
