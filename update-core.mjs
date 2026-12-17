// Shared by the teacher page and the integration tests. OAuth stays in the caller.
const directory='https://script.google.com/macros/s/AKfycbx797RPiy0twAYZ4msbWMb0THXASuNFf8rgt9pfDKwS47yDKG8QRcBcaSu_VW0T-oo/exec';
const template='1HJXwmHmgxBNAXl8P7lDDu2wvO80jyYHSp_On7ddHyaU';
const normalize=s=>s.replaceAll('\r','').trim();
export async function digest(s){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(normalize(s)));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
function check(ok,message){ if(!ok) throw Error(message); }
export async function resolveClass(code) {
  check(/^[A-Z0-9]{6}$/.test(code),'請先用六碼綁定班級');
  const r=await fetch(directory+'?action=lookup&code='+code,{cache:'no-store',signal:AbortSignal.timeout(20000)});
  const data=await r.json();
  check(data.success && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(data.gasUrl),'六碼查詢失敗，請確認綁定');
  return data.gasUrl;
}
export async function status(url) {
  const r=await fetch(url,{method:'POST',body:JSON.stringify({action:'classVersion'}),signal:AbortSignal.timeout(20000)});
  return r.json();
}
export function googleApi(id,access){
  check(/^[\w-]{20,150}$/.test(id),'請輸入指令碼 ID');
  return async (path,method='GET',body)=>{
    const r=await fetch('https://script.googleapis.com/v1/projects/'+id+path,{
      method,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(35000),
      headers:{Authorization:'Bearer '+access,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    });
    check(r.ok,[401,403,404].includes(r.status)?'Google 無法存取原部署，請確認帳號、指令碼 ID 與 Apps Script API 授權。':'Google API 錯誤 '+r.status);
    return r.json();
  };
}
function files(content){
  return content.files.map(({type,name,source})=>({type,name,source})).sort((a,b)=>a.name.localeCompare(b.name));
}
const fingerprint=fs=>digest(JSON.stringify(fs.map(f=>[f.type,f.name,normalize(f.source)])));
const config=d=>d.deploymentConfig;
function sameEndpoint(d,url){
  return d.entryPoints?.some(e=>e.webApp?.url===url && e.webApp.entryPointConfig?.executeAs==='USER_DEPLOYING' &&
    e.webApp.entryPointConfig?.access==='ANYONE_ANONYMOUS');
}
export async function update({code,id,api,release,source,store,report=()=>{},lookup=resolveClass,probe=status,restoreProbe=status,
  wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
  report('核對六碼、Google 專案及原部署');
  check(/^[\w-]{20,150}$/.test(id),'指令碼 ID 格式錯誤');
  const url=await lookup(code);
  const deployment=url.split('/').at(-2);
  check(/^[\w-]{20,}$/.test(deployment),'部署網址錯誤');
  const path='/deployments/'+deployment;
  const project=await api('');
  check(project.scriptId===id && project.parentId && project.parentId!==template,'請選擇自己的班級試算表指令碼');
  async function live(){
    const d=await api(path);
    check(d.deploymentId===deployment && config(d).versionNumber>0 && sameEndpoint(d,url),'原班部署、執行身分或存取設定不符');
    return config(d);
  }
  async function verifyLive(n){
    for (const delay of [0,3000,7000,12000,18000,25000,30000,30000]) {
      if(delay) await wait(delay);
      if((await live()).versionNumber===n) return true;
    }
    return false;
  }
  const read=async n=>files(await api('/content'+(n?'?versionNumber='+n:'')));
  const snapshot=async description=>(await api('/versions','POST',{description})).versionNumber;
  const deploy=async cfg=>{
    const result=await api(path,'PUT',{deploymentConfig:{manifestFileName:cfg.manifestFileName||'appsscript',
    versionNumber:cfg.versionNumber,description:cfg.description||''}});
    check(result.deploymentId===deployment && config(result).versionNumber===cfg.versionNumber,'部署寫入回覆不符');
  };
  const key='class-update:'+id+':'+deployment;
  const pending=JSON.parse(store.getItem(key)||'null');
  async function rollback(p){
    report('正在還原原部署及編輯器程式');
    const backup=await read(p.backup);
    check(await fingerprint(backup)===p.before,'備份不符，已停止還原');
    const current=await live();
    const head=await fingerprint(await read());
    check([p.before,p.after].includes(head),'編輯器已有其他修改，請人工核對');
    check(await fingerprint(await read(p.old.versionNumber))===p.before,'原部署記錄不符');
    check(current.versionNumber===p.old.versionNumber || current.versionNumber===p.next,'原部署已異動');
    if(p.next && p.sent){
      check(current.versionNumber===p.old.versionNumber || current.versionNumber===p.next,'部署已被其他人變更，請人工核對');
      check(await fingerprint(await read(p.next))===p.after,'新版記錄不符');
      await deploy(p.old);
    }
    if(head!==p.before) await api('/content','PUT',{files:backup});
    check(await verifyLive(p.old.versionNumber) && await fingerprint(await read())===p.before,'還原驗證失敗');
    if(p.sent){
      const former=backup.find(f=>f.type==='SERVER_JS').source.match(/const CLASS_RELEASE_ = '([0-9.]+)'/);
      let restored=false;
      for(const delay of [0,5000,10000,20000,30000,30000]){
        if(delay) await wait(delay);
        try {
          const actual=await restoreProbe(url);
          if(former ? actual.version===former[1] && actual.ready : !actual.version){
            restored=true;
            break;
          }
        }catch{}
      }
      check(restored,'原網址尚未恢復');
    }
    store.removeItem(key);
    report('已還原至部署第 '+p.old.versionNumber+' 版，備份第 '+p.backup+' 版');
  }
  if(pending){
    await rollback(pending);
    return {recovered:true};
  }
  check(await digest(source)===release.sha256 && source.includes("const CLASS_RELEASE_ = '"+release.version+"';"),'正式版檔案校驗失敗');
  const old=await live();
  const [head,active]=await Promise.all([read(),read(old.versionNumber)]);
  const before=await fingerprint(head);
  check(before===await fingerprint(active),'編輯器有未部署變更，已停止以免覆蓋');
  const scripts=head.filter(f=>f.type==='SERVER_JS');
  check(scripts.length===1,'班級含自訂指令碼，請先人工核對');
  const previous=await digest(scripts[0].source);
  if(previous===release.sha256) return {current:true};
  check(release.previous.includes(previous),'此版本有自訂修改或不在支援清單中，未覆蓋程式');
  scripts[0].source=normalize(source)+'\n';
  const after=await fingerprint(head);
  report('建立完整專案備份');
  const backup=await snapshot('班級更新前備份，原部署 v'+old.versionNumber);
  check(backup>0 && await fingerprint(await read(backup))===before,'備份不符，停止更新');
  const p={before,after,backup,old:{versionNumber:old.versionNumber,manifestFileName:old.manifestFileName,description:old.description}};
  check((await live()).versionNumber===old.versionNumber && await fingerprint(await read())===before,'專案已異動，停止更新');
  store.setItem(key,JSON.stringify(p));
  try {
    report('已備份至第 '+backup+' 版，更新 Code.gs');
    await api('/content','PUT',{files:head});
    check(await fingerprint(await read())===after,'程式回讀不符');
    p.next=await snapshot('大屏 '+release.version);
    store.setItem(key,JSON.stringify(p));
    check(p.next>backup && await fingerprint(await read(p.next))===after,'新版快照不符');
    check((await live()).versionNumber===old.versionNumber && await lookup(code)===url,'原部署或班級綁定已變更');
    report('更新原部署，六碼不變');
    p.sent=true;
    store.setItem(key,JSON.stringify(p));
    await deploy({...old,versionNumber:p.next,description:'大屏 '+release.version});
    check(await verifyLive(p.next),'部署驗證失敗');
    report('從正式網址檢查版本及試算表連線');
    let healthy=false;
    for(const ms of [0,5000,10000,20000,30000,30000]){
      if(ms) await wait(ms);
      try{
        const r=await probe(url);
        if(r.ready===true && r.version===release.version){healthy=true;break;}
      }catch{}
    }
    check(healthy,'新版未能連上班級，請檢查 Apps Script 授權');
    check(await lookup(code)===url,'六碼回查不符');
    store.removeItem(key);
    return {backup,version:p.next,previous:old.versionNumber};
  }catch(error){
    try {await rollback(p);}
    catch(e){throw Error('還原尚未確認，請在同一瀏覽器重新授權並還原。備份第 '+backup+' 版，原部署第 '+old.versionNumber+' 版。'+e.message);}
    throw Error(error.message+'。已還原至原部署第 '+old.versionNumber+' 版及原程式。');
  }
}
