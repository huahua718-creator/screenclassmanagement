// Keep credentials in the open dialog's closure only.
function workPass(){
  return new Promise(resolve=>{
    const box=document.createElement('dialog');
    box.className='work-dialog';
    box.innerHTML='<form method="dialog"><label>補交通行碼 <input type="password" autocomplete="off" required maxlength="64"></label> <button value="ok">確認</button> <button formnovalidate>取消</button></form>';
    document.body.append(box);
    box.onclose=()=>{resolve(box.returnValue==='ok'?box.querySelector('input').value:'');box.remove()};
    box.showModal();
  });
}
document.getElementById('workDesk').onclick=()=>openWorkDesk();

function openWorkDesk(target=''){
  const d=document.createElement('dialog');
  d.className='work-dialog';
  d.setAttribute('aria-label','幹部中心');
  d.innerHTML=`
    <header><b>幹部中心</b><button id="wdExit">關閉並登出 ×</button></header>
    <form id="wdLogin"><label>班務通行碼 <input type="password" autocomplete="off" maxlength="64" required></label>
    <button class="primary">查看我的權限</button></form>
    <p role="status" id="wdMsg">請使用個人或教師通行碼。閒置兩分鐘後自動登出。</p>
    <section hidden>
      <p id="wdRights"></p>
      <div id="wdTools">
        <form id="wdCreate"><input type="date" required aria-label="繳交日期"><input id="wdSubject" placeholder="科目（選填）" aria-label="科目" maxlength="20"><input required placeholder="新增作業名稱" maxlength="60" aria-label="作業名稱"><button>＋ 建立作業</button></form>
        <div class="wd-row"><select aria-label="選擇作業"></select><button id="wdRead">重新讀取</button></div>
        <p id="wdNote"></p>
        <div id="wdBody">
          <div class="wd-row"><label>登記為 <select id="wdMode"></select></label><button id="wdAll">未登記全選已交</button></div>
          <p id="wdTotals"></p>
          <div id="wdSeats"></div>
          <footer><button id="wdReset">還原變更</button><button class="primary" id="wdSave">儲存</button></footer>
        </div>
      </div>
    </section>`;
  document.body.append(d);
  const q=s=>d.querySelector(s), pick=q('#wdTools select'),mode=q('#wdMode'), msg=q('#wdMsg');
  const normal=['已交','未交','請假','免交','未登記'],late=['補交待確認','已補交'];
  let pass='',data,timer,busy=false,changed=false;
  const edits=new Map();
  function resetTimer(){clearTimeout(timer);timer=setTimeout(()=>d.close(),120000)}
  d.onpointerdown=d.onkeydown=resetTimer;
  d.onclose=()=>{
    clearTimeout(timer);pass='';d.remove();
    if(target&&changed) openMissingDashboard();
  };
  q('#wdExit').onclick=()=>d.close();
  function draw(){
    const items=data.items||[], stats=new Map(),grid=q('#wdSeats');
    grid.replaceChildren();
    for(const {seat,status} of items){
      const value=edits.get(seat)||status;
      stats.set(value,(stats.get(value)||0)+1);
      const b=document.createElement('button');
      b.type='button';b.dataset.seat=seat;b.dataset.status=value;
      b.textContent=seat+' 號 · '+value;
      b.classList.toggle('edited',edits.has(seat));
      const pending=['未交','補交待確認'].includes(status);
      b.disabled=!edits.has(seat)&&(late.includes(mode.value)?!pending:
        data.role!=='教師'&&(pending||status==='已補交'));
      b.onclick=()=>{
        if(value===mode.value||mode.value===status) edits.delete(seat);
        else edits.set(seat,mode.value);
        draw();
      };
      grid.append(b);
    }
    q('#wdTotals').textContent='全班 '+items.length+' 人　'+Array.from(stats,([k,v])=>k+' '+v).join('　');
    q('#wdSave').textContent='儲存 '+edits.size+' 筆';
    q('#wdSave').disabled=!edits.size;
  }
  async function run(action,payload={}){
    if(busy)return;
    busy=true;msg.textContent='正在同步…';
    q('section').inert=q('form').inert=true;
    try{
      const r=await callGAS(action,{...payload,pass});
      if(!d.open)return;
      if(!r?.success)throw Error(r?.error||'請先更新班級程式');
      if(target && !data){
        const match=r.works.find(w=>'【收件】'+w.date+' '+w.title===target);
        if(!match)throw Error('作業已停用或沒有收件權限');
        if(match.id!==r.id){busy=false;return await run('homeworkList',{id:match.id})}
      }
      data=r;edits.clear();
      q('#wdLogin').hidden=true;q('section').hidden=false;
      q('#wdRights').textContent=r.role+'　｜　'+(r.rights.join('、')||'尚未開放操作');
      const collect=r.rights.includes('收作業'), makeup=r.rights.includes('補交');
      q('#wdTools').hidden=!collect&&!makeup;
      q('#wdCreate').hidden=q('#wdAll').hidden=!collect;
      q('[type=date]').value=r.today;
      q('[maxlength="60"]').value='';
      pick.replaceChildren(...r.works.map(w=>new Option(w.date+'　'+w.title,w.id)));
      pick.value=r.id||'';
      pick.disabled=!r.id;
      q('#wdNote').textContent=r.works.find(w=>w.id===r.id)?.note||'';
      q('#wdBody').hidden=!r.id;
      mode.replaceChildren(...[...collect?normal:[],...makeup?late:[]].map(x=>new Option(x,x)));
      if(target&&makeup)mode.value='已補交';
      if(r.saved)changed=true;
      msg.textContent=r.saved?'已同步 '+r.saved+(window.inV4Trial?' 筆至試用班':' 筆至試算表'):!collect&&!makeup?'請回首頁操作已授權的班務。':
        !r.id?'目前沒有開放收件的作業。':'先選狀態，再點座號。虛線表示尚未儲存。';
      draw();
    }catch(e){
      msg.textContent=e.message;
      if(!data)pass='';
      else pick.value=data.id||'';
    }finally{busy=false;q('section').inert=q('form').inert=false}
  }
  q('#wdLogin').onsubmit=e=>{
    e.preventDefault();const input=q('[type=password]');pass=input.value;input.value='';run('homeworkList');
  };
  function discard(){return !edits.size||confirm('放棄未儲存的變更？')}
  q('#wdCreate').onsubmit=e=>{
    e.preventDefault();
    if(discard())run('homeworkCreate',{subject:q('#wdSubject').value,date:q('[type=date]').value,title:q('[maxlength="60"]').value});
  };
  pick.onchange=q('#wdRead').onclick=()=>{
    if(discard())run('homeworkList',{id:pick.value});else pick.value=data.id;
  };
  mode.onchange=draw;
  q('#wdAll').onclick=()=>{
    for(const x of data.items)if(x.status==='未登記'&&!edits.has(x.seat)) edits.set(x.seat,'已交');
    draw();
  };
  q('#wdReset').onclick=()=>{edits.clear();draw()};
  q('#wdSave').onclick=()=>run('homeworkSave',{id:data.id,version:data.version,changes:Array.from(edits,([seat,status])=>({seat,status}))});
  d.showModal();resetTimer();
}
