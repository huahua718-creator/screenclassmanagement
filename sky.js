// Coordinates are in the 1536 x 1024 illustration. Walk inside the plaza only.
function skyClassTime(slot){
  return !!slot&&(slot.period||/上課|午休|自習|考試|測驗/.test((slot.name||'')+(slot.scene||'')));
}
function skyDestination(random=Math.random){
  const x=368+random()*792;
  const top=560+Math.abs(x-805)*.14;
  const bottom=810-Math.abs(x-740)*.21;
  return {x,y:top+random()*(bottom-top)};
}

function createSkyCampus(){
  const el=id=>document.getElementById(id), root=el('skyHome'),map=el('skyActors'),ctx=map.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduce.matches,simple=false,frame=0,last=0,actors=[],model,shown='',world,oldSlot,animTime=0;
  const colors=['#29243a','#774237','#dc8836','#385d88','#9b548e','#acbad4'];
  const skins=['#ffe1bf','#f7bc91','#ce885a','#955139'];
  const shirts=['#fffdf6','#244180','#007a78','#dd5b57','#e4ac45','#7757b8'];
  const ink='#1d2546';
  function avatar(g,look,x,y,size,walk,face){
    const [cut,hair,tone,coat,extra]=look,h=colors[hair],s=skins[tone],u=shirts[coat];
    g.save();g.translate(Math.round(x),Math.round(y));g.scale(face*size,size);
    const r=(x,y,w,t,c)=>{g.fillStyle=c;g.fillRect(x,y,w,t)};
    const box=(x,y,w,t,c)=>{r(x,y,w,t,ink);r(x+1,y+1,w-2,t-2,c)};
    // Feet, moving arms and a swinging satchel.
    const stride=Math.round(2*Math.sin(walk));
    for(const side of [-1,1]){
      const foot=side*(2+stride),lift=side*stride>0?1:0;
      box(foot-2,-9,4,8-lift,'#40547a');
      box(foot-2,-3-lift,5,3,'#f9faf9');
    }
    g.translate(0,Math.abs(stride)===2?-1:0);
    if(cut===2)box(-8,-25,14,16,h);
    box(-8,-17,6,10,'#ad7148');
    for(const side of [-1,1]){
      const arm=side*5-stride;
      box(arm-2,-15,4,8,u);r(arm-1,-9,2,2,s);
    }
    box(-5,-17,11,11,u);r(-4,-8,9,1,'#324269');
    r(-3,-15,2,7,'#59627b');r(0,-15,3,2,'white');r(1,-14,1,4,'#db3f55');
    // Layered pixel hair, face and highlights.
    box(-7,-28,15,13,h);box(-5,-25,13,11,s);
    r(-6,-29,11,2,ink);r(-4,-30,8,2,ink);r(-5,-28,10,3,h);
    r(-8,-25,2,6,ink);r(-7,-25,3,6,h);
    r(6,-26,3,4,ink);r(6,-26,2,3,h);
    r(-6,-24,2,6,h);r(-5,-26,12,4,h);r(-4,-23,3,3,h);
    r(-4,-18,2,2,s);r(-2,-21,2,3,ink);r(5,-21,2,3,ink);
    r(-2,-21,1,1,'white');r(5,-21,1,1,'white');
    r(2,-17,2,1,'#994650');r(-3,-18,2,1,'#e48673');
    if(cut===0){r(-6,-29,4,3,h);r(-2,-30,5,4,h);r(2,-23,2,3,h);r(-5,-31,2,4,h);r(4,-29,3,4,h)}
    if(cut===1){box(-11,-26,6,9,h);r(-9,-25,2,3,'#ff956d');r(-4,-28,9,3,h)}
    if(cut===2){r(-7,-24,3,11,h);r(7,-24,2,9,h);r(2,-23,4,2,h)}
    if(cut===3){box(-8,-26,16,5,h);r(0,-24,2,4,h);r(-6,-23,2,8,h)}
    r(-4,-26,5,1,'#ffffff55');r(-5,-25,2,1,'#ffffff55');
    if(extra===1){for(const x of [-4,3]){r(x,-22,5,1,ink);r(x,-18,5,1,ink);r(x,-22,1,4,ink);r(x+4,-22,1,4,ink)}r(0,-21,4,1,ink)}
    if(extra===2){box(-7,-29,14,6,'#2875a9');r(-4,-25,15,2,'#19406d');r(2,-28,2,2,'#fff')}
    if(extra===3){r(-6,-29,12,2,ink);r(-7,-27,2,7,ink);box(-8,-22,5,6,'#60d7cc');r(8,-21,2,4,ink)}
    if(extra===4){r(-6,-25,5,2,'#fa6487');r(-4,-26,2,4,'#ffdc5a')}
    g.restore();
  }
  function editor(body,values,save){
    const look=values.slice(),area=document.createElement('div');
    area.id='skyEditor';
    const preview=document.createElement('canvas');preview.width=160;preview.height=208;
    const options=document.createElement('div');
    area.append(preview,options);body.append(area);
    const redraw=()=>{
      const g=preview.getContext('2d');g.clearRect(0,0,160,208);
      avatar(g,look,80,196,6,0,1);
    };
    const fields=[
      ['髮型','短髮','馬尾','長髮','齊瀏海'],['髮色','黑','栗棕','琥珀','靛藍','莓紫','銀灰'],
      ['膚色','淺杏','暖杏','小麥','深棕'],['服裝','白襯衫','海軍藍','湖水綠','珊瑚紅','蜂蜜黃','薰衣草'],
      ['配件','無','眼鏡','棒球帽','耳機','髮夾']
    ];
    fields.forEach(([label,...names],i)=>{
      const row=document.createElement('label'),select=document.createElement('select');
      names.forEach((name,n)=>select.add(new Option(name,String(n))));
      select.value=String(look[i]);select.onchange=()=>{look[i]=Number(select.value);redraw()};
      row.append(label,select);options.append(row);
    });
    const button=document.createElement('button');button.className='primary';button.textContent='儲存造型';
    button.onclick=()=>save(look.slice());options.append(button);redraw();
  }
  // Draw each building on its own plot with crisp stepped roof edges.
  function building(g,id,x,y){
    g.save();g.translate(x,y);g.scale(4,4);
    const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const roof=['#b33748','#107785','#414f95'][id];
    r(-29,-3,60,6,'#34306455');r(-24,-6,48,6,'#453a55');r(-24,-6,48,3,'#fff1c5');
    r(-19,-30,38,24,ink);r(-17,-29,34,22,id?'#ffebbd':'#914854');
    for(let i=-16;i<=14;i+=8){
      r(i,-26,7,16,ink);r(i+1,-25,5,13,'#2683a7');r(i+1,-25,5,4,'#7cecfa');r(i+1,-18,5,1,'#ffe3a2');
      if(id===1)for(let j=0;j<3;j++)r(i+1+j*2,-16-j,1,4+j,['#ffb744','#f86843','#97d26d'][j]);
    }
    r(-4,-23,8,17,'#34243c');r(-3,-22,6,15,'#995238');r(1,-15,1,2,'#fff49e');
    for(let i=12;i>=0;i--){
      const w=id===2?Math.round(Math.sqrt(169-i*i)*1.65):25-i*(id?1:1.65);
      const width=Math.round(w);
      r(-width-1,-28-i,width*2+2,2,ink);r(-width,-28-i,width*2,1,i%4===0?ink:roof);
      r(-width,-28-i,Math.ceil(width*.5),1,'#ffffff52');
    }
    r(-25,-28,50,2,ink);r(-23,-28,46,1,'#ffbf58');
    if(id===0){
      r(-1,-47,2,8,ink);r(-2,-46,4,3,'#ffca56');
      for(const side of [-18,15]){r(side,-26,4,6,'#ff6050');r(side+1,-26,1,6,'#fff3ba')}
    }else if(id===1){
      r(-8,-31,16,7,ink);r(-6,-30,6,4,'#fffed1');r(1,-30,6,4,'#ffe299');
    }else{
      for(let i=0;i<10;i++)r(i*2-2,-37-i,6,5,i>6?ink:'#bfe8ff');
      r(17,-48,5,8,ink);r(19,-47,2,6,'#7ff6ff');
    }
    g.restore();
  }
  function spaced(others){
    let best,score=-1;
    for(let i=0;i<40;i++){
      const p=skyDestination();
      const distance=Math.min(...others.map(a=>Math.hypot(a.x-p.x,(a.y-p.y)*.78)));
      if(distance>score){best=p;score=distance}
      if(score>98)break;
    }
    return best;
  }
  function render(dt){
    animTime+=dt;
    ctx.clearRect(0,0,map.width,map.height);
    for(const b of world.buildings)if(b.date){
      const [x,y]=[[242,653],[1288,638],[1280,300]][b.id];
      if(b.id===2){ctx.fillStyle='#367b53';ctx.fillRect(x-92,y-9,184,15);ctx.fillStyle='#635371';for(let k=0;k<8;k++)ctx.fillRect(x-86+k*10,y+6+k*6,172-k*20,7)}
      building(ctx,b.id,x,y);
    }
    for(const a of actors){
      a.wait-=dt;
      if(a.wait>0)continue;
      const dx=a.to.x-a.x,dy=a.to.y-a.y,d=Math.hypot(dx,dy);
      if(d<3){a.wait=1+Math.random()*5;a.to=spaced(actors);a.walk=0;continue}
      a.face=dx<0?-1:1;
      const step=Math.min(d,a.speed*dt);
      a.x+=dx/d*step;a.y+=dy/d*step;a.walk+=step*.13;
    }
    // Space out students as they cross the courtyard, respecting the cliff edges.
    for(let i=0;i<actors.length;i++)for(let j=0;j<i;j++){
      const a=actors[i],b=actors[j],dx=a.x-b.x,dy=a.y-b.y;
      const dist=Math.hypot(dx,dy*.7),gap=actors.length>20?53:70;
      if(dist>=gap)continue;
      const push=Math.min(32*dt,(gap-dist)/2)/Math.max(1,dist);
      for(const [actor,sign] of [[a,1],[b,-1]]){
        actor.x=Math.min(1160,Math.max(368,actor.x+sign*push*dx));
        const top=560+Math.abs(actor.x-805)*.14,bottom=810-Math.abs(actor.x-740)*.21;
        actor.y=Math.max(top,Math.min(bottom,actor.y+sign*push*dy));
      }
    }
    for(const a of actors.slice().sort((a,b)=>a.y-b.y)){
      const size=(2.6+(a.y-520)/180)*(actors.length>20?.78:1);
      ctx.fillStyle='#34274a4d';ctx.beginPath();ctx.ellipse(a.x,a.y,6*size,1.5*size,0,0,7);ctx.fill();
      avatar(ctx,a.look,a.x,a.y,size,a.walk,a.face);
    }
    for(let i=0;i<34;i++){
      const t=animTime*(.5+(i%4)*.12)+i*9;
      const x=(i*113+40*t+Math.sin(t)*30)%1536,y=(i*277+58*t)%1024;
      ctx.fillStyle=i%2?'#ffb5d9de':'#ffecf8eb';ctx.fillRect(x,y,8,5);ctx.fillRect(x+4,y+4,4,3);
    }
  }
  function loop(now){
    frame=0;
    if(paused||root.hidden||document.hidden||!root.offsetWidth){last=0;return}
    if(now-last>40){render(Math.min(.1,(now-last)/1000));last=now}
    frame=requestAnimationFrame(loop);
  }
  function motion(){
    el('skyMotion').textContent=paused?'▶':'Ⅱ';
    el('skyMotion').setAttribute('aria-label',paused?'播放校園動畫':'暫停校園動畫');
    if(!paused&&!frame&&!root.hidden)frame=requestAnimationFrame(loop);
  }
  el('skyMotion').onclick=()=>{paused=!paused;motion()};
  function show(value){
    root.hidden=!value;
    el('mainScreen').classList.toggle('sky-on',value);
    if(!value&&frame){cancelAnimationFrame(frame);last=frame=0}
    motion();
  }
  function hide(){show(false);el('skyReturn').hidden=true;if(el('skyDialog').open)el('skyDialog').close()}
  el('skySimple').onclick=()=>{simple=true;show(false)};
  el('skyReturn').onclick=()=>{simple=false;show(true)};
  const click=id=>()=>el(id).click();
  el('skyMe').onclick=click('myCampus');el('skyDesk').onclick=()=>campusDesk();
  el('skyCollect').onclick=click('workDesk');el('skyPlan').onclick=click('scheduleCard');
  el('skyDuty').onclick=click('dutyCard');el('skyNotices').onclick=()=>openReminders();
  el('skyWrite').onclick=()=>showWritingBoard(true);el('skyWork').onclick=click('workDesk');
  el('skyPeriod').onclick=click('livePeriod');
  function dialog(title,choices){
    const d=el('skyDialog'),s=d.querySelector('section');
    d.querySelector('b').textContent=title;s.replaceChildren();
    for(const [label,fn] of choices){
      const row=document.createElement(fn?'button':'p');row.textContent=label;
      if(fn)row.onclick=()=>{d.close();fn()};s.append(row);
    }
    d.showModal();
  }
  el('skyMore').onclick=()=>dialog('工具箱',[
    ['倒數計時',openCountdownTool],['碼表',openStopwatchTool],['課堂抽籤',openLotteryTool],
    ['座位表',openSeating],['班級提醒',openReminders],['今日作息',click('livePeriod')],
    ['值日輪值',click('dutyCard')],['更新資料',click('homeRefresh')],
    ...Array.from(el('workTabs').children,b=>[b.textContent,()=>b.click()])]);
  el('skyBuild').onclick=()=>dialog('校園建設 · '+world.points+' 點',[
    ['完成班務可累積全班建設點數，達標即自動落成。'],
    ...world.buildings.map(b=>[b.name+'　'+(b.date?b.date+' 已落成':'還差 '+(b.cost-world.points)+' 點')])]);
  function populate(state){
    model=state;world=state.sky;
    const key=JSON.stringify(world.avatars);
    if(key!==shown){
      actors=[];
      world.avatars.forEach((look,i)=>actors.push({...spaced(actors),look,to:skyDestination(),walk:0,speed:32+i%6*5,face:i%2?1:-1,wait:i%3}));
      shown=key;
    }
    render(0);
    el('skyClass').textContent=world.title;
    const next=world.buildings.find(b=>!b.date);
    el('skyMeter').max=next?.cost||1;el('skyMeter').value=next?world.points:1;
    el('skyTarget').textContent=next?'共同建設 · '+next.name+'　'+world.points+' / '+next.cost:'全校落成 · '+world.points+' 點';
    const team=el('skyTeam'),duty=state.days.find(d=>d.date===state.today)?.assigned||[];
    team.replaceChildren();
    if(!duty.length)team.textContent='今天免輪值';
    duty.forEach((label,i)=>{
      const card=document.createElement('span'),look=world.team?.[i];
      if(look){
        const portrait=document.createElement('canvas');portrait.width=92;portrait.height=84;
        avatar(portrait.getContext('2d'),look,46,129,4,0,1);
        card.append(portrait);
      }
      card.append(label);team.append(card);
    });
    const progress=el('skyProgress');progress.replaceChildren();
    for(const w of state.campus.progress){
      const row=document.createElement('span'),meter=document.createElement('progress');
      meter.max=Math.max(1,w.total);meter.value=w.done;row.append(w.title,meter,w.done+'/'+w.total);progress.append(row);
    }
    if(!progress.childElementCount)progress.textContent='今天沒有收件項目';
  }
  function tick(state,current,next,time,failed){
    if(!state.sky||!state.campus||failed||state.routine.errors.length||skyClassTime(current)){hide();oldSlot=null;return}
    const slot=state.today+'-'+(current?.start??next?.start??'end');
    if(slot!==oldSlot){simple=false;oldSlot=slot}
    el('skyReturn').hidden=false;
    if(model!==state)populate(state);
    show(!simple);
    el('skyTime').textContent=time.slice(0,5);
    el('skyDate').textContent=state.today.slice(5).replace('-',' / ')+'　'+el('homeDay').textContent;
    const hint=state.campus.reminders.find(r=>next&&[next.name,next.subject].includes(r.name))?.note;
    el('skyPeriod').textContent=[current?.name||(next?'下課時間':'自由時間'),next&&'下一節 '+(next.subject||next.name)].filter(Boolean).join(' · ')+((hint||next?.note)?'\n'+(hint||next.note):'');
    const note=el('homeTasks').querySelector('p')?.lastChild?.textContent||el('homeTasks').textContent;
    el('skyNote').textContent=note;
  }
  return {tick,hide,editor};
}
if(typeof document!=='undefined')window.SkyCampus=createSkyCampus();
