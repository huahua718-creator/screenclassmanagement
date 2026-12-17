import {resolveClass,status,update,googleApi} from './update-core.mjs';

const clientId='828696260378-aliu6u4ugegarithj26tmtuf91evm0mp.apps.googleusercontent.com';
const scopes=['script.projects','script.deployments'].map(x=>'https://www.googleapis.com/auth/'+x);
const el=name=>document.getElementById(name);
const [code,scriptId]=location.hash.slice(1).split('/');
const button=el('run'),field=el('project');
let url,release,busy=false;
const audit=location.search==='?verify';
function report(text,error=false){
  el('status').textContent=text;
  el('status').classList.toggle('error',error);
}
const get=async path=>{
  const r=await fetch(path,{cache:'no-store'});
  if(!r.ok) throw Error('無法取得正式版本，請稍後重試');
  return r;
};
function authorize(){
  return new Promise((resolve,reject)=>{
    if(!window.google?.accounts?.oauth2) return reject(Error('無法載入 Google 授權，請使用 Safari 或 Chrome 重新開啟。'));
    const auth=google.accounts.oauth2.initTokenClient({
      client_id:clientId,scope:scopes.join(' '),include_granted_scopes:false,
      callback:r=>{
        if(!r.error && r.access_token && google.accounts.oauth2.hasGrantedAllScopes(r,...scopes)) resolve(r.access_token);
        else reject(Error('需要同意指令碼專案和部署權限，未執行更新。'));
      },
      error_callback:()=>reject(Error('Google 授權未完成，請允許彈出視窗後再試。'))
    });
    if(audit) auth.requestAccessToken({prompt:'consent select_account'});
    else auth.requestAccessToken();
  });
}
function pending(){
  return !!url && !!localStorage.getItem('class-update:'+field.value.trim()+':'+url.split('/').at(-2));
}
function refresh(){
  if(audit){
    button.textContent='重新授權並核對版本（唯讀）';
    button.disabled=busy || !release || !url;
    return;
  }
  const recover=pending();
  button.textContent=recover?'授權並還原未完成的更新':'授權並一鍵更新';
  button.disabled=busy || !release || !url;
}
async function init(){
  if(!code) return;
  el('about').hidden=true;
  el('updatePanel').hidden=false;
  if(!/^[A-Z0-9]{6}$/.test(code)) throw Error('請從綁定後的教師端開啟更新頁面。');
  el('publicClient').textContent=clientId;
  el('code').textContent=code;
  el('back').href='/?role=teacher&code='+code;
  release=await (await get('/release.json')).json();
  el('latest').textContent=release.version;
  url=await resolveClass(code);
  field.value=scriptId || localStorage.getItem('project:'+url) || '';
  const v=await status(url).catch(()=>null);
  el('current').textContent=v?.version || '舊版或待確認';
  if(audit) report('僅核對原專案及部署版本，不會寫入或重新部署。');
  else if(pending()) report('發現未完成的更新，請先還原。',true);
  else if(v?.ready && v.version===release.version){
    report('目前已是最新版本。');
    button.hidden=true;
  }else report('更新期間請保持畫面開啟，Google 同步部署可能需數分鐘。');
  refresh();
}
field.oninput=refresh;
window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue='';}});
button.onclick=async()=>{
  const id=field.value.trim();
  if(busy) return;
  if(!/^[\w-]{20,150}$/.test(id)){field.focus();return report('請貼上正確的指令碼 ID，請勿貼部署網址。',true);}
  busy=true;
  field.disabled=button.disabled=true;
  try{
    report('請選擇原本部署此班級的 Google 帳號');
    const api=googleApi(id,await authorize());
    if(audit){
      report('正在核對原班級、專案與部署版本');
      if(await resolveClass(code)!==url) throw Error('班級綁定已變更。');
      const deployment=url.split('/').at(-2);
      const project=await api('');
      const d=await api('/deployments/'+deployment);
      const n=d.deploymentConfig?.versionNumber;
      if(project.scriptId!==id || d.deploymentId!==deployment || !Number.isInteger(n) || n<1 ||
         !d.entryPoints?.some(e=>e.webApp?.url===url)) throw Error('專案或部署不符。');
      const content=await api('/content?versionNumber='+n);
      const scripts=content.files.filter(f=>f.type==='SERVER_JS');
      const {digest}=await import('./update-core.mjs');
      if(scripts.length!==1 || await digest(scripts[0].source)!==release.sha256) throw Error('部署與最新版不符。');
      report('已核對原部署第 '+n+' 版及正式版程式，未修改任何資料。');
      return;
    }
    const task=async()=>{
      if(await resolveClass(code)!==url) throw Error('班級綁定已變更，請重新檢查。');
      const source=await (await get('/Code.gs')).text();
      localStorage.setItem('project:'+url,id);
      return update({code,id,api,release,source,store:localStorage,report});
    };
    const r=navigator.locks ? await navigator.locks.request('class-update:'+id,{ifAvailable:true},lock=>{
      if(!lock) throw Error('其他分頁正在更新這個班級');
      return task();
    }) : await task();
    if(!r.recovered){
      report(r.current?'目前已是最新版本。':'更新成功，六碼和原部署網址已核對。備份第 '+r.backup+' 版，正式部署第 '+r.version+' 版。');
      el('current').textContent=release.version;
      button.hidden=true;
    }else el('current').textContent=(await status(url).catch(()=>null))?.version || '舊版';
  }catch(e){report(e.message,true);}
  finally{busy=false;field.disabled=false;refresh();}
};
init().catch(e=>report(e.message,true));
