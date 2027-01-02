// Private, immutable comparison base per open desk or board. A response from
// an older class script simply clears the base and remains a full response.
function plannerSections(){
  let base={versions:{},parts:{}};
  return ()=>{
    const previous=base;
    return {versions:previous.versions,apply(result){
      if(!result?.success)return result;
      if(result.plannerUnchanged){
        if(!previous.full)throw Error('請重新載入班務');
        return JSON.parse(previous.full);
      }
      const {plannerDelta,...value}=result;
      const versions=plannerDelta?.versions||{},parts={};
      for(const k of plannerDelta?.reuse||[]){
        if(!versions[k]||previous.versions[k]!==versions[k]||!Object.hasOwn(previous.parts,k)){
          base={versions:{},parts:{}};
          throw Error('資料版本已變更，請重新整理');
        }
        value[k]=JSON.parse(previous.parts[k]);
      }
      for(const k of Object.keys(versions))parts[k]=JSON.stringify(value[k]);
      if(value.plannerAvatars){
        value.sky={...value.sky,avatars:value.plannerAvatars};
        delete value.plannerAvatars;
      }
      base={versions,parts,full:versions.sync?JSON.stringify(value):null};
      return value;
    }};
  };
}
// Shared classroom screen. Credentials live only for the open dialog.
function campusDesk(student=false,initial='',{fromConstruction=false}={}){
  const sections=plannerSections();
  const box=document.createElement('dialog');
  box.className='work-dialog campus-desk';
  box.setAttribute('aria-label',student?'我的任務':'班務工作台');
  box.innerHTML='<header><b></b><button id="cdExit">登出 ×</button></header>'+
    '<form id="cdLogin"><input name="seat" inputmode="numeric" maxlength="3" placeholder="座號" aria-label="座號">'+
    '<input name="secret" type="password" maxlength="64" required autocomplete="off"><button class="primary">登入</button></form>'+
    '<p role="status" id="cdMessage"></p><nav></nav><section></section>';
  document.body.append(box);
  const q=s=>box.querySelector(s),form=q('form'),status=q('#cdMessage'),body=q('section'),nav=q('nav');
  q('b').textContent=student?'我的任務':'班務工作台';
  form.seat.hidden=!student;form.seat.required=student;
  form.secret.placeholder=student?'學生密碼':'教師或幹部通行碼';
  form.secret.setAttribute('aria-label',form.secret.placeholder);
  status.textContent='閒置兩分鐘會自動登出，離開前請按登出。';
  let auth={},data,timer,active=initial,busy=false,dirty=false,lastRead=0;
  const resume=()=>{
    if(!document.hidden&&box.open&&data?.teacher&&active==='摘要'&&!busy&&Date.now()-lastRead>15000)run();
  };
  document.addEventListener('visibilitychange',resume);
  const idle=()=>{clearTimeout(timer);timer=setTimeout(()=>box.close(),120000)};
  box.onpointerdown=box.onkeydown=idle;
  q('#cdExit').onclick=()=>box.close();
  box.onclose=()=>{
    document.removeEventListener('visibilitychange',resume);
    clearTimeout(timer);box.remove();auth={};data=null;
    if(dirty&&(document.getElementById('workDesk').offsetParent||document.getElementById('skyHome')?.offsetParent))document.getElementById('homeRefresh').click();
  };
  const node=(tag,text,cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
  function button(label,fn,cls=''){
    const b=node('button',label,cls);b.type='button';b.onclick=fn;return b;
  }
  function line(text,...controls){
    const row=node('div','','cd-line');row.append(node('span',text),...controls);body.append(row);
  }
  function heading(text){body.append(node('h3',text))}
  const deferred=['班級議會','自治專案','成長故事','我的造型','我的校園生活','建設投票','每週挑戰','吉祥物票選','班旗票選'];
  function showTaskTab(tab){
    if(data.quick&&deferred.includes(tab))return run('read',{},tab);
    active=tab;
    draw();
    box.scrollTop=0;
    const selected=nav.querySelector('.primary');
    selected?.focus({preventScroll:true});
  }
  function constructionTasks(v){
    const work=v.todayWork;
    const rate=Number.isSafeInteger(work?.rate)&&work.rate>=0?work.rate:null;
    const pending=data.tasks.filter(t=>t.status==='待完成'&&!t.duty&&t.support!=='支援中');
    const shared=pending.filter(t=>!t.personal);
    const panel=node('div','','cd-impact');
    const progress=skyBuildProgress(v);
    panel.append(node('strong',progress.title));
    if(progress.max){
      const bar=node('progress','');
      bar.max=progress.max;bar.value=progress.value;
      bar.setAttribute('aria-label',progress.title);
      panel.append(bar);
    }
    panel.append(node('div','全班可用 '+v.balance+' 點'+(rate===null?'':` · 今天已完成 ${work.done} / ${work.total} 項，累積 ${work.done*rate} 點`)));
    if(rate===null)panel.append(node('div','班級未提供今日點數設定，完成後請查看全班進度。'));
    else if(rate===0)panel.append(node('div','今天只記錄完成情況，不增加建設點數。'));
    else if(shared.length){
      const points=shared.length*rate;
      const gap=progress.remaining==null?null:Math.max(0,progress.remaining-points);
      panel.append(node('b',`完成剩下 ${shared.length} 項值日可再加 ${points} 點`+
        (gap===null?'':gap?'，還差 '+gap+' 點':'，就能湊足建設費！')));
    }
    panel.append(button(fromConstruction?'返回建設進度':'查看建設進度',()=>showTaskTab('建設投票'),'cd-construction'));
    body.append(panel);
    heading(pending.length?'我還能做 '+pending.length+' 項':'今天沒有待辦班務');
    const finished=data.tasks.filter(t=>t.status!=='待完成');
    const delegated=data.tasks.filter(t=>t.support==='支援中');
    return {rate,rows:[...shared,...pending.filter(t=>t.personal),...delegated,...finished],firstDone:finished[0]};
  }
  function tasks(){
    if(data.service?.acting?.length)line('今日代理 · '+data.service.acting.join('、'));
    if(data.support?.enabled)body.append(button('我來幫忙',()=>showTaskTab('我來幫忙'),'cd-construction'));
    const vote=data.vote||(student&&data.quick&&window.currentRoutineVote?.(data.today,data.workVersion));
    const impact=student&&vote&&window.SkyCampus?constructionTasks(vote):null;
    if(student&&data.quick&&!impact&&data.todayWork)
      line('今日班務 '+data.todayWork.done+' / '+data.todayWork.total+' · 每項值日 '+data.todayWork.rate+' 點',button('查看建設進度',()=>showTaskTab('建設投票')));
    if(!impact)heading('今天的工作');
    if(!data.tasks.length)line('今天沒有指派工作。');
    for(const t of impact?.rows||data.tasks){
      if(t===impact?.firstDone)heading('已完成的班務');
      const controls=[];
      if(impact){
        const hint=t.personal?'個人打卡 · 不加點':impact.rate===null?'共同值日':
          impact.rate===0?'值日 · 不加點':(t.status==='待完成'?'全班 +':'已計入 ')+impact.rate+' 點';
        controls.push(node('small',hint,t.personal?'cd-private':'cd-points'));
      }
      function act(op){return button(op,()=>run('routine',{item:t.id,op,workVersion:data.workVersion}))}
      if(t.status==='待完成'){
        if(t.support==='支援中'&&!data.teacher)controls.push(node('b','已有同學接手'));
        else if(t.personal)controls.push(button('我完成了',()=>run('personal',{id:t.id})));
        else if(t.assigned!==false&&(!student||!t.duty))controls.push(act('完成'));
        if(t.duty&&t.assigned!==false&&data.service?.targets.length){
          const target=node('select');target.ariaLabel='接手幹部';
          data.service.targets.forEach(id=>target.add(new Option(id,id)));
          controls.push(target,button('交接',()=>{
            const note=prompt('交接給 '+target.value+'，請留下進度與下一步（60 字內）');
            if(note?.trim())run('passTask',{item:t.id,target:target.value,note,workVersion:data.workVersion});
          }));
        }
      }else if(!student){
        if(t.status==='已完成'&&t.review!=='自主')controls.push(act('確認'));
        controls.push(act('重開'));
      }
      line([t.slot,t.label,t.owner,t.handoff?'已交接':'',t.status].filter(Boolean).join(' · '),...controls);
      if(t.handoffNote){
        const note=node('div','','cd-handoff');
        note.append(node('b','交接備註'),node('span',t.handoffNote));
        body.append(note);
      }
    }
    if(student&&data.tasksOnly){
      body.append(button('查看作業、缺交與明日提醒',()=>run('read',{},'任務'),'cd-construction'));
      return;
    }
    if(student){
      heading('明天記得');line(data.tomorrow.join('、')||'暫無提醒');
      heading('我的作業');
      for(const title of data.legacy)line('尚待補交 · '+title);
    }else{
      heading('收件進度');
      if(!data.council||data.council.rights.some(k=>['收作業','補交'].includes(k)))body.append(button('前往收作業與補交',()=>{box.close();openWorkDesk()}));
    }
    for(const w of data.works){
      const controls=[];
      if(student&&w.status==='未交')controls.push(button('已補交，請確認',()=>run('makeup',{date:w.date,title:w.title})));
      line([w.date.slice(5),w.title,w.owner,student?w.status:w.done+' / '+w.total,w.returning?'返校後請洽小老師':'',w.remind?'請盡快補交':''].filter(Boolean).join(' · '),...controls);
    }
    if(!student&&data.alerts.length){
      heading('待追蹤');body.lastChild.className='brief-homework';
      for(const a of data.alerts)line((a.flag?'請留意 · ':'')+a.seat+' 號 · '+a.title+' · '+a.status+' '+a.days+' 天');
    }
  }
  function roll(){
    heading(data.teacher?'確認全班出缺席':'初點後交由教師確認');
    line('確認後午餐人數 '+data.lunch+' 人 · 橘色為待確認');
    const selects=[];
    for(const r of data.roll){
      const s=node('select','');s.setAttribute('aria-label',r.seat+' 號');
      for(const v of ['到校','請假','缺席'])s.add(new Option(v,v));
      s.value=r.value;if(r.pending)s.className='pending';
      selects.push([r.seat,s]);line(r.seat+' 號'+(r.pending?' · 待確認':''),s);
    }
    body.append(button(data.teacher?'確認並同步全班':'送出初點',()=>run('attendance',{version:data.version,values:Object.fromEntries(selects.map(([k,s])=>[k,s.value]))}),'primary'));
  }
  function teacherBrief(){
    const v=data.brief,root=node('div','','cd-brief');
    body.append(root);
    const banner=node('div','','brief-banner');
    banner.append(node('small',data.today+'　'+v.time+' 更新'),
      node('strong',v.count?'有 '+v.count+' 件事需要留意':'目前沒有需要介入的事項'),
      node('span',`同學互助 ${v.helped} 次　代理 ${v.acting} 項　交接 ${v.handoffs} 次`));
    const stats=node('div','','brief-stats');
    for(const [label,value] of [['班務完成',v.done+' / '+v.total],['今日收件',v.due?v.submitted+' / '+v.due:'無收件'],['午餐人數',data.lunch+' 人']]){
      const cell=node('div','');cell.append(node('small',label),node('b',value));stats.append(cell);
    }
    root.append(banner,stats);
    const pin=t=>button(t.since?'取消追蹤':'加入追蹤',()=>run('trackRoutine',{item:t.id,follow:!t.since,workVersion:data.workVersion}),t.since?'':'primary');
    if(v.watch.length)root.append(node('h3','班務追蹤'));
    for(const t of v.watch){
      const row=node('div','','brief-watch'),info=node('div','');
      info.append(node('b',t.label),node('small',[t.slot,t.reason,t.support?'同學支援中':'',t.since?t.since+' 起追蹤':''].filter(Boolean).join(' · ')));
      row.append(info,pin(t));root.append(row);
    }
    for(const a of v.alerts){
      const jump=()=>{
        if(['回報','收件'].includes(a.tab)){
          const target=body.querySelector(a.tab==='回報'?'.brief-reports':'.brief-candidates');
          target?.scrollIntoView({block:'center'});return;
        }
        showTaskTab(a.tab);
        if(a.label==='作業需追蹤')body.querySelector('.brief-homework')?.scrollIntoView({block:'center'});
      };
      root.append(button(a.label+'　'+a.n+' 件　›',jump,'brief-link'));
    }
    const pending=data.tasks.filter(t=>t.status==='待完成');
    const list=node('details','');
    list.append(node('summary','全部待辦班務（'+pending.length+'）'));
    for(const t of pending){
      const row=node('div','','brief-watch'),tracked=v.watch.find(p=>p.id===t.id);
      row.append(node('b',t.label),pin(tracked||t));list.append(row);
    }
    if(pending.length)root.append(list);
    root.append(button('前往班務分工與交接',()=>showTaskTab('任務')));
    const log=node('details','');
    log.append(node('summary','每日自動摘要'),node('p',v.summary));
    for(const [date,summary,previous] of v.recent){
      log.append(node('b',date),node('p',summary));
      if(previous.length)log.append(node('small','當日追蹤未完成 · '+previous.join('、')));
    }
    root.append(log);
  }
  function summary(){
    if(data.briefError)line(data.briefError);
    if(data.brief)teacherBrief();
    else legacySummary();
    heading('聯絡簿轉收件');body.lastChild.className='brief-candidates';
    intake();
  }
  function legacySummary(){
    const open=data.tasks.filter(t=>t.status==='待完成');
    const flagged=new Set(data.alerts.filter(a=>a.flag).map(a=>a.seat));
    heading('今日摘要 · '+data.today);
    if(data.service){
      const urgent=data.service.list.filter(r=>!['完成','已交接'].includes(r.status)&&(r.overdue||r.owner==='教師'));
      const count=data.council.items.filter(r=>r.status==='待審核').length;
      line('需要介入　'+urgent.length+' 件求助 · '+count+' 件待審 · '+open.filter(t=>t.owner==='待指派'||t.owner==='教師').length+' 項待分派');
      for(const r of urgent)line((r.overdue?'逾時 · ':'')+r.type+' · '+r.from+' · '+r.note,button('處理',()=>{active='自主求助';draw()}));
      line('幹部完成 '+data.tasks.filter(t=>t.duty&&t.status!=='待完成').length+' 項　已解決求助 '+data.service.list.filter(r=>r.status==='完成').length+' 件（累計）');
    }
    line('班務 '+(data.tasks.length-open.length)+' / '+data.tasks.length+'　午餐 '+data.lunch+' 人');
    line('關注 '+flagged.size+' 人　初點待確認 '+data.roll.filter(r=>r.pending).length+' 人　異常 '+data.issues.length+' 件');
    for(const w of data.works.filter(w=>w.date===data.today))line(w.title+'　'+w.done+' / '+w.total);
    for(const t of open)line('待完成 · '+t.label+' · '+t.owner);
    for(const a of data.alerts.filter(a=>a.flag))line(a.seat+' 號 · '+a.title+' · '+a.days+' 天');
  }
  function intake(){
    const selected=new Set();
    for(const w of data.candidates){
      const check=node('input','');check.type='checkbox';check.setAttribute('aria-label',w.title);
      const id=w.date+'|'+w.title;
      check.onchange=()=>check.checked?selected.add(id):selected.delete(id);
      line([w.date,w.title,w.subject,w.owner||'未指定'].filter(Boolean).join(' · '),check);
    }
    if(data.candidates.length)body.append(button('建立勾選作業',()=>selected.size&&run('accept',{choices:[...selected]}),'primary'));
    else line('目前沒有待確認的新作業。');
    heading('待處理回報');body.lastChild.className='brief-reports';
    if(!data.issues.length)line('目前沒有待處理回報。');
    for(const [time,category,note,owner,,,id] of data.issues)line([time,category,note,owner].join(' · '),button('結案',()=>run('resolve',{id})));
  }
  function support(){
    const s=data.support,area=node('div','','cd-support');
    const title=node('div','','cd-support-title');
    const intro=data.teacher?'可查看全班支援進度，必要時將工作退回原值日生。':'接手後由你回報完成，班務只計點一次。';
    title.append(node('strong',data.teacher?'值日支援管理':'我來幫忙'),node('span',s.enabled?intro:'老師已暫停自主支援'));
    area.append(title);
    const jobs=s.available.slice().sort((a,b)=>Number(b.mine)-Number(a.mine)||Number(b.status==='待支援')-Number(a.status==='待支援'));
    for(const t of jobs){
      const row=node('div','','cd-support-job'),info=node('div');
      const state=t.mine?'我已接手':t.own&&!['支援中','待支援'].includes(t.status)?'我的值日':t.status;
      info.append(node('small',[t.slot,state].filter(Boolean).join(' · ')),node('b',t.label));
      row.append(info);
      const request={item:t.id,workVersion:data.workVersion};
      if(t.mine)row.append(button('回報完成',()=>run('routine',{...request,op:'完成'}),'primary'));
      if(t.action){
        const action={offerSupport:'請同學支援',takeSupport:'我來幫忙',returnSupport:t.status==='待支援'?'取消求援':'退回工作'}[t.action];
        row.append(button(action,()=>{
          if(t.action!=='returnSupport'||confirm('確定要將「'+t.label+'」交回原值日生？'))run(t.action,request);
        },t.action==='takeSupport'?'primary':''));
      }
      area.append(row);
    }
    if(!jobs.length&&s.enabled)area.append(node('p','目前沒有可接手的值日工作。'));
    area.append(node('h3',data.teacher?'全班互助紀錄':'我的互助紀錄'));
    if(!s.history.length)area.append(node('p','目前還沒有互助紀錄。'));
    for(const r of s.history){
      const row=node('div','','cd-support-record');
      row.append(node('small',r.date.slice(5,16)),node('b',[r.label,r.helper].filter(Boolean).join(' · ')),node('span',r.status));
      area.append(row);
    }
    body.append(area);
  }
  function services(){
    const s=data.service;
    heading('自主求助與交接');
    if(data.canReport){
      line('危險或受傷請立即告知老師。一般求助會交給幹部，私人求助只交給教師。');
      const kind=node('select'),note=node('input');
      kind.ariaLabel='求助類別';note.placeholder='請簡述需要協助的事（60 字內）';note.maxLength=60;
      for(const k of [...(student?['私人']:[]),'設備','掃具','作業','班務','互助'])kind.add(new Option(k==='私人'?'私人（僅教師）':k,k));
      line('',kind,note,button('送出求助',()=>note.value.trim()&&run('ask',{category:kind.value,note:note.value}),'primary'));
    }
    for(const r of s.list){
      const act=status=>button(status,()=>{
        const note=prompt('請填寫處理進度或結果（提出者可見）');
        if(note?.trim())run('handleHelp',{id:r.id,status,note,previous:r.status});
      });
      const options=r.can&&!['完成','已交接'].includes(r.status)?[...(r.status==='待處理'?[act('處理中')]:[]),act('完成'),...(!data.teacher?[act('請教師協助')]:[])]:[];
      line([r.type,r.from,r.note,r.owner,r.status,r.overdue?'逾時':'',r.reply].filter(Boolean).join(' · '),...options);
    }
    if(!s.list.length)line('目前沒有求助或交接紀錄');
  }
  function challenge(){
    const v=data.challenge,page=node('div','','civic-page'),hero=node('div','','civic-hero');
    hero.append(node('strong','每週共同挑戰 · '+v.status),node('span',v.cast+' 人參與　最低 '+v.min+' 票'));
    page.append(hero);body.append(page);
    if(v.pick)line(v.pick[0]+'　'+v.value+' / '+v.pick[2]+'　'+(v.done?'已達標 · ':'目標 · ')+v.pick[3]);
    else line(v.voted?'已投票，開票後公布結果':'每人一票，平手依老師設定順序決定。');
    for(const [i,o] of v.options.entries()){
      const action=student&&!v.voted&&v.status==='投票中'?[button('投給這項',()=>{
        if(confirm('確定選擇「'+o[0]+'」？'))run('challengeVote',{version:v.version,choice:i});
      })]:[];
      line(o[0]+'　'+o[1]+' '+o[2]+' · '+o[3]+(v.counts?'　'+v.counts[i]+' 票':''),...action);
    }
  }
  function report(){
    heading('回報班務問題');
    line('受傷、衝突或危險請立即告知老師。請勿填寫敏感個資。');
    const kind=node('select',''),note=node('input','');
    kind.setAttribute('aria-label','回報類型');
    for(const k of ['設備','掃具','作業','班務','其他'])kind.add(new Option(k,k));
    note.placeholder='位置及情況（60 字內）';note.maxLength=60;
    line('',kind,note,button('送出回報',()=>note.value.trim()&&run('report',{category:kind.value,note:note.value}),'primary'));
  }
  function week(){
    const w=data.week;heading('共同目標 · '+w.points+' 點'+(w.goal?' / '+w.goal+' 點':''));
    if(w.goal)line('達標獎勵 · '+w.reward);
    const pct=(n,d)=>d>0?Math.round(100*n/d)+'%':'—';
    for(const [date,n,d,m,l,a,b,p,,x,y] of data.weeks.slice().reverse()){
      line(date+' 起　作業 '+pct(n,d)+'　補交 '+pct(l,m)+'　班務 '+pct(a,b)+'　幹部 '+pct(x,y)+'　'+p+' 點');
    }
    heading('本週各科完成率');
    const subjects=new Map();
    for(const [k,n,d] of data.trend){
      const [a,b]=subjects.get(k)||[0,0];subjects.set(k,[a+n,b+d]);
    }
    for(const [k,[a,b]] of subjects)line(k+' · '+pct(a,b)+'（'+a+'/'+b+'）');
    heading('近期補交');
    for(const [seat,title,d,end] of data.history.reverse())line(seat+' 號 · '+title+' · '+end+' 補交 · '+Math.max(0,(Date.parse(end)-Date.parse(d))/86400000)+' 天');
  }
  function mascotPoll(){
    const f=data.mascot,open=student&&!f.voted&&f.status==='開放';
    heading(f.round+' · '+f.status+'　'+f.cast+' / '+f.total+' 人已投');
    line('每人一票，投滿自動開票。最低 '+f.min+' 票'+(f.end?'，台北時間 '+f.end+' 截止。':'，也可由老師開票。'));
    if(f.status==='平票'||f.status==='未達門檻')line('本輪不更換吉祥物，請老師另開新輪。');
    if(f.voted&&!f.counts)line('你已完成投票，開票後公布票數。');
    const grid=node('div','','pet-ballot');
    body.append(grid);
    f.options.forEach((name,i)=>{
      const card=node('article'),icon=node('div','','pet-picture');
      icon.style.backgroundPosition='0 '+i*50+'%';
      const rank=f.unlocked.indexOf(name);
      card.append(icon,node('strong',name+(f.counts?' · '+f.counts[i]+' 票':'')),
        node('small',['揮翅送星光，雪天接雪花','陪人散步，最愛追球','陪讀、打盹，雨天找地方窩著'][i]));
      if(f.winner)card.append(node('b',name===f.winner?'班級吉祥物':rank>0?'已解鎖夥伴':
        '累積 '+f.limits[f.options.filter(n=>n!==f.winner).indexOf(name)]+' 次解鎖'));
      if(open)card.append(button('投給'+name,()=>{
        if(confirm('確定投給「'+name+'」？送出後無法改票。'))run('mascotVote',{choice:name,round:f.round});
      },'primary'));
      grid.append(card);
    });
    heading('全班已完成 '+f.achievements+' 次共同任務');
    line('當選者先加入校園，累積完成 '+f.limits.join('、')+' 次共同任務後，其餘夥伴依上方順序加入。每週任務每週可計一次。');
    if(data.teacher)line('試算表「吉祥物票選」B 欄填開放、暫停或開票，C 欄設截止時間，D 欄設最低票數，E、F 欄設解鎖次數。新輪請另加一列並填新的輪次名稱，G 至 K 欄留空。');
  }
  function flagPoll(){
    const f=data.flag,open=student&&!f.voted&&f.status==='開放';
    const page=node('div','','civic-page'),hero=node('div','','civic-hero');
    hero.append(node('strong',f.round+'　·　'+f.status),node('span',f.cast+' / '+f.total+' 人參與　最低 '+f.min+' 票'));
    const grid=node('div','','flag-grid'),preview=node('div','','flag-preview'),controls=node('div','','flag-choices');
    const canvas=node('canvas'),label=node('strong');
    canvas.width=320;canvas.height=232;
    preview.append(canvas,label,node('span','現任班旗　'+f.color+' · '+f.icon));
    grid.append(preview,controls);page.append(hero,grid);body.append(page);
    const design={color:f.color,icon:f.icon};
    function paint(){
      const g=canvas.getContext('2d');g.clearRect(0,0,320,232);
      civicArt(g,2,140,213,1,.4,4.5,design);
      label.textContent=design.color+' · '+design.icon;
    }
    paint();
    [f.colors,f.icons].forEach((choices,i)=>{
      const k=i?'icon':'color',row=node('div');
      controls.append(node('strong',i?'02　班徽圖案':'01　代表色'),row);
      choices.forEach((v,j)=>{
        const b=button(v+(f.counts?' '+f.counts[i][j]+' 票':''),()=>{
          design[k]=v;
          for(const x of row.children)x.setAttribute('aria-pressed',String(x===b));
          paint();
        });
        b.disabled=!open;b.setAttribute('aria-pressed',String(v===design[k]));
        if(!i)b.style.setProperty('--swatch',flagInk(v));
        row.append(b);
      });
    });
    controls.append(node('span',(f.end?'截止 '+f.end+'　':'')+(f.counts?'兩項分別計票，平手沿用原設計。':f.voted?'已投票，開票後公布票數。':'每人一票，代表色和圖案分別計票。')));
    if(open)controls.append(button('送出班旗選票',()=>{
      if(confirm('確定投給「'+design.color+' · '+design.icon+'」？送出後無法更改。'))run('flagVote',{round:f.round,...design});
    },'primary'));
  }
  function council(){
    const c=data.council;
    const page=node('div','','civic-page');body.append(page);
    const add=(parent,tag,text,cls='')=>{const n=node(tag,text,cls);parent.append(n);return n};
    const hero=add(page,'div','','civic-hero');
    add(hero,'strong','班級議事廳');
    add(hero,'span',c.items.filter(p=>p.status==='表決中').length+' 案表決中　·　一人一票');
    if(student&&c.enabled){
      const form=add(page,'details','','civic-form');
      add(form,'summary','＋ 提出新議題');
      const field=(label,tag='input')=>{
        const wrapper=add(form,'label',label);
        const n=add(wrapper,tag);n.maxLength=60;return n;
      };
      const cat=field('類別','select');
      c.categories.forEach(t=>cat.add(new Option(t,t)));
      const title=field('主題'),note=field('說明');
      const opts=Array.from({length:4},(_,i)=>field('選項 '+(i+1)+(i>1?'（選填）':'')));
      add(form,'small','每欄最多 60 字。避免個資，送審後由老師或指定幹部決定是否公開。');
      form.append(button('送交審核',()=>{
        const options=opts.map(o=>o.value.trim()).filter(Boolean);
        if(!title.value.trim()||!note.value.trim()||options.length<2){status.textContent='請填主題、說明及至少兩個選項';return}
        run('propose',{category:cat.value,title:title.value,note:note.value,options});
      },'primary'));
    }
    if(!c.items.length)add(page,'p','目前沒有議題。');
    const order=['待審核','表決中','待執行'];
    for(const p of [...c.items].sort((a,b)=>(order.includes(a.status)?order.indexOf(a.status):3)-(order.includes(b.status)?order.indexOf(b.status):3))){
      const card=add(page,'article','','civic-item'),meta=add(card,'div','','civic-meta');
      add(meta,'b',p.status);add(meta,'span',p.category+(p.mine?'　·　我的提案':''));
      add(card,'h3',p.title);add(card,'p',p.note);
      const live=p.status==='表決中';
      if(p.until)add(card,'small',p.cast+' / '+c.total+' 人參與　·　至少 '+p.minimum+' 票　·　'+(live?'截止 ':'原訂截止 ')+p.until.slice(0,16));
      const list=add(card,'div','','civic-options');
      p.options.forEach((option,choice)=>{
        if(live&&student&&!p.voted){
          list.append(button(option,()=>{
            if(confirm('投給「'+option+'」？送出後無法更改。'))run('castProposal',{id:p.id,choice,version:p.version});
          }));
        }else{
          const row=add(list,'div',option,p.result===option?'winner':'');
          if(p.counts)add(row,'b',p.counts[choice]+' 票');
        }
      });
      if(live)add(card,'p',(p.voted?'已投票，':'')+'開票後公布各選項票數。');
      if(p.result)add(card,'strong','班級決議　'+p.result);
      if(p.comment)add(card,'p','處理紀錄　'+p.comment);
      const noteAction=(op,label,placeholder)=>{
        const n=add(card,'input');n.maxLength=60;n.placeholder=placeholder;n.setAttribute('aria-label',placeholder);
        card.append(button(label,()=>{
          if(!n.value.trim()){status.textContent=placeholder;return}
          run(op,{id:p.id,approve:false,note:n.value});
        }));
      };
      if(c.review&&p.status==='待審核'){
        card.append(button('核准並開放表決',()=>run('reviewProposal',{id:p.id,approve:true}),'primary'));
        noteAction('reviewProposal','退回提案','請填寫退回原因');
      }
      if(c.review&&live)card.append(button('提前開票',()=>{if(confirm('確定結束表決並開票？'))run('closeProposal',{id:p.id})},'primary'));
      if(c.execute&&p.status==='待執行')noteAction('finishProposal','完成結案','請填寫執行結果');
    }
  }
  function officerHome(){
    const c=data.council,can=k=>c.rights.includes(k);
    const jobs=data.tasks.filter(t=>t.status==='待完成'||t.status==='已完成'&&t.review!=='自主');
    const review=c.items.filter(p=>c.review&&p.status==='待審核');
    const execution=c.items.filter(p=>c.execute&&p.status==='待執行');
    const page=node('div','','civic-page');body.append(page);
    const hero=node('div','','civic-hero');hero.append(node('strong',data.role),node('span',data.today+'　工作中心'));page.append(hero);
    const rights=[...c.rights,...(c.review?['議案審核']:[]),...(c.execute?['執行結案']:[]),...(data.roll?['點名']:[])];
    const tags=node('div','','civic-meta');rights.forEach(t=>tags.append(node('b',t)));page.append(tags);
    const grid=node('div','','civic-grid');page.append(grid);
    const go=tab=>()=>{active=tab;draw()};
    const jump=id=>()=>{box.close();document.getElementById(id).click()};
    const card=(title,hint,fn)=>{
      const b=button('',fn);b.append(node('strong',title),node('span',hint));grid.append(b);
    };
    if(data.service){
      if(data.teacher)card('教師摘要','優先查看需要協助的事項',go('摘要'));
      if(data.service.acting.length)card('今日代理',data.service.acting.join('、'),go('任務'));
      card('求助與交接',data.service.list.filter(r=>r.status!=='完成').length+' 件紀錄',go('自主求助'));
    }
    card('今日工作',jobs.length+' 項待辦或待確認',go('任務'));
    card('議事廳',review.length+' 待審　'+execution.length+' 待執行',go('班級提案'));
    if(data.roll)card('出缺席','確認學生到班情形',go('點名'));
    if(can('調課')||can('修正課表'))card('課表管理','調整本週課程',jump('scheduleCard'));
    if(can('輪值'))card('值日管理','安排順延或代班',jump('dutyCard'));
    if(can('收作業')||can('補交'))card('作業追蹤',data.works.length+' 份作業　'+data.alerts.length+' 筆提醒',()=>{box.close();openWorkDesk()});
    if(data.canReport)card('異常回報','回報設備與班務問題',go('回報'));
    for(const p of [...review,...execution])page.append(button(p.status+'　'+p.title,go('班級提案')));
    for(const job of jobs)page.append(button(job.status+'　'+job.label,go('任務')));
  }
  function draw(){
    nav.replaceChildren();body.replaceChildren();
    const tabs=[['摘要',data.teacher&&summary],['任務',tasks],['點名',data.roll&&roll],['回報',data.canReport&&report],['週報',data.teacher&&week]].filter(t=>t[1]);
    if(student&&data.avatar&&window.SkyCampus)tabs.splice(1,0,['我的造型',()=>SkyCampus.editor(body,data.avatar,(look,preference)=>run('avatar',{look,preference}),data.preference)]);
    if(student&&data.vote&&window.SkyCampus){
      tabs.splice(1,0,['建設投票',()=>SkyCampus.ballotView(body,data.vote,
        choice=>run('vote',{choice,version:data.vote.version}),()=>{
          fromConstruction=true;
          showTaskTab('任務');
        })]);
    }
    if(student&&data.life&&window.SkyCampus?.lifePanel)tabs.splice(1,0,['我的校園生活',()=>SkyCampus.lifePanel(body,data,run,()=>box.close())]);
    if(data.council){
      if(!student)tabs.unshift(['工作中心',officerHome]);
      tabs.splice(1,0,['班級提案',council]);
    }
    if(data.mascot)tabs.splice(2,0,['吉祥物票選',mascotPoll]);
    if(data.flag)tabs.splice(2,0,['班旗票選',flagPoll]);
    if(data.service)tabs.splice(1,0,['自主求助',services]);
    if(data.support)tabs.splice(1,0,['我來幫忙',support]);
    if(data.challenge)tabs.splice(2,0,['每週挑戰',challenge]);
    const home=tabs[0][0];
    if(data.hub&&typeof renderClassHub==='function'){
      const go=k=>showTaskTab(k);
      if(data.teacher&&data.hub.studentCenter)tabs.push(['學生管理中心',()=>StudentCenter.open(body,async extra=>{
        if(!box.open||!data?.teacher)throw Error('請重新登入');
        idle();
        const response=await callGAS('studentCenter',{...auth,...extra});
        if(response?.success&&response.version&&box.open){
          data.hub.seats=response.rows.filter(r=>!r.inactive&&r.name).map(r=>r.id);
          if(extra.cmd!=='read')dirty=true;
        }
        return response;
      })]);
      const names=[...(data.teacher?['管理中心']:[]),...(data.hub.partial?[]:['班級議會','自治專案','成長故事'])];
      tabs.unshift(...names.map(name=>[name,()=>renderClassHub({name,data,body,box,run,go,node,button})]));
    }
    if(!tabs.some(t=>t[0]===active))active=data.teacher&&data.service?'摘要':home;
    for(const [label,show] of tabs){
      nav.append(button(label,()=>{active=label;draw()},label===active?'primary':''));
      if(label===active)show();
    }
    if(data.tasksOnly)for(const label of ['自主求助','班級提案'])
      nav.append(button(label,()=>run('read',{},label)));
    if(data.quick)for(const label of deferred){
      if(!student&&['我的造型','我的校園生活','建設投票'].includes(label))continue;
      if(student&&!data.todayWork&&['我的造型','我的校園生活','建設投票','吉祥物票選','班旗票選'].includes(label))continue;
      nav.append(button(label,()=>showTaskTab(label)));
    }
    nav.append(button('更新',()=>run()));
    box.classList.toggle('v4-open',!!data.hub);
    if(data.hub)nav.querySelector('.primary')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  async function run(op='read',extra={},loadTab=''){
    if(busy)return;
    const focused=box.querySelector('button:focus');
    const trigger=focused&&!focused.childElementCount?focused:null;
    const label=trigger?.textContent;
    if(trigger)trigger.textContent=op==='routine'?'回報中…':!data?'登入中…':'同步中…';
    busy=true;form.inert=nav.inert=body.inert=true;
    status.textContent=loadTab?'載入'+loadTab+'…':!data?'身分確認中…':op==='routine'?'正在寫入班務，請勿重複送出…':'同步中…';
    status.setAttribute('aria-live','polite');
    box.setAttribute('aria-busy','true');
    try{
      const day=data?.today;
      const combined=op==='routine'&&data?.canReportRoutine;
      const quickRead=op==='read'&&!loadTab&&!fromConstruction&&(!data||data.quick)&&
        ['','任務','摘要','管理中心','我來幫忙','工作中心'].includes(active);
      const loadWork=student&&data?.tasksOnly&&loadTab==='任務';
      const quick=!!(quickRead||loadWork||student&&data?.quick&&(combined||['offerSupport','takeSupport','returnSupport'].includes(op)));
      if(op==='routine'&&!combined){
        const r=await callGAS('changeRoutine',{...auth,...extra,day});
        if(!r?.success)throw Error(r?.error||'未能完成');
        if(!box.open)return;
      }
      const deskRead=sections(),boardRead=combined&&window.boardSections?.();
      const request=()=>callGAS('campusDesk',{...auth,day,quick,
        tasksOnly:!!(student&&quick&&!loadWork&&(op==='read'||combined)&&window.settleRoutineBoard),
        deskVersions:op==='read'?deskRead.versions:undefined,boardVersions:boardRead?.versions,
        expandDesk:!!data?.quick&&!quick,...(combined?
        {...extra,operation:extra.op,op:'reportRoutine',withBoard:!!window.acceptRoutineBoard}:op==='routine'?{}:{op,...extra})});
      let result;
      try{result=await request()}catch(e){result={success:false,error:e.message}}
      if(op==='read'&&!result?.success&&/鎖定逾時|lock timeout|timed out waiting for lock/i.test(result?.error)){
        status.textContent='班務同步中，稍後自動重試一次…';
        await new Promise(resolve=>setTimeout(resolve,1800));
        if(!box.open)return;
        result=await request();
      }
      // The desk may have closed while the write was in flight.
      const settling=combined&&result?.success&&result.settleRoutine===true;
      if(settling)window.settleRoutineBoard(result.routinePatch);
      if(!box.open)return;
      if(!result?.success)throw Error(result?.error||'請先更新班級程式');
      if(op==='read')result=deskRead.apply(result);
      if(result.board&&boardRead)result.board=boardRead.apply(result.board);
      if(result.receipt){
        if(!combined||!student||!data.quick||result.today!==day)throw Error('請更新今日任務');
        const duties=result.duties.map(t=>({...t,personal:false}));
        result={...data,...result,tasks:[...duties,...data.tasks.filter(t=>t.personal)]};
      }
      const dirtyBefore=dirty;
      if(op!=='read'&&!settling&&!(op==='v4'&&extra.cmd==='edit'))dirty=true;
      lastRead=Date.now();
      if(combined&&result.board&&window.acceptRoutineBoard?.(result.board)&&!dirtyBefore)dirty=false;
      delete result.board;
      delete result.routinePatch;
      delete result.settleRoutine;
      if(!result.hub&&data?.hub&&!data.hub.partial)result.hub=data.hub;
      form.hidden=true;data=result;
      if(student&&data.life)window.SkyCampus?.updateLife?.(data);
      status.textContent=data.role+'　'+(op==='read'?'已更新':window.inV4Trial?'試用班已同步':'已同步至試算表');
      if(student&&data.vote&&op==='personal')status.textContent+=' · 已打卡，不增加建設點數';
      if(student&&op==='routine'&&extra.op==='完成'){
        const rate=(data.todayWork||data.vote?.todayWork)?.rate;
        const done=data.tasks.some(t=>t.id===extra.item&&!t.personal&&t.status!=='待完成')||
          active==='我來幫忙'&&data.support?.history.some(r=>r.mine&&r.item===extra.item&&r.date.startsWith(data.today)&&r.status==='完成');
        if(done&&Number.isSafeInteger(rate)&&rate>=0)
          status.textContent+=rate?' · 這項值日為全班增加 '+rate+' 點':' · 今天不加點';
      }
      if(op==='passTask')active='自主求助';
      if(loadTab)active=loadTab;
      draw();if(loadTab||op==='v4'||op==='trackRoutine'||student&&(data.quick||data.vote)&&['routine','personal'].includes(op))box.scrollTop=0;
      if(loadTab&&active!==loadTab)status.textContent='本班尚未開放'+loadTab;
    }catch(e){status.textContent=e.message+(op==='routine'?'，請按更新核對後再操作。':'');if(!data)auth={}}
    finally{
      if(trigger?.isConnected)trigger.textContent=label;
      busy=false;box.removeAttribute('aria-busy');form.inert=nav.inert=body.inert=false;
    }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    auth=student?{mode:'student',seatNo:form.seat.value,pwd:form.secret.value}:{pass:form.secret.value};
    form.secret.value='';run();
  };
  box.showModal();idle();
}

let campusSelection='',campusAudio;
const campusPlayed=new Set();
document.addEventListener('pointerdown',()=>{
  if(window.AudioContext&&document.getElementById('campusBar')?.offsetParent){
    campusAudio??=new AudioContext();
    if(campusAudio.state==='suspended')campusAudio.resume().catch(()=>{});
  }
});
function campusTick(state,moment,seconds){
  const c=state.campus,bar=document.getElementById('campusBar');
  if(!bar||!c)return;
  const {current,next,name}=moment;
  const min=seconds/60;
  const warning=state.routine.slots.flatMap(slot=>c.reminders.filter(r=>
    [slot.name,slot.subject].includes(r.name)&&min<slot.start&&min>=slot.start-r.min
  ).map(r=>({...r,start:slot.start})))[0];
  const scene=current?.scene||name;
  const quiet=/午休/.test(scene);
  const leaving=/放學/.test(scene)||state.routine.slots.some(s=>/放學/.test(s.scene||s.name)&&s.start-min<=c.lead&&min<s.start);
  const auto=leaving?'放學':quiet?'午休':/午餐|打掃/.test(scene)?'值日':/晨|到校|自習/.test(scene)?'收件':'課前';
  const selected=campusSelection||(c.auto?auto:'收件');
  const summary=group=>state.routine.items.filter(t=>t.group===group&&t.status==='待完成').map(t=>t.label+' '+t.owner).join('、');
  const lines={
    '收件':c.progress.map(w=>w.title+' '+w.done+'/'+w.total).join('　')||'今天沒有收件項目',
    '課前':next?[next.name,next.subject,next.note].filter(Boolean).join(' · '):'請確認今日任務',
    '值日':(/午餐/.test(scene)?'用餐 '+c.lunch+' 人　':'')+(summary('值日')||'目前無待辦值日工作'),
    '午休':'安靜休息，提示音暫停',
    '放學':(summary('放學')||'檢核完成')+'　明天：'+(c.tomorrow.join('、')||'尚無提醒'),
    '成長':c.goal?'本週 '+c.points+' / '+c.goal+' 點　'+(c.points>=c.goal?'達標！':'目標 · ')+c.reward:'共同目標已關閉'
  };
  bar.dataset.quiet=String(quiet);
  document.getElementById('campusScene').textContent=warning&&!quiet&&!campusSelection?
    warning.name+' · '+warning.note:lines[selected];
  if(warning&&warning.bell&&c.sound&&!quiet&&campusAudio?.state==='running'){
    const key=state.today+'-'+warning.start;
    if(campusPlayed.has(key))return;
    campusPlayed.add(key);
    [523,659,784].forEach((hz,i)=>{
      const osc=campusAudio.createOscillator(),gain=campusAudio.createGain(),t=campusAudio.currentTime+i*.16;
      osc.frequency.value=hz;gain.gain.setValueAtTime(.055,t);gain.gain.exponentialRampToValueAtTime(.001,t+.5);
      osc.connect(gain).connect(campusAudio.destination);osc.start(t);osc.stop(t+.51);
    });
  }
}
