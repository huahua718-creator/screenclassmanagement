(()=>{
  const el=id=>document.getElementById(id);
  const say=(id,value)=>el(id).textContent=value;
  const status=s=>say('message',s);
  let token='',busy=false,count=null,timeout;
  const time=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
  const node=(root,tag,text)=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n};
  async function request(action,params={}){
    const r=await fetch('/api/platform',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({action,...params}),cache:'no-store',signal:AbortSignal.timeout(18000)});
    if(r.status===401){exit();throw Error('請使用平台管理者的 Google 帳號重新登入。')}
    const data=await r.json();
    if(!r.ok)throw Error(data.error||'內容格式錯誤，請確認後再試。');
    return data;
  }
  function exit(){
    clearTimeout(timeout);token='';el('desk').hidden=el('exit').hidden=true;el('signin').hidden=false;
    el('codes').value=el('draft').value='';count=null;
    el('countSave').disabled=true;say('counter','');say('preview','');
    window.google?.accounts.id.disableAutoSelect();status('已登出。');
  }
  async function refresh(){
    const d=await request('read');
    if(!token)return;
    el('desk').hidden=el('exit').hidden=false;el('signin').hidden=true;
    say('time','台灣時間 '+time(d.now)+' 更新');
    say('total',d.directory?.count??'—');
    say('asof',d.directory?'名錄快照 '+time(d.directory.time):'尚未同步名錄');
    say('active',d.days[0].count);say('usage',d.used+' / '+d.daily);
    say('rate','本分鐘 '+d.minute+' / 20');
    const pct=d.daily?Math.round(d.used/d.daily*100):100;
    el('quota').value=Math.min(100,pct);
    el('quotaState').className=pct>=70?'warn':'';
    say('quotaState',!d.daily?'管理者已暫停備援':(pct>=100?'今日已達上限':pct>=90?'即將用完':pct>=70?'用量達七成以上':'剩餘 '+(d.daily-d.used)+' 次')+' · 已使用 '+d.used+' 次');
    el('limit').value=d.daily;
    el('bars').replaceChildren();
    const max=Math.max(1,...d.days.map(x=>x.count));
    for(const x of d.days.slice().reverse()){
      const bar=node(el('bars'),'div',x.count);
      node(bar,'i','').style.height=96*x.count/max+'px';
      node(bar,'span',x.day.slice(5).replace('-','/'));
    }
    say('release','最新 Code.gs 版本 '+d.release);
    el('versions').replaceChildren();
    for(const [key,label] of [['latest','已是最新版本'],['older','其他版本'],['unknown','未取得版本']]){
      const row=node(el('versions'),'div',label);row.className='stats';node(row,'strong',d.buckets[key]+' 班');
    }
    say('current',d.notice?'目前公告　'+d.notice:'目前沒有公告');
    el('draft').value=d.notice;el('draft').oninput();
    el('remove').disabled=!d.notice;
    say('trials','…');
    try{
      const t=await request('trials');
      say('trials',(t.partial?'至少 ':'')+t.count);say('trialNote',t.partial?'僅統計部分資料':'七天內尚未到期');
    }catch{say('trials','—');say('trialNote','統計暫時無法取得')}
  }
  async function run(action,body){
    if(busy)return;
    busy=true;el('desk').inert=true;status('正在同步…');
    try{
      if(action!=='read')await request(action,body);
      await refresh();
      if(token)status(action==='read'?'':'設定已儲存。');
    }catch(e){status(e.message);window.scrollTo(0,0)}
    finally{busy=false;el('desk').inert=false}
  }
  el('limitForm').onsubmit=e=>{
    e.preventDefault();const limit=Number(el('limit').value);
    if(confirm(limit?'將全站每日備援上限設為 '+limit+' 次？提高上限可能增加費用。':'確定暫停全站 AI 備援？'))run('daily',{limit});
  };
  el('draft').oninput=()=>{
    const text=el('draft').value.trim();
    say('preview',text?'平台公告　'+text:'');
    el('publish').disabled=!text||/[<>\r\n]/.test(text);
  };
  el('publish').onclick=()=>{const text=el('draft').value.trim();if(confirm('向所有大屏發布這則公告？\n'+text))run('notice',{text})};
  el('remove').onclick=()=>{if(confirm('確定撤下全站公告？'))run('notice',{text:''})};
  el('codes').oninput=()=>{
    const rows=el('codes').value.toUpperCase().split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if(rows[0]==='CODE')rows.shift();
    count=rows.length&&rows.every(x=>/^[A-Z0-9]{6}$/.test(x))?new Set(rows).size:null;
    el('countSave').disabled=count===null;
    say('counter',count===null?'請只貼上六碼欄位。':'去重後 '+count+' 班，僅傳送班級總數。');
  };
  el('countSave').onclick=()=>{if(count&&confirm('以 '+count+' 班更新名錄快照？')){
    run('directory',{count});el('codes').value='';el('countSave').disabled=true;say('counter','');
  }};
  el('refresh').onclick=()=>run('read');
  el('exit').onclick=exit;
  window.addEventListener('pagehide',exit);
  window.addEventListener('load',()=>{
    if(!window.google?.accounts?.id)return status('無法載入 Google 登入，請確認網路後重新整理。');
    google.accounts.id.initialize({client_id:'828696260378-aliu6u4ugegarithj26tmtuf91evm0mp.apps.googleusercontent.com',
      auto_select:false,callback:({credential})=>{
        if(busy)return;
        token=credential;clearTimeout(timeout);timeout=setTimeout(exit,1800000);run('read');
      }});
    google.accounts.id.renderButton(el('googleLogin'),{type:'standard',theme:'outline',size:'large',text:'signin_with',locale:'zh_TW'});
    status('');
  });
})();
