// Only the public screen uses fixtures. Named trials use the existing GAS service.
const sampleNames = '林昀希 陳奕辰 李晴 方柏宇 許安琪 張可恩 曾晨曦 鄧子翔 黃予柔 江品樂 洪樂恩 林晏婷 周語禾 徐佑安 劉星宇 王小夏 吳若晴 江子涵 梁以辰 柯安安 徐樂恆 張禾 許辰宇 吳語彤 高小滿 陳品言 鄭雨潔 王一晨 陳子墨 李宥希'.split(' ');
const sampleLooks = sampleNames.map((_,i)=>[i%4,i%6,(i+Math.floor(i/4))%4,(i*5+1)%6,i%5]);
const sampleTasks = [
  {type:'作業',range:'數學習作第 32、33 頁'},
  {type:'考試',range:'英文第 3 課單字小考'},
  {type:'提醒事項',range:'午休前交校外教學回條'},
  {type:'作業',range:'自然實驗觀察紀錄'}
];
const sampleMissing = {'數學習作第 32、33 頁':['04','12','23'],'自然實驗觀察紀錄':['08','16']};
function demoBoards(action){
  const now=new Date(), end=6-now.getDay();
  function entry(offset,type,range){
    const day=new Date(now);
    day.setDate(day.getDate()+offset);
    return {date:formatDate(day),type,range};
  }
  switch(action){
    case 'getClassTitle':return '七年三班';
    case 'getTodayTasks':return sampleTasks;
    case 'getUnsettledMissingItems':return sampleMissing;
    case 'getRecentAssignments':return Object.keys(sampleMissing);
    case 'getThisWeekReminders':return [
      entry(Math.min(end,1),'提醒事項','帶跳繩和運動服'),
      entry(end,'作業','上傳閱讀心得')];
    case 'getNextWeekReminders':return [
      entry(end+2,'考試','數學一元一次方程式'),
      entry(end+4,'提醒事項','圖書館還書日'),
      entry(end+6,'作業','繳交分組海報')];
  }
}

function demoLottery(){
  lotteryStudentsPool=sampleNames.map((name,i)=>{
    const id=String(i+1).padStart(2,'0');
    return {id,name,photoUrl:'',seatPos:`第 ${Math.floor(i/6)+1} 排 第 ${i%6+1} 列`,isDrawn:lotteryDrawnSet.has(id)};
  });
  document.getElementById('lotteryClassTag').textContent='七年三班 · 範例姓名';
  updateLotteryCounts();
  renderSlotCard(lotteryStudentsPool[0]);
}

