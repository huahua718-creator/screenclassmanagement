// The URL fragment pairs a trial without replacing a six-digit classroom binding.
// Only the creating tab keeps the initial staff credentials. They are not in the QR.
const trialId=/^#trial=([a-f0-9]{40})$/.exec(location.hash)?.[1]||'';
const trialMode=!!trialId&&!['code','classCode','gasUrl','gas'].some(k=>urlParams.has(k));
window.inV4Trial=trialMode;
const trialLink=(role,id=trialId)=>location.origin+'/?role='+role+'#trial='+id;
const trialEl=id=>document.getElementById(id);
let trialInfo,trialSeen='',trialPollBusy=false;
function trialLeave(){location.assign('/')}
async function trialFetch(action,payload={}){
  const response=await fetch('/api/trial',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...payload,action,trialId}),signal:AbortSignal.timeout(18000)});
  const result=await response.json();
  if(!response.ok){
    if(response.status===410&&trialMode){
      trialEl('trialStatus').textContent='試用已結束 · 返回首頁';
      trialEl('trialStatus').onclick=trialLeave;
      sessionStorage.removeItem('trialPass:'+trialId);
    }
    throw Error(result.error||'試用同步失敗');
  }
  return result;
}
async function startTrial(){
  const name=trialEl('demoTenantInput').value.trim();
  if(!name||name.length>24)return alert('請輸入 1 至 24 字的試用班名稱');
  const button=document.querySelector('#tenantSwitchModal .btn-primary');
  if(button.disabled)return;
  button.disabled=true;button.textContent='正在建立試用班…';
  try{
    const {id,passwords,expires}=await trialFetch('create',{name});
    sessionStorage.setItem('trialPass:'+id,JSON.stringify(passwords));
    sessionStorage.setItem('trialWelcome',id);
    localStorage.setItem('lastTrial',JSON.stringify({id,name,expires}));
    const target=trialLink(userRole,id);
    if(location.href.split('#')[0]===target.split('#')[0]){
      history.replaceState(null,'',target);location.reload();
    }else location.assign(target);
  }catch(e){alert(e.message);button.disabled=false;button.textContent='建立 V4 試用班'}
}
function prepareTrial(){
  const modal=trialEl('tenantSwitchModal');
  modal.querySelector('h3').textContent='建立 V4 試用班 · 7 天';
  modal.querySelector('p').textContent='每次建立都是獨立的 30 人範例班。請保存專屬連結和通行碼，7 天後自動到期。只使用模擬資料。';
  modal.querySelector('.btn-primary').textContent='建立 V4 試用班';
  trialEl('demoTenantInput').maxLength=24;
  let last;
  try{last=JSON.parse(localStorage.lastTrial||'null')}catch{}
  if(last?.expires>Date.now()&&/^[a-f0-9]{40}$/.test(last.id)&&last.id!==trialId){
    const resume=document.createElement('a');
    resume.href=trialLink(userRole,last.id);
    resume.onclick=e=>{if(location.href.split('#')[0]===resume.href.split('#')[0]){e.preventDefault();location.hash=resume.hash;location.reload()}};
    resume.textContent='繼續試用 · '+last.name;
    resume.className='resumeTrial';modal.querySelector('p').after(resume);
  }
  if(!trialMode){
    if(userRole==='parent')return;
    if(!publicDisplay()&&isDemoMode()){
      const entry=document.createElement('button');
      entry.textContent='開啟 V4 試用';entry.className='trialEntry';entry.onclick=promptSwitchDemoTenant;
      document.querySelector('body>header').append(entry);
    }
    return;
  }
  document.body.classList.add('v4Trial');
  const bar=document.createElement('div');
  bar.className='trialBar';
  bar.innerHTML='<button id="trialStatus">連線中…</button><button id="trialPair">配對與通行碼</button><button id="trialStaff">幹部／教師</button><button id="trialStudent">學生體驗</button><button id="trialExit">離開</button>';
  document.querySelector('body>header').after(bar);
  trialEl('trialExit').onclick=trialLeave;
  const badge=document.querySelector('#teacherScreen [onclick="openSystemSettingsModal()"] p');
  if(badge)badge.textContent='佈景主題、倒數日與試用資訊';
  trialEl('trialPair').onclick=trialPair;
  trialEl('trialStaff').onclick=()=>campusDesk(false,'管理中心');
  trialEl('trialStudent').onclick=()=>campusDesk(true,'我的校園生活');
  trialEl('trialStatus').onclick=()=>checkTrial(true);
  if(userRole==='teacher'){
    trialEl('teacherBrief').hidden=trialEl('teacherStudents').hidden=trialEl('teacherCampus').hidden=false;
    trialEl('workDesk').dataset.individual='true';
    trialEl('teacherCampus').insertAdjacentHTML('afterend','<button class="mobile-btn-card" onclick="trialNotice()"><h3>新增班級提醒</h3><p>輸入今日任務、作業或考試，同步至大屏</p></button>');
  }
  checkTrial();
  setInterval(()=>checkTrial(),12000);
  document.addEventListener('visibilitychange',()=>checkTrial());
}
async function checkTrial(force=false){
  if(trialPollBusy||document.hidden)return;
  trialPollBusy=true;
  try{
    trialInfo=await trialFetch('status');
    const status=trialEl('trialStatus');
    const version=trialInfo.rev+'-'+trialInfo.day;
    const changed=trialSeen&&version!==trialSeen;
    if((force||changed)&&!document.querySelector('dialog[open],.overlay-panel.active')){
      if(userRole==='screen')trialEl('homeRefresh').click();
      trialSeen=version;
    }
    if(!trialSeen)trialSeen=version;
    status.textContent='試用 '+Math.ceil((trialInfo.expires-Date.now())/86400000)+' 天 · '+(version!==trialSeen?'有更新':'同步 #'+trialInfo.rev)+' ↻';
    if(sessionStorage.trialWelcome===trialId){
      sessionStorage.removeItem('trialWelcome');trialPair();
    }
  }catch{
    if(trialEl('trialStatus').onclick!==trialLeave)trialEl('trialStatus').textContent='連線失敗 · 重試';
  }finally{trialPollBusy=false}
}
function trialDialog(title){
  const dlg=document.createElement('dialog');
  dlg.className='trialDialog';
  dlg.innerHTML='<div><strong></strong><button type="button">關閉 ×</button></div><section></section>';
  dlg.querySelector('strong').textContent=title;
  dlg.querySelector('button').onclick=()=>dlg.close();
  dlg.onclose=()=>{dlg.remove();checkTrial()};
  document.body.append(dlg);dlg.showModal();
  return dlg.querySelector('section');
}
function trialPair(){
  const body=trialDialog('V4 試用班 · 裝置配對');
  const pass=JSON.parse(sessionStorage.getItem('trialPass:'+trialId)||'null');
  body.innerHTML=`<p>用手機掃碼進入同一班。通行碼需另行輸入，請勿公開連結或填寫真實個資。</p>
   <div class="trialLinks"></div><p>初始學生 01–30 號，密碼 1234。異動後請使用新登入卡。</p>
   <p>班長可調課與安排值日，學藝股長可收作業和確認補交。教師可在管理中心修改幹部名冊。</p>
   <div id="trialSecrets"></div><p id="trialEnd"></p>`;
  for(const [role,title] of [['teacher','教師手機端'],['screen','大屏']]){
    const link=trialLink(role),a=document.createElement('a');
    a.href=link;a.target='_blank';a.rel='noopener';
    const code=qrcode(0,'M');code.addData(link);code.make();
    const img=new Image();img.src=code.createDataURL(4,16);img.alt=title+' QR';
    a.append(img,title+' ↗');body.querySelector('.trialLinks').append(a);
  }
  if(pass){
    const secret=trialEl('trialSecrets');
    secret.innerHTML='<details><summary>查看並保存初始通行碼</summary><pre></pre></details><small>只在建立班級的分頁保留。關閉分頁前請記下連結和通行碼。變更幹部密碼後以新密碼為準。</small>';
    secret.querySelector('pre').textContent='教師　　　'+pass.teacher+'\n班長　　　'+pass.leader+'\n學藝股長　'+pass.study;
  }else trialEl('trialSecrets').textContent='請向建立班級的老師取得教師或幹部通行碼。';
  if(trialInfo)trialEl('trialEnd').textContent='試用截止　'+new Date(trialInfo.expires).toLocaleString('zh-TW');
}
function trialNotice(){
  const body=trialDialog('新增班級提醒');
  body.innerHTML='<form><select aria-label="類型"><option>提醒事項</option><option>作業</option><option>考試</option></select><input type="date" required><input placeholder="提醒內容" required maxlength="60"><input type="password" placeholder="教師通行碼" required><button>同步至大屏</button><p role="status"></p></form>';
  const form=body.querySelector('form');
  form.elements[1].value=trialInfo?.day||formatDate(new Date());
  form.onsubmit=async e=>{
    e.preventDefault();
    const [type,date,title,pass,btn]=form.elements;
    btn.disabled=true;
    try{
      await trialFetch('trialNotice',{type:type.value,date:date.value,title:title.value,pass:pass.value});
      body.closest('dialog').close();showSyncToast('已新增 1 筆，等待大屏同步');
    }catch(err){body.querySelector('p').textContent=err.message}
    finally{btn.disabled=false}
  };
}
async function trialRequest(action,payload){
  if(['processAudioInput','processMissingAudio','processHandwritingImage'].includes(action))return trialRecognition(action,payload);
  const result=await trialFetch(action,payload);
  if(action==='getClassPlanner'){
    const version=result.rev+'-'+result.day;
    if(trialSeen&&trialSeen!==version)refreshHomeTasks();
    trialSeen=version;
  }
  return result.data;
}

