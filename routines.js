function schoolMoment(slots,seconds) {
  const current=slots.find(s=>s.start*60<=seconds && seconds<s.end*60);
  const next=slots.find(s=>s.start*60>seconds);
  const end=current?.end??next?.start;
  const left=end*60-seconds;
  const name=current?.name || (!slots.length?'今日無作息':!next?'已放學':next===slots[0]?'到校準備':'下課');
  const timer=end==null?'':(current?(current.period?'距下課':'剩餘'):next.period?'距上課':'倒數')+' '+
    [Math.floor(left/60),left%60].map(n=>String(n).padStart(2,'0')).join(':');
  const group=/放學/.test(name)?'放學':/掃|午餐|值日/.test(name)?'值日':'每日';
  return {current,next,name,timer,group};
}

function routineQueue({items,slots,steward},minute){
  const times=new Map();
  for(const slot of slots)times.set(slot.name,times.has(slot.name)?null:slot);
  return items.filter(t=>t.status==='待完成').map(item=>{
    const slot=times.get(item.slot);
    let rank=3,badge='全天',hint='今天內完成';
    if(slot){
      const late=minute-slot.end;
      if(minute<slot.start){rank=5;badge='稍後'}
      else if(late<0){rank=1;badge='現在'}
      else if(steward.alerts&&late>=steward.grace){rank=0;badge=late?'逾時 '+late+' 分':'已逾時'}
      else{rank=2;badge='待補做'}
      const time=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
      hint=slot.name+' · '+time(slot.start)+'–'+time(slot.end);
    }else if(item.slot){rank=4;badge='待核對';hint=item.slot+' · 請核對今日作息'}
    return {item,rank,badge,hint,start:slot?.start||0};
  }).sort((a,b)=>a.rank-b.rank||a.start-b.start);
}

