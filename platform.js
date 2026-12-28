(()=>{
  const el=id=>document.getElementById(id);
  const say=(id,value)=>el(id).textContent=value;
  const status=s=>say('message',s);
  let token='',busy=false,timeout,checking=false;
  const time=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false});
  const node=(root,tag,text)=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n};
  async function request(action,params={}){
    const r=await fetch('/api/platform',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({action,...params}),cache:'no-store',signal:AbortSignal.timeout(24000)});
    if(r.status===401){exit();throw Error('請使用平台管理者的 Google 帳號重新登入。')}
    const data=await r.json();
    if(!r.ok)throw Error(data.error||'內容格式錯誤，請確認後再試。');
    return data;
  }
  function exit(){
    clearTimeout(timeout);token='';el('desk').hidden=el('exit').hidden=true;el('signin').hidden=false;
    records=[];el('classRows').replaceChildren();el('query').value=el('kind').value='';say('classStatus','');
    el('draft').value='';
    say('preview','');
    window.google?.accounts.id.disableAutoSelect();status('已登出。');
  }
  let records=[],revision=0;
  const date=t=>t?time(t).split(' ')[0]:'—';
  function list(){
    const query=el('query').value.trim().toUpperCase(),kind=el('kind').value;
    const visible=records.filter(r=>r.code.includes(query)&&(!kind||kind===(r.test?'test':'formal')));
    const root=el('classRows');root.replaceChildren();
    say('matches','顯示 '+visible.length+' 班');
    for(const r of visible){
      const row=node(root,'tr','');
      row.classList.toggle('test',r.test);
      const cell=(name,text='')=>{const td=node(row,'td',text);td.dataset.label=name;return td};
      const first=cell('');node(first,'strong',r.code);node(first,'span',r.test?'測試班':'正式班').className='tag';
      cell('註冊日期',date(r.registered));
      const usage=cell('最後使用',r.lastUsed?time(r.lastUsed):'尚無紀錄');
      if(r.lookup)node(usage,'small','名錄查詢 '+time(r.lookup));
      const version=cell('版本',r.version||'尚未回報');
      const check=node(version,'button','查版本');check.className='check';
      check.onclick=()=>change('checkVersion',r);
      const act=node(cell('統計分類'),'button',r.test?'恢復正式班':'標記測試班');
      if(!r.test)act.className='quiet';
      act.onclick=()=>{
        if(confirm('確定將 '+r.code+(r.test?' 恢復為正式班？':' 標記為測試班並排除統計？')+'\n不會變更班級資料或六碼綁定。'))change('markTest',r);
      };
    }
  }
  el('query').oninput=el('kind').onchange=list;
  async function change(action,row){
    if(busy||!token)return;
    const initial=token;busy=true;revision++;el('management').inert=true;
    say('classStatus',action==='checkVersion'?'查詢版本中…':'正在更新分類…');
    try{
      const result=await request(action,{code:row.code,test:!row.test});
      if(!token||token!==initial)return;
      if(action==='checkVersion'){
        row.version=result.version;list();say('classStatus',row.code+' 版本為 '+result.version);
      }else{
        renderStats(result);
        say('classStatus',row.code+(row.test?' 已恢復正式班統計':' 已排除於正式班統計'));
      }
    }catch(e){say('classStatus',e.message)}
    finally{busy=false;el('management').inert=false}
  }
  function renderStats(d){
    const data=d.directory;
    renderDirectory(data);
    records=(data?.classes||[]).sort((a,b)=>b.registered-a.registered||a.code.localeCompare(b.code));
    say('split',data?.classes?'正式 '+data.count+' 班 · 測試 '+(records.length-data.count)+' 班':'');
    say('classStatus',data?.classes?'':'名錄暫時無法取得，請稍後重新整理。');
    list();
    say('active',d.days[0]?.count??'—');
    if(!d.days.length){el('bars').replaceChildren();el('versions').replaceChildren();return}
    el('bars').replaceChildren();
    const max=Math.max(1,...d.days.map(x=>x.count));
    for(const x of d.days.slice().reverse()){
      const bar=node(el('bars'),'div',x.count);
      node(bar,'i','').style.height=96*x.count/max+'px';
      node(bar,'span',x.day.slice(5).replace('-','/'));
    }

    el('versions').replaceChildren();
    for(const [key,label] of [['latest','已是最新版本'],['older','其他版本'],['unknown','未取得版本']]){
      const row=node(el('versions'),'div',label);row.className='stats';node(row,'strong',d.buckets[key]+' 班');
    }
  }
  async function refresh(){
    const d=await request('read');
    if(!token)return;
    el('desk').hidden=el('exit').hidden=false;el('signin').hidden=true;
    say('time','台灣時間 '+time(d.now)+' 更新');
    say('release','最新 Code.gs 版本 '+d.release);renderStats(d);
    say('usage',d.used+' / '+d.daily);
    say('rate','本分鐘 '+d.minute+' / 20');
    const pct=d.daily?Math.round(d.used/d.daily*100):100;
    el('quota').value=Math.min(100,pct);
    el('quotaState').className=pct>=70?'warn':'';
    say('quotaState',!d.daily?'管理者已暫停備援':(pct>=100?'今日已達上限':pct>=90?'即將用完':pct>=70?'用量達七成以上':'剩餘 '+(d.daily-d.used)+' 次')+' · 已使用 '+d.used+' 次');
    el('limit').value=d.daily;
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
  function renderDirectory(data){
    say('total',data?.count??'—');
    say('asof',data?(data.stale?'暫時無法同步，上次成功 ':'自動同步 ')+time(data.time):'暫時無法取得名錄，請稍後重試');
    el('asof').classList.toggle('warn',!data||!!data.stale);
  }
  async function sync(){
    if(document.hidden||!token||busy||checking)return;
    checking=true;
    const initial=token,seq=revision;
    try{
      const r=await request('syncDirectory');
      if(token===initial&&!busy&&seq===revision)renderStats(r);
    }catch{if(token===initial&&!busy&&seq===revision)say('asof','同步失敗，目前為上次資料')}
    finally{checking=false}
  }
  setInterval(sync,300000);
  document.addEventListener('visibilitychange',sync);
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