const demoTeacher='<a class="demoQR" href="/?role=teacher" target="_blank" rel="noopener"><img src="demo-teacher.png" alt="教師手機端 QR Code"><span>教師手機端 ↗<small>掃碼或點選體驗</small></span></a>';
function setupScreen(){
  document.body.classList.add('screen-layout');
  if(!publicDisplay()) return;
  document.body.classList.add('showcase');
  const home=document.getElementById('classHome');
  home.insertAdjacentHTML('afterbegin',`
    <section class="demoIntro">
      <div><h1>學生自主管理的班級城市</h1>
        <p>任務、座位、缺交、家長聯絡，一個大屏搞定。</p>
        <div class="demoActions">
          <button onclick="promptSwitchDemoTenant()">開始 7 天試用 →</button>
          <button onclick="openCopyTemplateModal()">一鍵複製試算表轉正式版</button>
          <button id="tourStart">30 秒導覽</button>
        </div>
      </div>
      ${demoTeacher}
    </section>`);
  home.querySelector('.home-tools').insertAdjacentHTML('afterbegin',`
    <button id="cityPreview" onclick="demoCity()"><small>V4　展示模式</small>探索天空之城 ›<small>群島・議會・專案・職務</small></button>
    <button id="demoDebt" onclick="openMissingDashboard()"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v18H6z M9 8h6M9 12h6M9 16h3"/></svg>缺交看板<small>2 項作業 · 5 人待補交</small></button>`);
  home.querySelector('[onclick="openReminders()"]').insertAdjacentHTML('beforeend','<small>本週 2 項 · 下週 3 項</small>');
  home.querySelector('[onclick="openSeating()"]').insertAdjacentHTML('beforeend','<small>七年三班 · 30 人</small>');
  document.querySelector('#missingDashboardOverlay h2').textContent='缺交看板 · 展示模式';
  document.querySelector('#missingDashboardOverlay .overlay-header + div').hidden=true;
  document.querySelector('#tenantSwitchModal h3').textContent='開始 7 天試用';
  document.querySelector('#tenantSwitchModal p').textContent='取一個不容易重複的名稱，開始使用獨立試用班。相同名稱會進入同一班，請勿輸入真實學生資料。';
  document.querySelector('#tenantSwitchModal .btn-primary').textContent='開始試用';
  document.getElementById('tourStart').onclick=()=>demoTour(0);
  if(!localStorage.getItem('v4-tour-seen')){
    document.getElementById('tourStart').insertAdjacentHTML('afterend','<button class="tourSkip" onclick="dismissInvite()">略過</button>');
  }
  document.body.insertAdjacentHTML('beforeend',`
    <dialog id="samplePanel" aria-labelledby="sampleTitle">
      <div class="sampleHead"><strong id="sampleTitle"></strong><button onclick="this.closest('dialog').close()">關閉 ×</button></div>
      <div class="sampleBody"></div>
    </dialog>`);
}
function dismissInvite(){
  document.querySelector('.tourSkip')?.remove();
  localStorage.setItem('v4-tour-seen','1');
}
function samplePanel(title){
  const panel=document.getElementById('samplePanel');
  panel.querySelector('strong').textContent=title;
  const body=panel.querySelector('.sampleBody');
  body.replaceChildren();
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
  return body;
}
function seatView(body){
  body.insertAdjacentHTML('beforeend','<p>範例姓名，非真實學生</p><div class="sampleBoard">講　台</div><div class="sampleGrid"></div>');
  const grid=body.querySelector('.sampleGrid');
  sampleNames.forEach((name,i)=>{
    const cell=document.createElement('div');
    const face=document.createElement('canvas');
    face.width=48;face.height=68;
    SkyCampus.avatar(face.getContext('2d'),sampleLooks[i],24,65,2,1);
    cell.append(face,String(i+1).padStart(2,'0')+' '+name);
    grid.append(cell);
  });
}
function demoSeats(){seatView(samplePanel('七年三班座位表 · 展示模式'))}

function demoTour(step){
  dismissInvite();
  const labels=['今日任務','座位表','缺交看板','教師手機端','開始試用'];
  const body=samplePanel(`導覽 ${step+1} / 5　${labels[step]}`);
  body.innerHTML='<div class="tourNav"><button>略過導覽</button><button>下一步 →</button></div>';
  const bar=body.firstChild;
  bar.firstChild.onclick=()=>body.closest('dialog').close();
  if(step===4)bar.lastChild.textContent='開始 7 天試用 →';
  bar.lastChild.onclick=()=>{
    if(step<4)return demoTour(step+1);
    body.closest('dialog').close();
    promptSwitchDemoTenant();
  };
  const section=document.createElement('div');
  body.append(section);
  if(step===0)section.innerHTML='<p>讓學生一到校就知道今天要做什麼。</p>'+sampleTasks.map(t=>`<article>${t.type}　${t.range}</article>`).join('');
  if(step===1)seatView(section);
  if(step===2)section.innerHTML='<p>幹部可按作業追蹤補交，核對後逐人銷案。</p>'+Object.entries(sampleMissing).map(([item,ids])=>`<article>${item}<p>${ids.join('、')} 號待補交</p></article>`).join('');
  if(step===3)section.innerHTML='<p>用手機登記事項，讓全班從大屏查看。</p>'+demoTeacher;
  if(step===4)section.innerHTML='<p>取一個獨特的試用班級名稱，體驗 7 天。請用虛構資料試用。準備正式使用時，再複製專屬試算表。</p>';
}

