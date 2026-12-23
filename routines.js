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
  const title=s=>[s.name,s.subject].filter(Boolean).join(' · ');
  const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  const count=items=>items.filter(x=>x.status!=='待完成').length+' / '+items.length;
  function tick(){
    if(!state?.routine||document.hidden) return;
    const [day,time]=local.format(new Date()).split(' ');
    const [h,m,s]=time.split(':').map(Number);
    if(day!==state.today){
      window.SkyCampus?.hide();
      el('nowTitle').textContent='更新今日作息中';
      el('periodLeft').textContent=el('nextLesson').textContent='';
      el('workTabs').inert=list.inert=true;
      if(Date.now()>retryAt){retryAt=Date.now()+60000;sync();}
      return;
    }
    const {slots,off,items,errors}=state.routine;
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
    el('workHint').textContent=focus?'現在 · '+focus.label+'　'+focus.owner:'';
    for(const row of el('routineTimes').children) row.classList.toggle('active',Number(row.dataset.start)===current?.start);
  }
  function submit(item,op,pass=''){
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
    const filtered=items.filter(t=>t.group===selection);
    el('workTitle').textContent=selection==='作息'?'今日作息':selection+'工作　'+count(filtered);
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
      if(!filtered.length) list.append(node('p',selection==='值日'?'今日無值日工作，請查看輪值名單或免輪值日期。':'今天沒有設定這類工作。'));
      for(const item of filtered){
        const row=node('div','','routineRow');
        const description=node('span',item.label);
        description.append(node('small',[item.slot,item.owner].filter(Boolean).join(' · ')));
        row.append(description);
        if(item.status==='待完成') row.append(button('回報完成',()=>item.duty?ask(item,'完成'):submit(item,'完成'),'primary'));
        else {
          row.append(node('b','✓ '+item.status));
          if(item.status==='已完成'&&item.review!=='自主') row.append(button('幹部確認',()=>ask(item,'確認'),'primary'));
          row.append(button('重開',()=>ask(item,'重開')));
        }
        list.append(row);
      }
    }
    for(const e of errors) list.append(node('p',e));
    tick();
  }
  function update(data,message){
    state=data;failed=false;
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
    if(panel.open){status.textContent=message||'已更新';draw();}
    tick();
  }
  el('livePeriod').onclick=()=>{selection='作息';status.textContent='';draw();panel.showModal();};
  el('workRefresh').onclick=()=>sync();
  document.addEventListener('visibilitychange',tick);
  setInterval(tick,1000);
  return {update,locked(busy){
    list.inert=el('workTabs').inert=el('workRefresh').disabled=busy;
    if(busy)status.textContent='同步中…';
  },error(msg){failed=true;status.textContent=msg+'，請按更新確認結果';tick();}};
}