// Reuse only the legacy demo recognition endpoint. A disposable request ID,
// never a paired classroom link or teacher credential, is sent to Apps Script.
async function trialRecognition(action,payload){
  const tenantId='ocr-'+crypto.randomUUID();
  const gas=async (op,params={})=>{
    const res=await fetch(DEFAULT_GAS_URL,{method:'POST',body:JSON.stringify({action:op,tenantId,...params})});
    const value=await res.json();
    if(value?.success===false)throw Error(value.error||'辨識失敗');
    return value;
  };
  const result=await gas(action,{...payload,targetItem:payload.defaultItem});
  if(!result?.success)throw Error('未能取得辨識結果');
  const records=await gas('getNextWeekReminders',{startDateStr:'2000-01-01',endDateStr:'2100-12-31'});
  const missing=await gas('getUnsettledMissingItems');
  const items=records.filter(x=>!String(x.id).startsWith('REC-TODAY')&&!String(x.id).startsWith('REC-TOMO'));
  const defaults='數學習作第 5 頁';
  if(missing[defaults])missing[defaults]=missing[defaults].filter(id=>!['01','05'].includes(id));
  const reply=await trialFetch('importRecognition',{items,missing});
  return reply.data;
}
async function trialSeats(){
  const body=trialDialog('試用座位表');
  body.textContent='載入中…';
  try{
    const {data}=await trialFetch('trialSeats');
    body.textContent='';
    seatView(body,data.map(x=>x.name),data.map(x=>x.look),data.map(x=>x.no));
    const info=document.createElement('p');
    info.textContent='點選兩個座位後輸入教師通行碼，即可交換座位。';
    body.prepend(info);
    let picked;
    for(const [i,cell] of [...body.querySelectorAll('.sampleGrid>div')].entries()){
      cell.tabIndex=0;cell.role='button';
      cell.onkeydown=e=>{if(e.key==='Enter')cell.click()};
      cell.onclick=()=>{
        if(picked===undefined){picked=i;cell.classList.add('selected');return}
        const from=picked;picked=undefined;
        body.querySelector('.selected').classList.remove('selected');
        if(from===i)return;
        info.innerHTML='<form><input type="password" placeholder="教師通行碼" required><button>確認換位</button></form>';
        info.querySelector('button').textContent='交換 '+data[from].no+' 與 '+data[i].no+' 號';
        info.querySelector('form').onsubmit=async e=>{
          e.preventDefault();
          try{
            await trialFetch('swapSeats',{from,to:i,order:data.map(x=>x.no),pass:info.querySelector('input').value});
            body.closest('dialog').close();trialSeats();
          }catch(err){info.textContent=err.message}
        };
      };
    }
  }catch(err){body.textContent=err.message}
}
