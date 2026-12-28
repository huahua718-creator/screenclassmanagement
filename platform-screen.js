// After a successful timetable sync, report once per device/class every five minutes.
async function reportPlatformActivity(){
  const code=localStorage.getItem('CLASS_CODE')||'';
  if(!/^[A-Z0-9]{6}$/.test(code)||userRole!=='screen')return;
  const stamp=String(Math.floor(Date.now()/300000));
  const key='activity:'+code;
  if(localStorage.getItem(key)===stamp)return;
  const cache='platformVersion:'+code;
  let last;try{last=JSON.parse(localStorage.getItem(cache))}catch{}
  let version=last?.version;
  if(!version||Date.now()-last.at>3600000){
    version=await callGAS('classVersion').then(v=>v?.version).catch(()=>null);
    if(version)localStorage.setItem(cache,JSON.stringify({version,at:Date.now()}));
  }
  const r=await fetch('/api/platform',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:'activity',code,version:typeof version==='string'?version:'unknown'}),referrerPolicy:'no-referrer'});
  if(r.ok)localStorage.setItem(key,stamp);
}
if(userRole==='screen'){
  const banner=document.createElement('aside');
  banner.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:14px;max-width:90vw;width:max-content;z-index:5000;padding:12px 18px;background:#103951;color:white;box-shadow:0 4px 20px #0003;border-radius:16px;overflow-wrap:anywhere;font:600 17px/1.5 system-ui';
  async function notice(){
    if(document.hidden)return;
    try{
      const r=await fetch('/api/platform',{referrerPolicy:'no-referrer'});
      if(!r.ok)return;
      const text=(await r.json()).notice;
      if(!text||sessionStorage.getItem('dismissNotice')===text){banner.remove();return}
      const close=document.createElement('button');
      close.textContent='知道了';close.style.cssText='margin-left:12px;padding:6px 12px;color:#153445;background:#e2faff;border-radius:9px';
      close.onclick=()=>{banner.remove();sessionStorage.setItem('dismissNotice',text)};
      banner.replaceChildren('平台公告　'+text,close);
      document.body.append(banner);
    }catch{}
  }
  notice();setInterval(notice,600000);
}
