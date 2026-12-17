import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,update} from '../update-core.mjs';
const source=readFileSync('Code.gs','utf8'),release=JSON.parse(readFileSync('release.json','utf8'));
const id='i'.repeat(32),deployment='d'.repeat(32),url='https://script.google.com/macros/s/'+deployment+'/exec';
async function setup(){
  const cache=new Map(),versions=new Map(),old='// previous';
  let head=[{name:'程式碼',source:old,type:'SERVER_JS'},{name:'appsscript',source:'{}',type:'JSON'},{name:'Class',source:'<b>hi</b>',type:'HTML'}];
  const copy=()=>structuredClone(head);
  versions.set(1,copy());
  let live=1;
  const api=async(path,method='GET',body)=>{
    if(!path) return {scriptId:id,parentId:'sheet'};
    if(path==='/content'){
      if(method==='PUT') head=structuredClone(body.files);
      return {files:copy()};
    }
    if(path.startsWith('/content?')) return {files:structuredClone(versions.get(Number(path.split('=')[1])))};
    if(path==='/versions'){
      const versionNumber=versions.size+1;
      versions.set(versionNumber,copy());
      return {versionNumber};
    }
    assert.equal(path,'/deployments/'+deployment);
    if(method==='PUT') live=body.deploymentConfig.versionNumber;
    return {deploymentId:deployment,deploymentConfig:{versionNumber:live},entryPoints:[{webApp:{url,entryPointConfig:{executeAs:'USER_DEPLOYING',access:'ANYONE_ANONYMOUS'}}}]};
  };
  const store={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
  const args={code:'ABC123',id,release:{...release,previous:[await digest(old)]},source,api,lookup:async()=>url,store,wait:async()=>{},
    probe:async()=>({ready:true,version:release.version}),restoreProbe:async()=>({})};
  return {args,cache,versions,copy,live:()=>live};
}
test('release hash and update preserve all other files, original deployment and idempotence',async()=>{
  const t=await setup();
  assert.equal(await digest(source),release.sha256);
  const r=await update(t.args);
  assert.equal(r.version,t.live());
  assert.deepEqual(t.versions.get(r.backup),t.versions.get(1));
  const code=t.copy().find(f=>f.type==='SERVER_JS');
  assert.equal(await digest(code.source),release.sha256);
  assert.deepEqual(t.copy().filter(f=>f.type!=='SERVER_JS'),t.versions.get(1).slice(1).sort((a,b)=>a.name.localeCompare(b.name)));
  assert.equal((await update(t.args)).current,true);
  assert.equal(t.versions.size,3);
});
test('health failure rolls back even when deployment reads lag behind writes',async()=>{
  const t=await setup(),api=t.args.api;
  let n=0;
  t.args.probe=async()=>({ready:false});
  t.args.restoreProbe=async()=>++n<3?{version:release.version}:{};
  t.args.api=async(...a)=>{
    const result=await api(...a);
    if(a[0].includes('deployments') && !a[1] && t.live()===3 && n++===0) result.deploymentConfig.versionNumber=1;
    return result;
  };
  await assert.rejects(update(t.args),/已還原至原部署/);
  assert.equal(t.live(),1);
  assert.equal(t.cache.size,0);
  assert.deepEqual(t.copy(),t.versions.get(2).sort((a,b)=>a.name.localeCompare(b.name)));
});
test('interruption keeps recovery pending until original website is confirmed',async()=>{
  const t=await setup();
  await assert.rejects(update({...t.args,probe:async()=>({}),restoreProbe:async()=>({version:'bad'})}),/還原尚未確認/);
  assert.equal(t.cache.size,1);
  assert.equal((await update(t.args)).recovered,true);
  assert.equal(t.cache.size,0);
});
test('rejects unrecognized source, wrong class, corrupt release and uncommitted edits',async()=>{
  const t=await setup();
  await assert.rejects(update({...t.args,release}),/自訂修改/);
  await assert.rejects(update({...t.args,lookup:async()=>url.replace(deployment,'z'.repeat(32))}));
  await assert.rejects(update({...t.args,source:source+'bad'}),/校驗/);
  t.versions.get(1)[0].source='edited';
  await assert.rejects(update(t.args),/未部署/);
  assert.equal(t.versions.size,1);
});