function initRoutines(sync) {
  const el=id=>document.getElementById(id);
  const panel=el('routinePanel'),list=el('workList'),status=el('workStatus'),auth=el('workAuth');
  const groups=['每日','值日','放學'];
  let state, selection='', pending, retryAt=0, failed=false;
  const local=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  function node(tag,text,cls=''){
    const n=document.createElement(tag);
    n.textContent=text;n.className=cls;return n;
  }
  function button(text,click,cls){
    const b=node('button',text,cls);b.onclick=click;return b;
  }
  const manager='智慧班務管家';
  let queue=[],lastMinute=-1;
  function entry(anchor,id){
    const b=button('',()=>{
      selection=manager;status.textContent='';draw();panel.showModal();
    },'routine-entry');
    b.id=id;b.hidden=true;el(anchor).after(b);
    return b;
  }
  const entries=[entry('workHint','todayQueue'),entry('skyPeriod','skyQueue')];
  function refreshQueue(minute){
    if(lastMinute===minute)return;
    lastMinute=minute;
    const r=state.routine;
    queue=r.steward?routineQueue(r,minute):[];
    const first=queue[0],late=queue.filter(a=>a.rank===0).length;
    for(const b of entries){
      b.hidden=!r.steward||!r.items.length;
      if(b.hidden)continue;
      b.dataset.late=String(late>0);
      b.replaceChildren(node('b',manager+' · '+(late?late+' 項逾時':queue.length+' 項待辦')),
        node('span',first?first.badge+'　'+first.item.label:'今日班務全部完成'));
    }
    if(panel.open&&selection===manager)draw();
  }
  const title=s=>[s.name,s.subject].filter(Boolean).join(' · ');
  const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  const count=items=>items.filter(x=>x.status!=='待完成').length+' / '+items.length;
  function tick(){
    if(!state?.routine||document.hidden) return;
    const [day,time]=local.format(new Date()).split(' ');
    const [h,m,s]=time.split(':').map(Number);
    if(day!==state.today){
      window.SkyCampus?.hide();
      for(const b of entries)b.hidden=true;
      if(panel.open&&selection===manager)panel.close();
      el('nowTitle').textContent='更新今日作息中';
      el('periodLeft').textContent=el('nextLesson').textContent='';
      el('workTabs').inert=list.inert=true;
      if(Date.now()>retryAt){retryAt=Date.now()+60000;sync();}
      return;
    }
    const {slots,off,items,errors}=state.routine;
    refreshQueue(h*60+m);
    const {current,next,name,timer,group}=schoolMoment(slots,h*3600+m*60+s);
    window.SkyCampus?.tick(state,current,next,time,failed);
    el('nowTitle').textContent=off?'週末休息':current?title(current):name;
    el('periodLeft').textContent=timer;
    el('nextLesson').textContent=failed?'同步中斷，請按更新':errors[0]||
      [current?.note,next&&('接著 '+clock(next.start)+' '+title(next)),next?.note].filter(Boolean).join(' · ');
    el('livePeriod').dataset.tone=group;
    if(state.campus)campusTick(state,{current,next,name},h*3600+m*60+s);
    for(const b of el('workTabs').children) b.classList.toggle('suggested',b.dataset.group===group);
    const focus=items.find(t=>t.status==='待完成'&&current&&t.slot===current.name);
    el('workHint').textContent=!state.routine.steward&&focus?'現在 · '+focus.label+'　'+focus.owner:'';
    for(const row of el('routineTimes').children) row.classList.toggle('active',Number(row.dataset.start)===current?.start);
  }
  function submit(item,op,pass=''){
    status.textContent='正在回報「'+item.label+'」…';
    sync({action:'changeRoutine',item:item.id,op,pass,day:state.today,workVersion:state.routine.version});
  }
  function ask(item,op){
    pending={item,op,version:state.routine.version};
    el('authLabel').textContent=op+'「'+item.label+'」';
    auth.showModal();el('workPass').focus();
  }
  auth.onclose=()=>{el('workPass').value='';pending=null;};
  el('workForm').onsubmit=e=>{
    e.preventDefault();
    const pass=el('workPass').value.trim();
    if(!pass||!pending) return;
    if(pending.version===state.routine.version) submit(pending.item,pending.op,pass);
    else status.textContent='工作已變動，請重新操作';
    auth.close();
  };
  function draw(){
    const {items,slots,errors}=state.routine;
    const smart=selection===manager;
    const filtered=smart?queue.map(a=>a.item):items.filter(t=>t.group===selection);
    panel.classList.toggle('steward',smart);
    el('workTitle').textContent=smart?manager:selection==='作息'?'今日作息':selection+'工作　'+count(filtered);
    list.replaceChildren();
    el('routineTimes').replaceChildren();
    if(selection==='作息'){
      for(const s of slots){
        const row=node('div','', 'routineRow');
        row.dataset.start=s.start;
        row.append(node('b',clock(s.start)+' – '+clock(s.end)),node('span',title(s)),node('small',s.note));
        el('routineTimes').append(row);
      }
      if(!slots.length) list.append(node('p','今天沒有安排作息。'));
    } else {
      if(smart){
        const summary=node('div','','routine-summary');
        const meter=node('progress','');
        meter.max=items.length||1;meter.value=items.length-filtered.length;
        meter.setAttribute('aria-label','今日完成進度');
        summary.append(node('b','今日已完成 '+count(items)),meter);
        const teamwork=state.campus?.cooperation;
        if(teamwork?.helped||teamwork?.handoffs)summary.append(node('span','互助 '+teamwork.helped+' 次 · 交接 '+teamwork.handoffs+' 次'));
        const late=queue.filter(a=>a.rank===0).length;
        summary.append(node('span',late?late+' 項逾時，請優先處理':filtered.length?'還有 '+filtered.length+' 項待辦':'今日班務全部完成'));
        list.append(summary);
      }else if(!filtered.length) list.append(node('p',selection==='值日'?'今日無值日工作，請查看輪值名單或免輪值日期。':'今天沒有設定這類工作。'));
      for(const [i,item] of filtered.entries()){
        const row=node('div','','routineRow');
        const description=node('span',item.label);
        if(smart){
          const task=queue[i];
          row.dataset.rank=task.rank;
          row.append(node('b',task.badge,'routine-badge'));
          description.append(node('small',[task.hint,item.duty||item.group].join(' · ')));
        }else description.append(node('small',[item.slot,item.owner].filter(Boolean).join(' · ')));
        row.append(description);
        if(smart&&queue[i].rank===5)row.append(node('small','尚未開始'));
        else if(item.support==='支援中')row.append(button('支援中 · 登入',()=>{panel.close();campusDesk(true,'我來幫忙')}));
        else if(item.status==='待完成') row.append(button('回報完成',()=>item.duty?ask(item,'完成'):submit(item,'完成'),'primary'));
        else {
          row.append(node('b','✓ '+item.status));
          if(item.status==='已完成'&&item.review!=='自主') row.append(button('幹部確認',()=>ask(item,'確認'),'primary'));
          row.append(button('重開',()=>ask(item,'重開')));
        }
        list.append(row);
      }
      if(smart&&queue.some(a=>a.item.support))list.prepend(button('我來幫忙 · 查看值日支援',()=>{
        panel.close();campusDesk(true,'我來幫忙');
      },'primary'));
    }
    for(const e of errors) list.append(node('p',e));
    if(!smart)tick();
  }
  function update(data,message){
    state=data;failed=false;lastMinute=-1;
    for(const b of entries)b.hidden=true;
    el('routineHome').hidden=!data.routine&&!data.routineError;
    el('routineError').textContent=data.routineError||data.campusError||data.skyError||'';
    if(!data.routine||!data.sky)window.SkyCampus?.hide();
    el('routineBody').hidden=!data.routine;
    if(!data.routine){if(panel.open)panel.close();return;}
    el('workTabs').replaceChildren(...groups.map(group=>{
      const b=button(group+' '+count(data.routine.items.filter(t=>t.group===group)),()=>{
        selection=group;status.textContent='';draw();panel.showModal();
      });
      b.dataset.group=group;return b;
    }));
    if(panel.open){
      status.textContent=message||'已更新';
      if(selection!==manager)draw();
      else if(!data.routine.steward)panel.close();
    }
    tick();
  }
  el('livePeriod').onclick=()=>{selection='作息';status.textContent='';draw();panel.showModal();};
  el('workRefresh').onclick=()=>sync();
  document.addEventListener('visibilitychange',tick);
  setInterval(tick,1000);
  return {update,locked(busy){
    list.inert=el('workTabs').inert=el('workRefresh').disabled=busy;
    if(busy&&!status.textContent.startsWith('正在回報'))status.textContent='同步中…';
  },error(msg){failed=true;status.textContent=msg+'，請按更新確認結果';tick();}};
}
