// The host dialog owns authentication and the inactivity timeout.
function renderClassHub({name,data,body,box,run,go,node,button}){
  const h=data.hub,admin=data.teacher,seat=h.seat,p=h.profile;
  const put=(root,tag,text='',cls='')=>{const n=node(tag,text,cls);root.append(n);return n};
  const root=put(body,'div','','hub4');
  const group=(cls='h4card')=>put(root,'div','',cls);
  const send=(cmd,extra={})=>run('v4',{term:h.term,cmd,...extra});
  const action=(parent,label,fn,cls='')=>{const b=button(label,fn,cls);parent.append(b);return b};
  const field=(parent,label,list,value='',type='text')=>{
    const wrap=put(parent,'label',label);
    const n=put(wrap,list?'select':'input');n.setAttribute('aria-label',label);
    if(list)for(const x of list)n.add(new Option(x==='TRUE'?'是':x==='FALSE'?'否':x||'未設定',x));
    else{n.type=type;n.maxLength=60;n.autocomplete='off'}
    if(value||!list)n.value=value;
    return n;
  };
  const hero=(title,info)=>{
    const div=group('h4hero');put(div,'small',h.term+'   /   '+data.today);
    put(div,'strong',title);put(div,'span',info);
  };
  const detail=(title,expanded=false)=>{
    const d=put(root,'details','','h4card');d.open=expanded;put(d,'summary',title);return d;
  };
  const download=(file,text)=>{
    const a=node('a','');a.download=file+'.txt';a.href=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/plain;charset=utf-8'}));a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  };
  const update=(item,cmd,extra={})=>send(cmd,{id:item.id,rev:item.rev,...extra});
  const tile=(parent,title,hint,fn)=>{
    const b=action(parent,'',fn);put(b,'b',title);put(b,'small',hint);
  };
  if(name==='管理中心'){
    const edit=h.editor;
    if(edit){
      const {rows,headers,first,choices,add,version}=edit;
      const sheet=edit.name;
      action(root,'‹ 返回管理中心',()=>{h.editor=null;go(name)});
      put(root,'strong',sheet==='Students'?'學生名冊':sheet);
      if(sheet==='假日臨時排班')put(root,'small','每個假日一列，日期填 yyyy-mm-dd，座號以逗號分隔。只改指定日，不消耗輪值。取消請選停用。');
      put(root,'small',window.inV4Trial?'一次儲存一列。變更同步到本試用班。':'一次儲存一列。變更會同步到班級試算表。');
      rows.forEach((r,i)=>{
        const fresh=add&&i===rows.length-1;
        const title=fresh?'＋ 新增一列':r.slice(0,2).join('  ·  ')||'第 '+(i+1)+' 列';
        const d=detail(title);
        d.ontoggle=()=>{
          if(!d.open||d.querySelector('label'))return;
          const fields=r.map((v,j)=>{
            if(j<first&&!fresh)return null;
            const pin=sheet==='幹部名冊'&&j===2;
            const el=field(d,headers[j],choices[i][j],v,pin?'password':sheet==='假日臨時排班'&&j===0?'date':'text');
            if(pin)el.placeholder=fresh?'至少 8 碼':'留白保留原碼';
            return el;
          });
          action(d,'儲存這一列',()=>send('save',{sheet,index:i,version,values:fields.map((n,j)=>n?n.value:r[j])}),'primary');
        };
      });
      return;
    }
    hero(p['城市名稱'],p['班級宣言']);
    const status=group('h4grid');
    tile(status,'今日摘要',data.brief?data.brief.count+' 件需留意 · 班務 '+data.brief.done+' / '+data.brief.total:data.service.list.filter(r=>r.status!=='完成'&&r.status!=='已交接').length+' 件求助',()=>go('摘要'));
    tile(status,'幹部工作',data.tasks.filter(t=>t.status==='待完成').length+' 項待辦',()=>go('工作中心'));
    put(root,'strong','班級設定');
    const grid=group('h4grid');
    if(!h.studentCenter)tile(grid,'學生名冊','更新 Code.gs 後可使用學生管理中心',()=>send('edit',{sheet:'Students'}));
    else tile(grid,'學生管理中心',h.seats.length+' 位 · 匯入、造型與登入卡',()=>go('學生管理中心'));
    for(const [label,hint,sheet] of [
      ['幹部名冊','角色、權限與代理'],
      ...(h.holidayDuty?[['假日臨時排班','指定單日值日生，保留原輪值順序']]:[]),
      ['班級課表','週一到週五'],['作息時間','上課與下課'],
      ['班務工作','值日與分工'],['班務導航','各時段提醒'],
      ['自治設定','收件與點數'],['議事設定','審核與投票'],
      ['城市名片',p['主題']+' · '+p['城市地標']],['自主班務設定','教師提醒、求助、代理'],
      ['城市建設','造價與展示'],['每週挑戰','目標與成就']
    ])tile(grid,label,hint,()=>send('edit',{sheet:sheet||label}));
    action(root,'學期管理與成長快照',()=>go('成長故事'),'primary');
    return;
  }
  if(name==='班級議會'){
    const topics=data.council.items.filter(r=>['表決中','待執行'].includes(r.status));
    hero('班級議會',topics.length+' 件議案待表決或執行');
    const bar=group('h4grid');
    tile(bar,'議案與表決','沿用班級提案',()=>go('班級提案'));
    tile(bar,'追蹤決議','分派專案工作',()=>go('自治專案'));
    for(const topic of topics)action(root,topic.status+' · '+topic.title+(topic.result?' ／ '+topic.result:''),()=>go('班級提案'));
    if(admin&&!h.meetings.some(m=>!m.closed)){
      const d=detail('＋ 召開班會',true),title=field(d,'班會主題'),chair=field(d,'主席座號',h.seats),writer=field(d,'紀錄座號',h.seats,h.seats[1]);
      const agenda=field(d,'議程（用頓號分隔）',null,'上次決議、幹部報告、提案討論、民主表決、臨時動議、導師時間');
      action(d,'開始班會',()=>send('meeting',{name:title.value,chair:chair.value,writer:writer.value,agenda:agenda.value}),'primary');
    }
    for(const m of h.meetings){
      const chair=admin||seat===m.chair;
      const d=detail((m.closed?'已散會':'進行中')+' · '+m.name,!m.closed);
      put(d,'small',m.date+'　主席 '+m.chair+' 號　紀錄 '+m.writer+' 號');
      m.agenda.forEach((t,i)=>put(d,'div',(i<m.step||m.closed?'✓ ':i===m.step?'▶ ':'○ ')+t,!m.closed&&i===m.step?'h4current':''));
      if(!m.closed){
        put(d,'b','發言順序　'+(m.queue.join(' → ')||'尚無登記'));
        if(seat&&!m.queue.includes(seat))action(d,'登記發言',()=>update(m,'speak'));
        if(chair){
          if(m.queue.length)action(d,'下一位發言',()=>update(m,'nextSpeaker'));
          if(m.step+1<m.agenda.length)action(d,'下一議程',()=>update(m,'advance'));
          action(d,'討論計時 3 分鐘',e=>{
            const b=e.currentTarget,until=Date.now()+180000;b.disabled=true;
            const id=setInterval(()=>{const n=Math.max(0,Math.ceil((until-Date.now())/1000));b.textContent=n?Math.floor(n/60)+':'+String(n%60).padStart(2,'0'):'時間到';if(!n||!b.isConnected){clearInterval(id);b.disabled=false}},250);
          });
        }
        if(chair||seat===m.writer){
          const text=field(d,'紀錄重點');
          action(d,'加入紀錄',()=>update(m,'minutes',{note:text.value}),'primary');
        }
        if(chair&&m.notes.length)action(d,'結束班會',()=>confirm('確認散會並存入回憶館？')&&update(m,'adjourn'));
      }
      const notes=m.notes.map(n=>n.time+'  '+n.topic+' · '+n.text);
      notes.forEach(n=>put(d,'p',n));
      action(d,'下載班會紀錄',()=>download(m.name,[m.name,m.date,'主席 '+m.chair+'　紀錄 '+m.writer,...m.agenda,...notes].join('\n')));
    }
    if(!h.meetings.length&&!admin)put(root,'p','等待老師開啟班會。');
    return;
  }
  if(name==='自治專案'){
    hero('自治專案',h.projects.filter(p=>!p.closed).length+' 個進行中　·　'+h.projects.filter(p=>p.closed).length+' 個已完成');
    if(admin||seat&&p['開放學生專案']==='是'){
      const d=detail('＋ 建立專案',!h.projects.length);
      const title=field(d,'專案名稱'),lead=admin?field(d,'召集人',h.seats):null,due=field(d,'專案期限',null,data.today,'date');
      const proposal=admin?field(d,'連結待執行決議',['']):null;
      if(proposal)for(const t of data.council.items.filter(t=>t.status==='待執行'&&!h.projects.some(x=>x.proposal===t.id)))proposal.add(new Option(t.title+' · '+t.result,t.id));
      action(d,'建立專案',()=>send('project',{name:title.value,lead:lead?.value,due:due.value,proposal:proposal?.value}),'primary');
    }
    for(const x of h.projects){
      const lead=admin||seat===x.lead,done=x.tasks.filter(t=>t.done).length;
      const d=detail((x.closed?'已完成':x.due<data.today?'逾期':'進行中')+' · '+x.name,!x.closed);
      put(d,'small',x.term+' · '+x.due+' 截止　召集人 '+x.lead+' 號');
      put(d,'b','成員 '+x.members.join('、')+'　工作 '+done+' / '+x.tasks.length);
      const progress=put(d,'progress');progress.max=x.tasks.length||1;progress.value=done;
      if(x.result)put(d,'p','成果 · '+x.result);
      if(!x.closed&&seat&&!x.members.includes(seat))action(d,'加入專案',()=>update(x,'join'));
      x.tasks.forEach((t,i)=>{
        put(d,'div',(t.done?'✓ ':'○ ')+t.name+' · '+t.owner+' 號　'+t.due,'h4current');
        if(t.note)put(d,'small',t.note);
        if(!x.closed&&(lead||seat===t.owner))action(d,t.done?'重開工作':'完成工作',()=>{
          const note=prompt('請填寫進度或成果');if(note)update(x,'task',{index:i,note});
        });
      });
      if(lead&&!x.closed){
        const job=field(d,'工作內容'),who=field(d,'負責座號',h.seats),due=field(d,'工作期限',null,x.due,'date');
        action(d,'分派工作',()=>update(x,'addTask',{name:job.value,owner:who.value,due:due.value}),'primary');
        if(done&&done===x.tasks.length)action(d,'專案結案',()=>{
          const note=prompt('請填寫要放入回憶館的專案成果');if(note)update(x,'complete',{note});
        });
      }
    }
    return;
  }
  hero('我們的成長故事',h.history.length+' 份成長紀錄　·　'+h.seats.length+' 位夥伴');
  const stats=group('h4grid');
  for(const [key,n] of h.growth){
    const cell=put(stats,'div','','h4card');put(cell,'small',key);put(cell,'strong',String(n));
  }
  if(admin){
    action(root,'儲存今日成長快照',()=>send('snapshot'),'primary');
    const d=detail('學期交接');
    put(d,'p','儲存期末成長快照後開啟下一學期。保留學生、建設、課表與所有班務資料，未結案專案可繼續執行。');
    const next=field(d,'新學期名稱');
    action(d,'啟用新學期',()=>confirm('確認封存本期成長並啟用「'+next.value+'」？')&&send('semester',{name:next.value}));
  }
  for(const x of h.history){
    const d=detail(x.term+' · '+x.date+' '+x.type,x===h.history[0]);
    put(d,'b',x.city+'　'+x.students+' 位夥伴 · '+x.built+' 種城市建設');
    const lines=[...x.growth.map(pair=>pair.join(' · ')),'班會 '+x.meetings.length+' 場　專案 '+x.projects.length+' 件',...x.projects.map(a=>a.join(' · ')),...x.meetings.map(a=>a.join(' · ')),...x.events.map(a=>a.join(' · '))];
    lines.forEach(s=>put(d,'div',s));action(d,'下載成長故事',()=>download(x.term,[x.term,x.city,x.date,...lines].join('\n')));
  }
  if(!h.history.length)put(root,'p','第一份快照將記錄班會、專案與城市共同成就。');
}

