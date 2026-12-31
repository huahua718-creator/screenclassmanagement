import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const gas=readFileSync(new URL('../Code.gs',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const url=(name)=>'https://script.google.com/macros/s/'+name+'/exec';
const correct=url('correct'), other=url('other'), broken=url('broken');
const book={getId:()=> 'book'};
const binding=JSON.stringify(['script','book']);
function fixture(candidate,pasted,cached){
  const probes=[],registrations=[],alerts=[],dialogs=[];
  const button={OK:'OK',CANCEL:'CANCEL'};
  let saved=cached,prompts=0;
  const g=vm.createContext({
    SpreadsheetApp:{getActiveSpreadsheet:()=>book,getUi:()=>({
      Button:button,ButtonSet:{OK_CANCEL:0},alert:text=>alerts.push(text),
      prompt(){prompts++;return {getSelectedButton:()=>pasted===null?button.CANCEL:button.OK,getResponseText:()=>pasted}},
      showModalDialog:(doc)=>dialogs.push(doc.source)
    })},
    ScriptApp:{getService:()=>({getUrl:()=>candidate}),getScriptId:()=> 'script'},
    PropertiesService:{getScriptProperties:()=>({getProperty:()=>saved,setProperty:(_,value)=>saved=value})},
    UrlFetchApp:{fetch(address,params){
      const body=JSON.parse(params.payload);
      if(body.action==='classVersion'){
        probes.push(address);
        return {getResponseCode:()=>address===broken?404:200,
          getContentText:()=>JSON.stringify({ready:true,boardProtocol:1,binding:address===correct?binding:'other'})};
      }
      registrations.push(body.gasUrl);
      return {getContentText:()=>JSON.stringify({success:true,code:'ABC123',gasUrl:body.gasUrl})};
    }},
    HtmlService:{createHtmlOutput:source=>({source,setHeight(){return this}})}
  });
  vm.runInContext(gas,g);
  g.initializeClass=()=>{};
  g.routineDigest_=JSON.stringify;
  return {run:g.showClassLinks,probes,registrations,alerts,dialogs,prompts:()=>prompts,saved:()=>saved};
}

test('sheet menu verifies the URL before registering and automatically reuses the verified deployment',()=>{
  const f=fixture(broken,' '+correct+' ');
  f.run();
  assert.deepEqual(f.probes,[broken,correct]);
  assert.deepEqual(f.registrations,[correct]);
  assert.equal(f.saved(),correct);
  assert.match(f.dialogs[0],/screen\.huabamagic\.com\/\?role=screen&amp;code=ABC123/);
  f.run();
  assert.deepEqual(f.registrations,[correct,correct]);
  assert.equal(f.prompts(),1);
});
test('sheet menu automatically registers a working deployment and refuses both other classes and cancellations',()=>{
  const automatic=fixture(correct,null);
  automatic.run();
  assert.deepEqual(automatic.registrations,[correct]);
  assert.equal(automatic.prompts(),0);
  for(const pasted of [other,correct.replace('/exec','/dev'),null]){
    const f=fixture(broken,pasted);
    f.run();
    assert.deepEqual(f.registrations,[]);
    assert.equal(f.alerts.length,pasted===null?0:1);
  }
});

test('website refuses to register unavailable endpoints or test URLs',async()=>{
  const seen=[];
  const g=vm.createContext({
    CENTRAL_DIRECTORY_GAS_URL:'directory',isCentralDirectoryConfigured:()=>true,AbortSignal,
    fetch:async (to,init)=>{
      seen.push(to);
      const body=JSON.parse(init.body);
      if(body.action==='classVersion')return {ok:to!==broken,json:async()=>({ready:true,boardProtocol:1})};
      return {ok:true,json:async()=>({success:true,code:'ABC123',gasUrl:body.gasUrl})};
    }
  });
  vm.runInContext(html.split('    async function registerClassGasUrl(')[1].split('\n    // ===')[0]
    .replace(/^/,'async function registerClassGasUrl('),g);
  await assert.rejects(g.registerClassGasUrl(broken),/無法驗證/);
  await assert.rejects(g.registerClassGasUrl(correct.replace('/exec','/dev')),/正式/);
  assert.deepEqual(seen,[broken]);
  assert.equal((await g.registerClassGasUrl(correct)).code,'ABC123');
  assert.deepEqual(seen,[broken,correct,'directory']);
});