function demoCity(tab=0,island=-1){
  const body=samplePanel('七年三班 · V4 展示模式');
  const nav=document.createElement('div');
  nav.className='cityTabs';
  body.append(nav);
  ['天空群島','班級議會','專案團隊','職務權限'].forEach((label,i)=>{
    const button=document.createElement('button');
    button.textContent=label;
    button.setAttribute('aria-pressed',i===tab);
    button.onclick=()=>demoCity(i);
    nav.append(button);
  });
  const pages=[
    '',
    `<p>班級議會 · 班長主持，學生一人一票</p>
      <article>午休後的閱讀角，該如何改造？<p>30 人中有 28 人投票，已通過</p>
      增設交換書架　21 票<progress max="28" value="21"></progress>
      添購閱讀坐墊　7 票<progress max="28" value="7"></progress></article>
      <article>會議紀錄<p>由圖書股長帶隊整理書架，週五向全班報告成果。</p></article>`,
    `<p>交換書架計畫 · 圖書股長帶隊</p>
      <article>已完成 2 / 3 項工作<progress max="3" value="2"></progress>
      <p>✓　清點舊書　林昀希</p><p>✓　製作分類標籤　許安琪</p><p>進行中　書架佈置　張可恩</p></article>
      <article>每週共同挑戰 · 閱讀接力<p>全班已分享 24 / 30 本書，一起累積城市建設資源。</p></article>`,
    `<p>幹部工作中心 · 依職務分配權限</p>
      <article>教師<p>設定幹部權限、審核提案、查看班級摘要</p></article>
      <article>班長 · 陳奕辰<p>主持議會、追蹤決議及安排代理</p></article>
      <article>學藝股長 · 李晴<p>收作業、確認補交、整理待交清單</p></article>
      <article>學生<p>查看個人任務、提出想法及參與投票</p></article>`
  ];
  if(tab){body.insertAdjacentHTML('beforeend',pages[tab]);return}
  const names=['森林','音樂','運動','星空','海洋','青春'];
  const events=['樹屋野餐','露天音樂會','傳球投籃','星空探索','碼頭釣魚','咖啡午茶'];
  const world={avatars:sampleLooks,city:{season:'春',islands:names.map((name,i)=>({id:i+3,name,date:'已通橋'}))}};
  const clock=()=>performance.now()/1000;
  const field=document.createElement('div');
  field.className='demoField';
  const canvas=document.createElement('canvas');
  field.append(canvas);
  body.append(field);
  let draw;
  if(island<0){
    canvas.width=1600;canvas.height=840;
    const ctx=canvas.getContext('2d');
    ctx.scale(2,2);
    let backdrop=cityLandscape(world);
    Promise.all([citySheet.decode(),citySchool.decode()]).then(()=>{
      if(canvas.isConnected){backdrop=cityLandscape(world);draw()}
    }).catch(()=>{ /* retain the procedural landscape */ });
    citySites.forEach(([x,y],i)=>{
      const pin=document.createElement('button');
      pin.textContent=names[i]+'島 ›';
      pin.style.left=x/8+'%';
      pin.style.top=(y+33)/4.2+'%';
      pin.onclick=()=>demoCity(0,i);
      field.append(pin);
    });
    draw=()=>{
      const t=clock();
      ctx.drawImage(backdrop,0,0,800,420);
      for(const a of cityTraffic(world,t)){
        const moving=['out','back'].includes(a.phase);
        SkyCampus.avatar(ctx,a.look,a.x,a.y,.85,a.face||1,{kind:moving?'walk':'talk',step:Math.round(Math.sin(t*12)*3),beat:Math.floor(t*2)%4});
      }
    };
    body.insertAdjacentHTML('beforeend','<p>完成班務累積資源，全班投票決定下一項建設。點選島名參觀活動。</p>');
  }else{
    draw=islandStage(canvas,island,world,SkyCampus.avatar,clock);
    body.insertAdjacentHTML('beforeend',`<p><button onclick="demoCity()">← 返回群島</button>　${events[island]}</p>`);
  }
  draw();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const panel=body.closest('dialog');
    const timer=setInterval(()=>{
      if(!panel.open||!canvas.isConnected)return clearInterval(timer);
      if(!document.hidden)draw();
    },65);
  }
}
