// Coordinates are in the 1536 x 1024 illustration. Walk inside the plaza only.
function skyClassTime(slot){
  return !!slot&&(slot.period||/上課|午休|自習|考試|測驗/.test((slot.name||'')+(slot.scene||'')));
}
// World coordinates in the original 1536 × 1024 background. A zone reserves
// both the feet of its occupants and the vertical space above them.
function skyPlaces(count,built=[]){
  const garden=built.includes(0),library=built.includes(1);
  const places=[];
  function put(kind,x,y,face=1,range=0,station){
    places.push({kind,x,y,face,range,station,phase:places.length*2.39996});
  }
  function pair(kind,x,y,gap=78,station){
    put(kind,x,y,1,0,station);put(kind,x+gap,y+3,-1,0,station);
  }
  // Small classes get a walking route first, then complete activity groups.
  put('walk',682,606,1,35);
  pair('talk',421,571,78,'friends');
  pair('read',454,751,95);
  if(count>=9){
    put('ball',1116,475,1,20);put('ball',1195,450,1,16);
    put('ball',1278,513,1,22);put('ball',1379,477,-1,19);
  }
  pair('talk',729,485);
  places.slice(-2).forEach((p,i)=>p.pair=i);
  pair('read',garden?301:152,garden?703:662,84);
  pair('talk',729,808,90);
  places.slice(-2).forEach(p=>p.gardenSeat=true);
  pair('talk',1113,706,78,'photo');
  put('walk',938,507,1,30);
  put('walk',library?1121:1162,589,-1,library?19:50);
  put('walk',978,778,1,8,'rope');
  put('walk',571,635,-1,20);
  put('walk',945,650,1,31);
  places.at(-1).gardenWalk=true;
  put('walk',garden?356:339,garden?582:612,1,garden?12:29);
  put('walk',1054,693,1,7);
  put('walk',849,598,-1,18);
  put('walk',library?1021:1346,library?507:630,-1,library?10:40);
  put('walk',769,616,-1,10);
  put('walk',581,518,1,19);
  put('walk',garden?899:348,garden?784:735,-1,garden?12:28);
  put('walk',628,777,-1,19,'shuttle');
  // For larger rosters add short paths in the largest remaining gaps.
  for(let j=places.length;j<count;j++){
    let best=-1,point;
    for(let x=346;x<1200;x+=28)for(let y=550;y<811;y+=24){
      if(y>817-Math.abs(740-x)*.22||y<537+Math.abs(x-770)*.09)continue;
      let near=Infinity;
      for(const p of places){
        const dx=Math.max(0,Math.abs(p.x-x)-p.range),dy=(p.y-y)*.8;
        near=Math.min(near,dx*dx+dy*dy);
      }
      if(near>best){best=near;point=[x,y]}
    }
    put('walk',...point,1,Math.min(12,Math.sqrt(best)/6));
  }
  const roster=places.slice(0,count);
  const last=roster.at(-1);
  if(last?.kind==='talk'&&last.face===1)Object.assign(last,{kind:'walk',range:18});
  return roster;
}
function skyPose(p,t,count){
  const {kind,phase,range}=p;
  const speed=kind==='ball'?1.48:Math.min(1,40/Math.max(30,range));
  const angle=t*speed+phase;
  // Linger at the ends of each walk instead of reversing mid-stride.
  const stop=kind==='walk'?1.23:1;
  const wave=Math.max(-1,Math.min(1,Math.sin(angle)*stop));
  const velocity=Math.abs(wave)===1?0:Math.cos(angle);
  const walking=kind==='walk';
  const x=p.x+range*wave,y=p.y+(range?Math.sin(phase+t*speed*2)*(velocity===0?2:6):0);
  const size=(1.48+(y-415)*.00145)*Math.min(1,Math.sqrt(32/count));
  const face=walking&&range?(Math.cos(angle)>0?1:-1):p.face;
  const step=range?Math.round(3*Math.sin((x-p.x)*.19)*Math.min(1,Math.abs(velocity)*1.7)):0;
  const blink=(t+phase)%4.3<.13;
  const dx=walking&&range?range*velocity*stop:0;
  const dy=dx?12*Math.cos(phase+t*speed*2):0;
  return {x,y,size,face,kind,step,blink,dx,dy,beat:Math.floor(t*1.5+phase)%4};
}
// Closed play: two dribbles, pass, jump shot, bounce, rebound and return.
function skyBall(players,t){
  if(players.length!==4)return null;
  const u=t%9,hoop={x:1347,y:347};
  const hand=(i,h=30)=>({x:players[i].x+players[i].face*13*players[i].size,y:players[i].y-h*players[i].size});
  function arc(a,b,k,height){
    return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k-4*k*(1-k)*height};
  }
  function dribble(i,k){
    const a=hand(i);a.y+=(30*players[i].size-11)*(1-Math.abs(1-2*(k%1))**2);
    return a;
  }
  if(u<2)return dribble(0,u*1.5);
  if(u<2.8)return arc(hand(0),hand(2),(u-2)/.8,17);
  if(u<4.3)return dribble(2,(u-2.8)*2/1.5);
  if(u<4.6)return arc(hand(2),hand(2,56),(u-4.3)/.3,0);
  if(u<5.8)return arc(hand(2,56),hoop,(u-4.6)/1.2,96);
  const bounce={x:1354,y:439};
  if(u<6.24)return arc(hoop,bounce,(u-5.8)/.44,18);
  if(u<6.8)return arc(bounce,hand(3),(u-6.24)/.56,28);
  if(u<7.8)return arc(hand(3),hand(1),u-6.8,32);
  return arc(hand(1),hand(0),(u-7.8)/1.2,28);
}
const skyPlots=[[242,653],[1288,638],[1280,300]];

function skyDailyGoal(work,remaining){
  if(!work||!Number.isSafeInteger(remaining)||remaining<=0)return '';
  const {done,total,rate}=work;
  if(![done,total,rate].every(n=>Number.isSafeInteger(n)&&n>=0)||done>total)return '';
  if(!rate)return '今天班務不計點';
  const needed=Math.ceil(remaining/rate),available=total-done;
  if(!available)return (total?'今日班務已完成':'今日無班務')+' · 依今日點數還需 '+needed+' 項';
  if(needed>available)return '還需 '+needed+' 項班務 · 今天可做 '+available+' 項';
  return '全班今天再完成 '+needed+' 項班務就能落成！';
}
function skyBuildProgress(vote){
  const winner=vote.options.find(option=>option.name===vote.winner);
  if(vote.status==='集資中'&&winner){
    // A reopened task can leave earlier spending above total earnings.
    const net=Number.isSafeInteger(vote.earned)&&Number.isSafeInteger(vote.spent)?vote.earned-vote.spent:vote.balance;
    const remaining=Math.max(0,winner.cost-net);
    return {title:winner.name+' 集資中 · 還差 '+remaining+' 點',
      remaining,goal:skyDailyGoal(vote.todayWork,remaining),
      detail:(net<0?'先補足先前支出的 '+(-net)+' 點，':'')+'可用點數達 '+winner.cost+' 點就會自動落成。',
      value:vote.balance,max:winner.cost};
  }
  if(vote.nextAt){
    return {title:'下輪 '+vote.nextAt.slice(5)+' 開放',
      detail:'台北時間 '+vote.nextAt+' 起，下次同步就會開放投票。現在完成的班務也會累積點數。'};
  }
  if(vote.open){
    const early=vote.threshold!=null&&vote.threshold<=vote.total;
    const goal=early?vote.threshold:vote.total;
    return {title:'建設投票 · '+vote.cast+' / '+goal+' 票',
      detail:early?'再 '+Math.max(0,goal-vote.cast)+' 票即可提前開票。':
        vote.minimum>vote.total?'最低票數超過班級人數，請老師檢查建設投票設定。':'每人一票，開票後公布結果。',
      value:vote.cast,max:goal};
  }
  if(vote.status==='已落成')return {title:(vote.winner||'建築')+' 已落成'};
  if(vote.status==='投票中'&&!vote.total)return {title:'等待建立學生名冊'};
  return {title:'建設投票 · '+vote.status};
}
function skyProject(world){
  const v=world.vote;
  if(v?.status!=='集資中')return null;
  const b=v.options.find(o=>o.name===v.winner);
  if(!b)return null;
  const percent=Math.min(99,Math.floor(100*v.balance/b.cost));
  return {...b,percent,stage:percent<30?0:percent<70?1:2};
}
// Match by interest after rotating the roster each break. One queue per door.
function skyCapacity(b){return 4+2*((b?.level||1)-1)}
function skyAssign(world,offset){
  const built=world.buildings.filter(b=>b.date).map(b=>b.id);
  const n=world.avatars.length,places=skyPlaces(n,built);
  const people=world.avatars.map((_,i)=>{
    const j=(i+offset)%n;
    return {look:world.avatars[j],pref:world.preferences?.[j],index:j};
  });
  if(world.town?.levels?.[3]?.visible&&world.town.levels[3].tier){
    for(const p of places)if(p.gardenSeat){p.bench=true;p.y=823}
  }
  if(world.social){
    for(const p of places)if(p.pair!==undefined)p.stroll=true;
  }
  if(world.town?.levels?.[4]?.visible&&world.town.levels[4].tier){
    for(const p of places)if(p.gardenWalk)p.petWalk=true;
  }
  const queues=[[],[],[]];
  const priority={運動:'ball',閱讀:'read',悠閒:'walk',社交:'talk',探索:'walk'};
  const available=new Set(places);
  for(const person of people){
    const place=[...available].find(p=>p.kind===priority[person.pref]);
    if(place){Object.assign(place,person);available.delete(place)}
  }
  const assigned=new Set(places.map(p=>p.index));
  const rest=people.filter(p=>!assigned.has(p.index));
  for(const place of available)Object.assign(place,rest.shift());
  if(world.town)for(const p of places)if(p.station)p.club=true;
  if(built.length){
    // Reserve one rotating plaza role during festival season so the landing
    // never interrupts an indoor visit, even with all buildings at capacity.
    const host=world.town?.levels?.[5];
    const plaza=host?.visible&&host.tier&&places.length>1?places[0]:null;
    const visitors=places.filter(p=>p.kind!=='ball'&&p!==plaza);
    visitors.push(...visitors.splice(0,offset%visitors.length));
    const limit=Math.ceil(visitors.length/built.length);
    for(const p of visitors){
      const favorite=({閱讀:1,探索:2,悠閒:0,社交:0})[p.pref];
      if(built.includes(favorite)&&queues[favorite].length<limit)queues[favorite].push(p);
    }
    const fixed=new Set(queues.flat());
    for(const p of visitors)if(!fixed.has(p)){
      const id=built.reduce((a,b)=>queues[a].length<=queues[b].length?a:b);
      queues[id].push(p);
    }
    queues.forEach((queue,id)=>queue.forEach((p,i)=>{
      const groups=Math.ceil(queue.length/skyCapacity(world.buildings.find(b=>b.id===id)));
      p.visit={id,chair:Math.floor(i/groups),group:i%groups,groups};
    }));
  }
  return places;
}
function skyTrip(p,t,n){
  const pose=skyPose(p,t,n);
  if(p.stroll){
    const u=t%14;
    if(u<10){
      pose.x+=48*Math.sin(u*Math.PI/5);pose.kind='walk';
      pose.dx=48*Math.cos(u*Math.PI/5);pose.dy=0;pose.face=pose.dx>0?1:-1;pose.step=Math.round(3*Math.sin(t*12+p.pair));
    }
  }
  const actor={...pose,index:p.index,look:p.look,station:p.station};
  const sit=()=>{
    if(p.bench){actor.kind=Math.floor(t/6+p.index)%3===0?'read':'sit';actor.bench=true}
    return actor;
  };
  if(!p.visit)return sit();
  const {id,chair,group,groups}=p.visit;
  const period=32*groups;
  // Leave the first visit slot vacant so garden activities span a full trip.
  const cycle=p.bench||p.petWalk||p.stroll||p.club?period*2:period;
  const u=(t+13+id*3-chair*1.4-group*32+period+cycle)%cycle;
  if(u>=28)return sit();
  const [dx,dy]=skyPlots[id];
  const phase=u<6?'enter':u<22?'inside':'exit';
  Object.assign(actor,{id,chair,phase,u});
  if(phase==='inside')return actor;
  const k=(u<6?u:28-u)/6;
  const home=skyPose(p,t+(u<6?-u:28-u),n);
  const via=id===2?[1040,420]:[dx+(id===0?120:-120),dy+58];
  const points=[[home.x,home.y],via,[dx,dy+32],[dx,dy-15]];
  const i=k<.66?0:k<.88?1:2;
  const f=(k-[0,.66,.88][i])/[.66,.22,.12][i];
  const [x,y]=points[i],[x2,y2]=points[i+1];
  const sign=u<6?1:-1;
  const pace=Math.hypot(x2-x,y2-y)/(6*[.66,.22,.12][i])>96?'run':'walk';
  return {...actor,x:x+(x2-x)*f,y:y+(y2-y)*f,kind:'walk',
    dx:(x2-x)*sign,dy:(y2-y)*sign,pace,
    face:(x2>=x?1:-1)*(u<6?1:-1),step:Math.round(3*Math.sin((pace==='run'?16:10)*t)),
    size:home.size*(1-.45*k),alpha:Math.min(1,(1-k)*10)};
}
// Outdoor props belong to this frame only. Students on trips keep their seats.
function skyRecess(cast,t,weather,social){
  const rain=weather==='雨天',snow=weather==='雪天';
  const pairs={friends:[],photo:[]};
  for(const a of cast){
    if(!a.station||a.phase||a.air||a.bench)continue;
    if(pairs[a.station]){pairs[a.station].push(a);continue}
    if(rain||snow)continue;
    if(a.station==='rope'){
      a.gesture='跳繩';a.face=1;a.step=0;
      a.swing=Math.cos(t*7);
      a.jump=Math.max(0,a.swing)*10*a.size;
      a.y-=a.jump;
    }else if(a.station==='shuttle'){
      a.toss=(t*1.25)%1;a.step=0;
      a.gesture='踢毽';a.face=-1;
      a.beat=a.toss<.14||a.toss>.92?0:1;
    }
  }
  if(!social)return;
  for(const [name,group] of Object.entries(pairs)){
    if(group.length!==2)continue;
    const [a,b]=group;
    a.face=1;b.face=-1;
    const u=(t+(name==='photo'?6:0))%12;
    if(rain){
      a.gesture='撐傘';a.shared=(b.x-a.x)/a.size;
      b.gesture='比讚';
    }else if(snow&&name==='friends'){
      a.gesture=b.gesture='堆雪';a.snowman=Math.floor(u/3);
    }else if(snow||u>=6){
      const v=(u-6)/1.5+4,from=Math.floor(v)%2?b:a,to=from===a?b:a;
      from.gesture='揮手';to.gesture='接球';
      from.pass={k:v%1,snow,distance:Math.abs(a.x-b.x)/from.size};
    }else{
      a.gesture='拍照';a.flash=u%3>2.72;
      b.gesture=u<3?'比讚':'歡呼';
    }
  }
}
// Launch on a gust, flare the canopy, then ease into a feet-first landing.
function skyFlight(t){
  const u=Math.min(8,Math.max(0,t));
  const height=u<2?Math.sin(u*Math.PI/4):Math.cos((u-2)*Math.PI/12)**2;
  const open=Math.min(1,Math.max(0,(u-1.35)/.62),Math.max(0,(7.98-u)/.55));
  return {height:u===8?0:height,open,drift:height*(48+92*Math.sin(u*1.14))};
}
function citySky(day,date,time){
  const hour=Number(time.slice(0,2));
  const phase=day.time==='自動'||!day.time?hour<5?'夜晚':hour<8?'清晨':hour<11?'上午':hour<14?'中午':hour<17?'下午':hour<19?'傍晚':'夜晚':day.time;
  const weather=day.weather==='自動'?['晴天','陰天','晴天','雨天','晴天'][Math.abs(Math.floor(Date.parse(date)/86400000)+Math.floor(hour/4))%5]:day.weather;
  return {phase,weather};
}
function cityGuide(day,time,items,progress,current){
  const guide=day.guide.find(r=>r[0]<=time);
  if(!guide)return null;
  const pending=items.filter(i=>i.status==='待完成');
  const job=pending.find(i=>i.slot&&[guide[1],current?.name].includes(i.slot))||pending.find(i=>i.group===guide[1])||pending[0];
  const work=progress.find(w=>w.done<w.total),v=day.challenge;
  const hints={'作業':work&&work.title+' · '+work.done+' / '+work.total,'班務':job&&job.label+' · '+pending.length+' 項待辦',
    '求助':day.open?'還有 '+day.open+' 件求助待處理':'','挑戰':v&&(v.pick?v.pick[0]+' · '+(v.done?'已達標':v.value+' / '+v.pick[2]):'每週挑戰 · '+v.status+' '+v.cast+' 票')};
  const key=[guide[2],'班務','作業','求助','挑戰'].find(k=>hints[k]);
  return {title:guide[1]+'導航',note:guide[3],key,detail:hints[key]||'目前沒有待辦'};
}
// Two files enter each row from opposite sides, centre seats first.
function skyParade(index,count,t){
  const rows=Math.ceil(count/15),cols=Math.ceil(count/rows);
  const row=Math.floor(index/cols),n=Math.min(cols,count-row*cols);
  const offset=index%cols-(n-1)/2,face=offset<=0?1:-1;
  const spacing=Math.min(29,344/n),x=180+offset*spacing;
  const y=98+(row+1)*94/rows;
  const scale=Math.min(.68,spacing/39,1.27/rows);
  const delay=row*.6/rows,travel=Math.max(0,1-(t-delay)/3);
  const walking=travel>0,beat=Math.floor(t*4+index)%4;
  const jump=t>=3.6&&t<8?Math.max(0,Math.sin((t-3.6)*5-Math.abs(offset)*.45-row))*10*scale:0;
  const pose=walking?{kind:'walk',dx:face,dy:0,step:[0,3,0,-3][Math.floor(t*10+index)%4]}:
    {kind:'talk',step:0,beat,gesture:t>=3.6&&t<8?'揮手':undefined};
  return {x:x-face*202*travel,y,face,scale,jump,pose};
}
function createSkyCampus(){
  const el=id=>document.getElementById(id), root=el('skyHome'),map=el('skyActors'),ctx=map.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduce.matches,simple=false,frame=0,last=0,actors=[],model,shown='',world,oldSlot,shownSlot,animTime=0;
  const ink='#1d2041';
  const {avatar}=SkyPortrait;
  function editor(body,values,save,preference){
    const look=values.slice(),area=document.createElement('div');
    area.id='skyEditor';
    const preview=document.createElement('canvas');preview.width=160;preview.height=208;
    const options=document.createElement('div');
    area.append(preview,options);body.append(area);
    const redraw=()=>{
      const g=preview.getContext('2d');g.clearRect(0,0,160,208);
      avatar(g,look,80,196,6,1);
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
    const select=document.createElement('select');
    if(preference!==undefined){
      const label=document.createElement('label');
      for(const v of ['隨機','運動','閱讀','悠閒','社交','探索'])select.add(new Option(v,v));
      select.value=preference;label.append('休閒偏好',select);options.append(label);
    }
    const button=document.createElement('button');button.className='primary';button.textContent='儲存造型';
    button.onclick=()=>save(look.slice(),preference===undefined?undefined:select.value);options.append(button);redraw();
  }
  // Draw each building on its own plot with crisp stepped roof edges.
  function building(g,id,x,y,b={}){
    g.save();g.translate(x,y);g.scale(4,4);
    const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const roof=({木造:'#9e5535',學院:'#9e2e4e',玻璃:'#108bad',魔法:'#8334b5'})[b.style]||['#b33748','#107785','#414f95'][id];
    if(b.level>=2)for(const side of [-1,1]){
      const a=side*25;
      r(a-6,-23,12,20,ink);r(a-5,-21,10,17,b.style==='玻璃'?'#78e4ff':'#ffdd99');
      r(a-3,-18,6,11,'#305483');r(a-2,-17,3,8,'#88edff');
      r(a-7,-25,14,5,roof);
      if(b.level>=3)for(let j=0;j<10;j++)r(a-6+Math.floor(j/2),-25-j,12-j,1,roof);
      if(b.level>=4){r(a,-41,1,9,ink);r(a,-41,6,4,'#ffda52')}
    }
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
  const pet={x:1150,y:787,t:0,until:0};
  function celebrate(title){
    pet.until=animTime+10;pet.title=title;pilot=null;
  }
  let focus=null,cast=[],festival=null;
  const scene=el('skyScene'),panel=el('skyDialog');
  const guide=document.createElement('button');guide.id='skyGuide';guide.hidden=true;
  el('skyPeriod').after(guide);
  let preview=null,climate={},social=false,guideTab='';
  guide.onclick=()=>campusDesk(true,guideTab);
  function atmosphere(t){
    const rain=climate.weather==='雨天',snow=climate.weather==='雪天';
    if(rain||snow){
      ctx.fillStyle=rain?'#d9f5ffbd':'#ffffffdf';
      for(let i=0;i<(rain?205:105);i++){
        const y=(i*233+t*(rain?585:54))%1024,x=(i*379+1600-(rain?y*.2:25*Math.cos(t+i)))%1536;
        if(rain){ctx.fillRect(x,y,2,10);ctx.fillRect(x-2,y+10,2,9)}
        else ctx.fillRect(x,y,6,6);
      }
    }else if(climate.phase==='夜晚'){
      for(let i=0;i<54;i++){
        ctx.fillStyle=Math.sin(i+t*3)>.1?'#fff39e':'#ffe38477';
        const x=(i*281)%1500+16,y=24+i*43%151;
        ctx.fillRect(x-4,y,10,2);ctx.fillRect(x,y-4,2,10);
        if(i<20)ctx.fillRect(300+i*45+14*Math.sin(t+i),720+70*Math.sin(i+t*.6),6,6);
      }
    }
  }
  function recessProps(a){
    const {size,x,y,face}=a;
    ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(size*face,size);
    const r=pixel(ctx);
    function orb(x,y,d,c){
      for(let j=-d;j<=d;j++){
        const w=Math.round(Math.sqrt(d*d-j*j));
        r(x-w,y+j,2*w+1,1,j>d*.5?'#98cedf':c);
      }
    }
    if(a.swing!==undefined){
      const depth=(a.swing>0?33:46)*a.swing;
      for(let i=0;i<=80;i++){
        const angle=Math.PI*i/80;
        const j=22*Math.cos(angle),h=-27+depth*Math.sin(angle);
        r(j-1,h-1,3,3,'#983355');r(j,h,1,1,'#ffe678');
      }
      for(const s of [-1,1])r(s*20-3,-29,6,3,'#36e9d4');
    }
    if(a.toss!==undefined){
      const u=a.toss,h=-14-4*u*(1-u)*61;
      r(13,h,7,4,ink);r(14,h,5,2,'#ffcc30');
      r(15,h-9,3,9,'#ed345a');r(12,h-8,3,5,'#fff');r(18,h-11,3,7,'#32ead8');
    }
    if(a.gesture==='拍照'){
      r(1,-46,15,10,ink);r(3,-45,11,3,'#82c5db');r(6,-44,7,7,'#fff');r(7,-43,5,5,'#344579');
      if(a.flash){r(17,-55,3,17,'#fff');r(10,-48,17,3,'#fff');r(15,-50,7,7,'#fff6a8')}
    }
    if(a.pass){
      const {k,snow,distance}=a.pass;
      const px=15+(distance-30)*k,py=-42-110*k*(1-k);
      orb(px,py,5,snow?'#fff':'#ffae30');
      if(!snow){r(px-4,py-1,9,2,'#f45e40');r(px-1,py-4,2,9,'#fff4ad')}
    }
    if(a.snowman!==undefined){
      ctx.translate(22,0);
      orb(0,-11,12,'#fff');
      if(a.snowman>0)orb(0,-29,9,'#fff');
      if(a.snowman>1){
        r(-5,-32,2,3,ink);r(3,-32,2,3,ink);r(-1,-28,7,2,'#fe8130');
        r(-9,-23,18,4,'#de3555');r(4,-20,4,9,'#be2554');
      }
      if(a.snowman===3){r(-7,-44,14,8,'#305794');r(-10,-38,20,3,'#487ec5');orb(0,-45,3,'#ffd75a')}
    }
    ctx.restore();
  }
  function umbrella(a){
    const {x,y,size,face,index}=a;
    ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(size*face,size);
    const r=pixel(ctx),[base,shade]=[['#ff8c78','#c54468'],['#3ad6c2','#137e9b'],['#ffcf56','#df7736'],['#a897ff','#7651c6']][index%4];
    // A rigid shaft and a crook meet the front hand, not the backpack.
    r(14,-78,3,50,ink);r(15,-73,1,43,'#c4edfb');
    r(14,-28,6,3,ink);r(18,-31,2,4,ink);
    r(13,-33,5,4,'#ffdbb6');
    if(a.shared){ctx.translate(a.shared/2-7,0);ctx.scale(1.8,1)}
    r(3,-86,3,5,ink);
    for(const outline of [true,false])for(let j=-13;j<=13;j++){
      const h=Math.round(Math.sqrt(1-(j/14)**2)*13);
      const u=4+j*2,top=-69-h,hem=Math.abs(j)%6===3?0:2;
      if(outline){r(u-1,top-1,4,h+hem+2,ink);continue}
      r(u,top,2.3,h+hem,Math.abs(j)<4?base:Math.abs(j)<10?'#fff3cc':shade);
      r(u,top,2,2,Math.abs(j)<7?'#fff6e3':base);
      r(u,-71,2,hem+2,shade);
    }
    r(-7,-79,6,2,'#fff');r(-12,-76,4,2,'#fff');
    ctx.restore();
  }
  function puddle(a){
    const u=(animTime*1.8+a.index)%1,r=pixel(ctx);
    r(a.x-20,a.y-1,42,4,'#8bdbed99');r(a.x-10,a.y+3,26,2,'#e1ffff');
    for(const s of [-1,1]){
      const dx=s*(9+22*u);
      r(a.x+dx,a.y-3-56*u*(1-u),4,4,'#dcfcff');
      r(a.x+dx*1.3,a.y-3-30*u*(1-u),3,3,'#76caff');
    }
  }
  let pilot=null,turn=0;
  function fly(t){
    const u=t-pet.until+10;
    if(u<0||u>9.5||!civicActive(world,5))return;
    if(pilot===null){
      // Keep an existing pupil in the scene. Do not duplicate a visitor or interrupt a game.
      const options=actors.filter(p=>p.kind==='walk'&&p.x>290&&p.x<1250&&p.y>530&&
        !skyTrip(p,t,actors.length).phase&&!skyTrip(p,t+8-u,actors.length).phase);
      pilot=options.length?options[turn++%options.length].index:-1;
    }
    const a=cast.find(x=>x.index===pilot);
    if(!a)return;
    const p=actors.find(x=>x.index===pilot);
    if(u>=8){
      if(!a.phase)a.gesture='揮手';
      return;
    }
    const ground=skyPose(p,t,actors.length),motion=skyFlight(u);
    const lift=motion.height*Math.min(325,ground.y-383);
    const x=ground.x+motion.drift,y=ground.y-lift;
    Object.assign(a,ground,{phase:null,alpha:1,air:true,x,y:ground.y});
    const size=ground.size*(1-motion.height*.19);
    a.flight={x,y,size,open:motion.open,alt:motion.height};
    a.step=motion.open?1:0;a.gesture=motion.open?'滑降':'歡呼';
    for(const friend of cast)if(friend!==a&&!friend.phase&&!friend.bench&&friend.kind!=='ball'&&Math.abs(friend.x-ground.x)<205){
      friend.face=friend.x<ground.x?1:-1;friend.gesture='揮手';
    }
  }
  function drawPilot(a){
    const {x,y,size,open,alt}=a.flight;
    ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(size,size);
    const r=pixel(ctx);
    if(open>0){
      const half=Math.round(45*open),base=-54-Math.round(31*open);
      for(const side of [-1,1])for(const dx of [.46,1]){
        const sx=side*18,ex=side*half*dx;
        for(let j=0;j<=base*-1-49;j++){
          const px=sx+(ex-sx)*j/(-base-49);
          r(px,-49-j,2,2,'#223352');r(px,-49-j,1,1,'#fff6cf');
        }
      }
      for(const outline of [true,false])for(let j=-half;j<=half;j+=2){
        const f=Math.abs(j)/Math.max(half,1),h=Math.round(open*(8+23*Math.sqrt(1-f*f)));
        const color=f<.22?'#ffbd44':f<.48?'#fff3ce':f<.8?'#ee556d':'#1db9c1';
        if(outline){r(j-1,base-h-2,4,h+4,ink);continue}
        r(j,base-h,2.3,h+1,color);
        r(j,base-h,2,3,'#fff5cd');r(j,base-4,2,4,'#984276');
      }
      if(open>.86){
        r(-6,base-22,12,4,ink);r(-2,base-26,4,12,ink);
        r(-5,base-21,10,2,'#ffffdc');r(-1,base-25,2,10,'#ffffdc');
      }
    }else if(alt>.02){
      for(let j=0;j<8;j++)r(14*Math.sin(j+animTime*7),j*5,3,4,j%2?'#fff49c':'#87ecff');
    }
    ctx.restore();
    avatar(ctx,a.look,x,y,size*2,1,a);
  }
  function pixel(g){
    return (x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
  }
  function exterior(b,visitors){
    const [x,y]=skyPlots[b.id],r=pixel(ctx);
    if(b.id===2){
      for(let j=0;j<10;j++)r(x-86+j*8,y+6+j*6,172-j*16,7,j%2?'#635371':'#9e92b4');
    }
    building(ctx,b.id,x,y,b);
    const door=visitors.some(a=>a.phase!=='inside'&&(a.u>4&&a.u<24));
    if(door){r(x-16,y-90,32,66,ink);r(x-11,y-83,22,59,'#ffcf76')}
    for(const a of visitors)if(a.phase==='inside'){
      if(a.chair>=4)continue;
      const wx=x+[-60,-34,34,60][a.chair];
      r(wx-12,y-91,24,44,'#ffdb8d');
      ctx.save();ctx.beginPath();ctx.rect(wx-12,y-91,24,44);ctx.clip();
      avatar(ctx,a.look,wx,y-26,2,a.chair%2?-1:1,{...a,kind:b.id===1?'read':'talk'});
      ctx.restore();
    }
    if(b.id===0)for(let j=0;j<9;j++)r(x-94+j*21+Math.sin(animTime+j)*9,y-170+(j*27+animTime*24)%170,8,6,'#ffc5df');
    if(b.id===2){
      ctx.save();ctx.translate(x+30,y-150);ctx.rotate(Math.sin(animTime*.6)*.25-.55);
      r(0,-10,68,20,ink);r(3,-7,59,10,'#aed5f4');r(56,-14,13,28,'#fff9bf');ctx.restore();
    }
  }
  function construction(b){
    const [x,y]=skyPlots[b.id],r=pixel(ctx);
    if(b.stage){
      ctx.save();ctx.beginPath();ctx.rect(x-130,y-(b.stage===1?92:190),260,214);ctx.clip();
      building(ctx,b.id,x,y);ctx.restore();
      for(let i=-1;i<=1;i+=2)r(x+i*97,y-169,8,167,ink);
      for(let i=0;i<3;i++)r(x-103,y-155+i*57,214,7,'#d48640');
    }
    r(x-115,y-44,230,36,ink);
    for(let j=0;j<10;j++)r(x-112+23*j,y-41,14,30,'#ffc353');
    r(x-108,y-18,216,7,'#535778');r(x-108,y-18,Math.round(216*b.percent/100),7,'#72f5bc');
  }
  // Native pixel cutaway. The four chairs use the same actors as the windows.
  function room(g,id,guests){
    const r=pixel(g),t=animTime,night=id===2,garden=id===0;
    const wood=night?'#494877':'#884348',trim=night?'#ada3f0':'#e6a05f';
    const sky=g.createLinearGradient(0,0,0,122);
    sky.addColorStop(0,night?'#171643':'#479dea');sky.addColorStop(1,night?'#856ac4':'#d1faff');
    r(0,0,360,200,sky);
    if(night){
      for(let i=0;i<87;i++)r(i*73%360,i*41%107,1+(i%3===0),1,Math.sin(t+i)>.1?'#fffacc':'#af9fed');
      for(let j=0;j<24;j++){
        const w=Math.floor(Math.sqrt(144-(j-12)**2));
        r(269-w,18+j,w*2,1,'#fff0bd');
      }
      for(let i=0;i<31;i++)r((t*63+20)%450-i,15+(t*63+20)%450*.22-i*.22,2,1,'#ffffff');
    }else{
      for(let i=0;i<12;i++){
        const x=(i*83+t*3)%426-54,y=13+i*37%54;
        r(x,y,59,6,'#f8ffff');r(x+13,y-5,29,7,'white');r(x+18,y-10,18,6,'white');
      }
      for(let i=0;i<45;i++){
        const h=9+(i*19)%28;
        r(i*8,107-h,10,h,i%2?'#639bc3':'#79b1ce');
      }
    }
    for(let i=0;i<14;i++){
      const x=i*28;
      r(x,94,5,20,wood);r(x,94,2,20,trim);
    }
    r(0,90,360,5,wood);r(0,90,360,2,trim);
    for(let i=0;i<11;i++){
      const y=112+8*i;
      r(0,y,360,8,wood);r(0,y,360,7,night?'#7169a1':i%2?'#e8ab70':'#f7c487');
      for(let j=0;j<6;j++)r(j*80-i%3*25,y,1,7,wood);
    }
    for(const x of [9,338]){
      r(x,0,13,116,wood);r(x+3,0,4,115,trim);
    }
    r(0,0,360,9,wood);r(0,8,360,3,trim);
    if(id===1){
      for(const x of [0,248]){
        r(x,0,112,116,'#512b3d');
        for(let j=0;j<5;j++){
          for(let k=0;k<17;k++){
            const h=11+(k*7+j)%8,bx=x+6+k*6,by=21+j*22;
            r(bx,by-h,5,h,['#7bb3ad','#d36759','#ffce74','#8194dc','#efaf9e'][(k*7+j)%5]);
            r(bx,by-4,5,1,'#fff2bf');
          }
          r(x,21+j*22,112,4,trim);
        }
      }
      for(const x of [115,177,239])r(x,8,4,103,wood);
      r(113,46,130,4,wood);
    }
    if(garden)for(let i=0;i<64;i++){
      const x=i*79%390-15,y=i*23%30+(Math.abs(x-180)>125?14:0);
      r(x,y,25,13,['#ba4c81','#ee74a1','#ffadca','#ffdfed'][i%4]);
      r(x+4,y-3,16,5,'#ffbcd6');
    }
    if(!night)for(const x of [47,180,312]){
      r(x,0,2,28,wood);r(x-7,27,16,14,wood);r(x-5,29,12,10,'#ffda72');r(x-3,30,6,7,'#fffacf');
    }
    for(let i=0;i<4;i++){
      const x=48+i*87,y=158+(i%2)*12;
      const a=guests.find(a=>a.chair===i),face=i%2?-1:1;
      r(x-25,y-3,52,6,night?'#514679':'#b07052');
      if(!night){
        r(x-19,y-36,38,35,wood);r(x-17,y-34,34,13,trim);
      }
      if(a)avatar(g,a.look,x,y,2,face,{...a,kind:id===1?'read':'talk'});
      if(night){
        const bx=x+face*20;
        for(let j=0;j<29;j++){r(bx-j*.38,y-28+j,3,2,ink);r(bx+j*.38,y-28+j,3,2,ink)}
        g.save();g.translate(bx,y-32);g.scale(face,1);g.rotate(-.68+.13*Math.sin(t+i));
        r(-12,-5,39,11,ink);r(-8,-3,31,4,'#c4baf7');r(19,-7,7,15,'#66f6ff');g.restore();
      }else{
        r(x-30,y-8,5,19,wood);r(x+25,y-8,5,19,wood);
        r(x-34,y-16,68,10,wood);r(x-34,y-16,68,6,trim);
        if(id===1){
          r(x-13,y-19,26,5,'#487296');r(x-12,y-20,24,4,'#fff2bc');
          if(a)r(x+Math.sin(t*2+i)*10,y-23,2,7,'white');
        }else{
          r(x-10,y-22,20,7,'#c34444');r(x-8,y-23,10,3,'#fff8cb');r(x+17,y-25,6,9,'#5ca895');
          if(a&&a.beat===1){r(x-10,y-83,22,12,'white');r(x-6,y-72,4,4,'white');for(let k=-1;k<2;k++)r(x+k*5,y-78,2,2,ink)}
        }
      }
    }
    const b=world.buildings.find(b=>b.id===id);
    if(b.level>=2){
      r(102,80,156,10,wood);r(102,80,156,3,trim);
      for(const a of guests)if(a.chair>=4)avatar(g,a.look,180+(a.chair-4-(skyCapacity(b)-5)/2)*24,80,1.15,a.chair%2?-1:1,{...a,kind:id===1?'read':'talk'});
      if(b.level>=3)for(let x of [98,254]){r(x,74,9,9,'#c85545');r(x-3,67,14,9,'#479b59')}
      if(b.level===4)for(let i=0;i<13;i++)r(105+i*12,85,4,3,Math.sin(t*2+i)>0?'#fff7a1':'#f59db7');
    }
    if(garden)for(let j=0;j<30;j++)r((j*49+t*7)%360,(j*19+t*12)%200,3,2,'#ffdcf1');
  }
  function portrait(g,b,t){
    const r=pixel(g);
    const bg=g.createLinearGradient(0,0,0,200);
    bg.addColorStop(0,'#181d55');bg.addColorStop(.48,'#f29ca1');r(0,0,360,200,bg);
    const colors=['#ffda74','#ffa3c5','#77ffdf','#fff9cf'];
    for(let i=0;i<90;i++)r((i*53)%360,(i*61)%90,1,1,'#fff3ce');
    for(let i=0;i<36;i++){
      const h=8+(i*37)%23;
      r(i*10,96-h,11,h,'#474478');
      for(let j=0;j<h-6;j+=6)r(i*10+3,99-h+j,4,2,j%4?'#ffd78e':'#918ada');
    }
    if(t>=3.6)for(let i=0;i<4;i++){
      const k=((t-3.6)*.65+i*.32)%1;
      for(let j=0;j<20;j++)for(let trail=0;trail<3;trail++){
        const d=(k-trail*.04)*31;
        r([40,102,258,320][i]+Math.cos(j*.314)*d,28+i%2*13+Math.sin(j*.314)*d+k*k*12,
          trail?1:2,trail?1:2,trail?colors[i]:'#fff9cf');
      }
    }
    for(const side of [-1,1])for(let i=0;i<24;i++){
      const y=54+Math.sin(i/24*Math.PI)*12,x=180+side*(40+6*i);
      r(x-3,y,7,1,ink);r(x-1,y+1,3,4,colors[i%4]);
    }
    r(0,96,360,104,'#515480');
    for(let i=0;i<8;i++){
      r(0,96+i*14,360,1,'#7578a1');
      for(let j=0;j<13;j++)r(j*32-i%2*16,97+i*14,1,13,'#444877');
    }
    r(0,93,360,4,'#ffdd91');
    g.save();g.translate(180,96);g.scale(.46,.46);building(g,b.id,0,0,b);g.restore();
    for(let i=0;i<world.avatars.length;i++){
      const a=skyParade(i,world.avatars.length,t);
      if(a.x< -18||a.x>378)continue;
      r(a.x-15*a.scale,a.y-1,30*a.scale,3,'#303053');
      avatar(g,world.avatars[i],a.x,a.y-a.jump,a.scale*2,a.face,a.pose);
    }
    if(t>=3.6)for(let i=0;i<64;i++)r(i*83%360+Math.sin(t*3+i)*4,(i*19+28*t)%200,2,3,colors[i%4]);
  }
  function paintFocus(){
    if(!focus||!panel.open)return;
    const {b,g,status,start}=focus;
    const guests=cast.filter(a=>a.id===b.id&&a.phase==='inside');
    if(start!=null){
      const elapsed=paused?9:animTime-start;
      portrait(g,b,elapsed);
      const text=world.avatars.length+' 人共同建設 · '+(elapsed<3.6?'全班集合中':elapsed<8?'一起歡呼！':'落成紀念合照');
      if(status.textContent!==text)status.textContent=text;
      if(elapsed>=11)openRoom(b);
    }else{
      room(g,b.id,guests);
      const text=['賞花午茶','書香時光','星空探索'][b.id]+'　｜　'+guests.length+' / '+skyCapacity(b)+' 人在館內';
      if(status.textContent!==text)status.textContent=text;
    }
  }
  function openRoom(b,celebrate=false){
    focus?.audio?.close().catch(()=>{});
    if(!panel.open)dialog('',[]);
    panel.querySelector('b').textContent=celebrate?world.title+' · '+b.name+'落成！':b.name+' · 建築特寫'+(b.style?'　Lv.'+b.level+' '+b.style:'');
    const body=panel.querySelector('section'),canvas=document.createElement('canvas');
    canvas.width=celebrate?720:360;canvas.height=celebrate?400:200;canvas.className='sky-room';
    const status=document.createElement('strong'),bar=document.createElement('div');
    bar.className='sky-actions';
    body.replaceChildren(canvas,status,bar);
    function action(text,fn){
      const btn=document.createElement('button');btn.textContent=text;btn.onclick=fn;bar.append(btn);
    }
    focus={b,g:canvas.getContext('2d'),status,start:celebrate?animTime:null};
    if(celebrate){
      focus.g.scale(2,2);
      canvas.setAttribute('aria-label',b.name+'落成典禮');
      action('進入'+b.name,()=>openRoom(b));
      try{
        const audio=new AudioContext();
        [523,659,784,1047,988,1175,1568].forEach((f,i)=>{
          const oscillator=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+i*.18;
          oscillator.frequency.value=f;oscillator.connect(gain);gain.connect(audio.destination);
          gain.gain.setValueAtTime(.045,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.68);
          oscillator.start(at);oscillator.stop(at+.7);
        });
        focus.audio=audio;
        setTimeout(()=>audio.close().catch(()=>{}),2400);
      }catch{}
    }else action('重播落成典禮',()=>openRoom(b,true));
    action('儲存紀念照',()=>{
      const photo=document.createElement('canvas');photo.width=1440;photo.height=904;
      const g=photo.getContext('2d');g.scale(4,4);portrait(g,b,9);
      g.fillStyle=ink;g.fillRect(0,200,360,26);g.fillStyle='white';g.textAlign='center';g.font='bold 10px sans-serif';
      g.fillText(world.title+' · '+b.name+'落成紀念　'+b.date,180,217,348);
      const link=document.createElement('a');link.download=b.name+'落成紀念.png';link.href=photo.toDataURL();link.click();
    });
    action('回到校園',()=>panel.close());
    paintFocus();
  }
  panel.addEventListener('close',()=>{focus?.audio?.close().catch(()=>{});focus=null});
  function plots(state){
    scene.querySelectorAll('.sky-door').forEach(node=>node.remove());
    const project=skyProject(world);
    for(const b of world.buildings){
      if(!b.date&&b.id!==project?.id)continue;
      const [x,y]=skyPlots[b.id],btn=document.createElement('button');
      btn.className='sky-door';btn.style.left=x/15.36+'%';btn.style.top=y/10.24+'%';
      const label=document.createElement('span');
      label.textContent=b.date?b.name+(b.level>1?' Lv.'+b.level:'')+' ›':b.name+' '+project.percent+'%';
      btn.append(label);scene.append(btn);
      btn.onclick=()=>b.date?openRoom(b):el('skyBuild').click();
    }
    const b=world.buildings.find(b=>b.date&&b.name===(world.vote?.winner||world.vote?.previous)&&
      Date.parse(state.today)-Date.parse(b.date)<=86400000);
    if(b){
      const key='sky-festival:'+localStorage.CLASS_CODE+':'+b.id+':'+b.date;
      if(!localStorage.getItem(key))festival={b,key};
    }
  }
  const city=createCity({panel,dialog,avatar,building,getWorld:()=>world,getTime:()=>animTime,openRoom});
  function render(dt){
    animTime+=dt;
    if(panel.open&&panel.querySelector('.city-page')){city.tick();return}
    if(panel.open&&focus){
      if(focus.start==null)cast=actors.map(a=>skyTrip(a,animTime,actors.length));
      paintFocus();return;
    }
    ctx.clearRect(0,0,map.width,map.height);
    cast=actors.map(a=>skyTrip(a,animTime,actors.length));
    if(social){
      const friends=cast.filter(a=>!a.phase&&a.kind==='walk'&&a.y<720).sort((a,b)=>a.x-b.x);
      for(let j=1;j<friends.length;j+=2){
        const a=friends[j-1],b=friends[j],d=Math.hypot(a.x-b.x,a.y-b.y);
        if(d<210&&d>49&&animTime%9<5){
          a.face=1;b.face=-1;a.gesture=b.gesture=d<105?'擊掌':'揮手';
        }
      }
      const cheer=animTime%9>4.3&&animTime%9<6;
      for(const a of cast)if(!a.phase&&a.kind==='talk'&&cheer)a.gesture='歡呼';
    }
    for(const b of world.buildings)if(b.date)exterior(b,cast.filter(a=>a.id===b.id));
    civicScene(ctx,world,animTime,cast,pet);
    if(animTime<pet.until&&civicActive(world,5))for(const a of cast){
      if(!a.phase&&!a.bench&&a.kind!=='ball')a.gesture='歡呼';
    }
    const project=skyProject(world);
    if(project&&project.id<3)construction(project);
    paintFocus();
    const players=cast.filter(a=>a.kind==='ball');
    if(players.length===4){
      const jumper=players[2],u=animTime%9;
      if(u>4.28&&u<5.2){
        jumper.shoot=true;jumper.y-=18*Math.sin((u-4.28)/.92*Math.PI);
      }
    }
    const ball=skyBall(players,animTime);
    fly(animTime);
    if(animTime>=pet.until)skyRecess(cast,animTime,climate.weather,social);
    const pets=Mascots.update(pet,world,cast,animTime,climate,social&&animTime>=pet.until);
    for(const a of cast.filter(a=>a.phase!=='inside').concat(pets).sort((a,b)=>a.y-b.y)){
      if(a.mascot){ctx.globalAlpha=1;Mascots.paint(ctx,a,animTime);continue}
      ctx.globalAlpha=a.alpha??1;
      const {x,y,size,look,face,kind}=a;
      if(a.air){
        const k=1-a.flight.alt*.65;
        ctx.fillStyle='#18274955';ctx.beginPath();ctx.ellipse(x,y,12*size*k,4*size*k,0,0,7);ctx.fill();
        continue;
      }
      const wet=climate.weather==='雨天'&&!a.phase&&kind==='walk'&&!a.bench;
      if(wet&&Math.abs(a.step)>=2)puddle(a);
      if(wet&&!a.gesture)a.gesture='撐傘';
      ctx.fillStyle='#34274a46';ctx.beginPath();ctx.ellipse(x+3,y+(a.jump||0),12*size,3*size,0,0,7);ctx.fill();
      if(kind==='read'&&!a.bench){
        ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(size,size);
        const plank=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
        for(const post of [-15,13])plank(post,-32,3,31,ink);
        for(const h of [-32,-27,-16,-12]){
          plank(-21,h,42,5,'#6b3440');plank(-21,h,42,3,'#d57942');plank(-21,h,42,1,'#ffbc64');
        }
        ctx.restore();
      }
      avatar(ctx,look,x,y,size*2,face,a);
      if(a.gesture==='撐傘')umbrella(a);
      if(a.station&&!a.phase)recessProps(a);
      if(climate.weather==='雪天'&&!a.phase){ctx.fillStyle=a.index%2?'#cf4255':'#087976';ctx.fillRect(x-size*10,y-size*35,size*20,7);ctx.fillRect(x+size*5,y-size*35,7,22)}
      if(!a.gesture&&(kind==='talk'||kind==='sit')&&a.beat===0&&face===1){
        ctx.save();ctx.translate(Math.round(x),Math.round(y-size*65));ctx.scale(2,2);
        ctx.fillStyle=ink;ctx.fillRect(5,-13,23,12);ctx.fillRect(9,-2,4,4);
        ctx.fillStyle='#fffdf0';ctx.fillRect(6,-12,21,10);ctx.fillRect(10,-3,2,4);
        ctx.fillStyle='#295780';
        for(let i=0;i<3;i++)ctx.fillRect(10+i*5,-8,3,3);
        ctx.restore();
      }
    }
    ctx.globalAlpha=1;
    if(ball){
      ctx.save();ctx.translate(Math.round(ball.x),Math.round(ball.y));
      ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fillStyle='#ff8537';ctx.fill();
      ctx.strokeStyle='#672939';ctx.lineWidth=2;ctx.stroke();
      ctx.rotate(animTime*3);ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(10,0);
      ctx.moveTo(0,-10);ctx.bezierCurveTo(6,-4,6,4,0,10);
      ctx.moveTo(-6,-8);ctx.bezierCurveTo(-1,-4,-1,4,-6,8);ctx.stroke();ctx.restore();
    }
    const prizes=world.city?.prizes||[],r=pixel(ctx);
    if(prizes.includes('花圃'))for(let j=0;j<15;j++)r(370+j*12,840+Math.sin(j)*7,10,12,j%2?'#fa55a3':'#ffe452');
    if(prizes.includes('噴水池')){
      r(696,642,92,16,ink);r(700,638,84,13,'#67e7ff');
      for(let i=0;i<15;i++)r(705+i*5,630-38*Math.sin(i/14*Math.PI)+Math.sin(animTime*3+i)*5,5,10,'#bbf8ff');
    }
    if(prizes.includes('彩旗'))for(let j=0;j<12;j++)r(470+j*40,54+Math.sin(j/4)*35,24,25,j%2?'#ffeb61':'#f37a6a');
    if(prizes.includes('紀念碑')){r(859,839,52,14,ink);r(868,789,34,50,'#d29042');r(873,793,24,38,'#ffdf81')}
    if(prizes.includes('藏書'))for(let j=0;j<6;j++)r(1092+j*9,747,8,31,j%2?'#2080ab':'#ffa848');
    const flying=cast.find(a=>a.air);if(flying)drawPilot(flying);
    atmosphere(animTime);
    for(let i=0;i<34;i++){
      const t=animTime*(.5+(i%4)*.12)+i*9;
      const x=(i*113+40*t+Math.sin(t)*30)%1536,y=(i*277+58*t)%1024;
      ctx.fillStyle=({夏:'#fff39ada',秋:'#ed8022',冬:'#ffffffed'})[world.city?.season]||(i%2?'#ffb5d9de':'#ffecf8eb');ctx.fillRect(x,y,8,5);ctx.fillRect(x+4,y+4,4,3);
    }
  }
  function loop(now){
    frame=0;
    if(paused||root.hidden||document.hidden||!root.offsetWidth){last=0;return}
    const interval=1000/24;
    if(now-last>=interval){
      const elapsed=now-last;
      last=now-elapsed%interval;
      render(elapsed>100 ? .1 : interval/1000);
    }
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
  function previewDay(weather){
    preview=weather?{weather,until:Date.now()+45000}:null;

    if(lastDay){
      climate={...lastDay,...(preview?{weather:preview.weather}:{})};
      scene.dataset.weather=climate.weather;
      render(0);
    }
  }
  let lastDay;
  el('skyMore').onclick=()=>dialog('工具箱',[
    ['班級夥伴 · 八方向預覽',()=>Mascots.gallery(panel,world,dialog)],
    ...(world?.town?.mascot?[['吉祥物票選 · '+(world.town.mascot.winner||world.town.mascot.status),()=>campusDesk(true,'吉祥物票選')]]:[]),
    ...(world?.town?.mascotError?[[world.town.mascotError]]:[]),
    ['青春日常 · 天氣預覽',()=>dialog('天氣預覽 · 45 秒後自動恢復',[
      ['晴天 · 跳繩、踢毽與合照',()=>previewDay('晴天')],
      ['雨天 · 共傘與水花',()=>previewDay('雨天')],
      ['雪天 · 堆雪人與傳雪球',()=>previewDay('雪天')],
      ['恢復班級天氣',()=>previewDay(null)]])],
    ...(world?.town?.flag?[['班旗票選',()=>campusDesk(true,'班旗票選')]]:[]),
    ...(civicActive(world,5)?[['重播流星慶典與滑降',()=>celebrate(world.city?.events.find(e=>e[3]==='任務')?.[1]||'全班一起加油')]]:[]),
    ...(world?.town?[['班級提案與投票',()=>campusDesk(true,'班級提案')]]:[]),
    ['倒數計時',openCountdownTool],['碼表',openStopwatchTool],['課堂抽籤',openLotteryTool],
    ['座位表',openSeating],['班級提醒',openReminders],['今日作息',click('livePeriod')],
    ['值日輪值',click('dutyCard')],['更新資料',click('homeRefresh')],
    ...Array.from(el('workTabs').children,b=>[b.textContent,()=>b.click()])]);
  function ballotView(body,v,submit,openTasks){
    function add(parent,tag,text,cls=''){
      const node=document.createElement(tag);
      node.className=cls;node.textContent=text;parent.append(node);return node;
    }
    const panel=add(body,'div','','sky-ballot');
    const heading=add(panel,'div','','sky-funds');
    add(heading,'strong',v.winner?v.winner+' · '+v.status:v.name+' · '+v.status);
    add(heading,'b','可用 '+v.balance+' 點');
    add(panel,'p','班務累積 '+v.earned+' 點　已投入 '+v.spent+' 點');
    const progress=skyBuildProgress(v);
    const auto=v.threshold!=null;
    if(auto){
      const notes=[v.schedule+(v.runoff?' · 平票加賽':'')];
      if(v.firstProject&&!v.runoff)notes.push('班級第一座建築');
      if(v.previous&&v.open)notes.push(v.previous+' 已落成');
      if(v.open&&v.until)notes.push('台北時間 '+v.until+' 截止');
      add(panel,'p',notes.join('　｜　'),'sky-timing');
    }
    if(progress.detail||openTasks){
      const summary=add(panel,'div','','sky-progress');
      add(summary,'strong',progress.title);
      if(progress.goal)add(summary,'b',progress.goal,'sky-daily-goal');
      if(progress.max){
        const meter=add(summary,'progress','');
        meter.max=progress.max;
        meter.value=progress.value;
        meter.setAttribute('aria-label',progress.title);
      }
      if(progress.detail)add(summary,'p',progress.detail);
      const work=v.todayWork;
      if(progress.goal&&work.rate>0)
        add(summary,'p',`每項班務 +${work.rate} 點，個人打卡不計點。`);
      if(work&&Number.isSafeInteger(work.rate)&&work.rate>=0)
        add(summary,'p',`今日全班完成 ${work.done} / ${work.total} 項 · 累積 ${work.done*work.rate} 點`);
      if(openTasks){
        const tasks=add(summary,'button','查看今日班務','sky-tasks');
        tasks.type='button';
        tasks.onclick=openTasks;
      }
    }
    const cards=add(panel,'div','','sky-options');
    for(const b of v.options){
      const won=v.winner===b.name;
      const card=add(cards,'div','',won?'sky-won':'');
      const c=add(card,'canvas','');c.width=300;c.height=250;
      const g=c.getContext('2d');
      if(b.id>=45)civicArt(g,(b.id-45)%6,150,184,1+Math.floor((b.id-45)/6),0,4);
      else if(b.id<3)building(g,b.id,150,224);
      else if(b.id<9){g.scale(2.2,2.2);cityArt(g,b.id,68,63,world?.city?.season)}
      else building(g,Math.floor((b.id-9)/12),150,224,{level:2+Math.floor((b.id-9)%12/4),style:b.name.split('・')[1]});
      add(card,'strong',b.name);
      add(card,'span',b.cost+' 點'+(b.votes==null?'':'　'+b.votes+' 票'));
      if(won)add(card,'b',v.status==='集資中'?'還差 '+progress.remaining+' 點':'已落成');
      else if(v.open)add(card,'b',b.cost<=v.balance?'可立即落成':'還差 '+(b.cost-v.balance)+' 點',b.cost<=v.balance?'sky-ready':'');
      if(submit&&v.open&&!v.voted){
        const btn=add(card,'button','投給'+b.name,'primary');
        btn.onclick=()=>{if(confirm('確定投給「'+b.name+'」？每輪一票，送出後無法更改。'))submit(b.id)};
      }
    }
    if(v.open){
      add(panel,'p',(v.voted?'已投票，謝謝參與！':'')+' 本輪至少 '+v.minimum+' 人參與'+(auto?'。':v.until?'，截止 '+v.until+'。':'，全員投完或老師開票時結算。'));
      if(!submit)add(panel,'button','學生登入投票','primary').onclick=()=>{el('skyDialog').close();campusDesk(true,'建設投票')};
    }else if(['平手','未達門檻'].includes(v.status))add(panel,'p','本輪未扣點。'+(!auto?'等待老師開啟新一輪。':v.status==='平手'&&!v.runoff?'恢復開放後，最高票候選自動加賽一次。':'依排程重新投票。'));
    else if(v.status==='投票中'&&!v.total)add(panel,'p','班級名冊建立後，學生就能參與投票。');
    else if(v.status==='無候選')add(panel,'p','目前沒有可投票的建築。');
  }
  el('skyBuild').onclick=()=>{
    if(world.vote||world.voteError){
      dialog('全班共同建設',[]);
      const s=el('skyDialog').querySelector('section');
      if(world.vote)ballotView(s,world.vote,undefined,()=>{
        el('skyDialog').close();
        campusDesk(true,'任務',{fromConstruction:true});
      });
      else s.textContent='請老師檢查建設投票設定。'+world.voteError;
      const project=skyProject(world);
      if(project){
        const info=document.createElement('strong');
        info.textContent=['整地圍籬','搭設鷹架','最後裝修'][project.stage]+' · '+project.percent+'%';
        s.append(info);
      }
      const refresh=document.createElement('button');refresh.textContent='更新進度';
      refresh.onclick=()=>{el('skyDialog').close();el('homeRefresh').click()};s.append(refresh);
      return;
    }
    dialog('校園建設 · '+world.points+' 點',[
    ['完成班務可累積全班建設點數，達標即自動落成。'],
    ...world.buildings.map(b=>[b.name+'　'+(b.date?b.date+' 已落成':'還差 '+(b.cost-world.points)+' 點')])]);
  };
  function updateLife(data){
    if(!data.life||!world?.life)return;
    const {index,wear,route}=data.life;
    if(!world.avatars[index])return;
    world.avatars[index]=[...data.avatar,...wear];
    const previous=world.life.routes[index];
    if(route&&String(previous)!==String(route))world.life.since[route[0]-3]=animTime;
    world.life.routes[index]=route;
    const person=actors.find(a=>a.index===index);
    if(person)person.look=world.avatars[index];
  }
  function lifePanel(body,data,run,exit){
    const {index,unlocked,route,islands}=data.life,wear=data.life.wear.slice();
    const suits=['經典制服','棒球外套','暖橘帽T','森林探險家','書屋學院服','星光樂團服','校隊球衣','班級帽T','天空之城禮服'];
    const goals=['基本款','基本款','基本款','第一座天空橋','書屋 Lv.4','藝術文化島','運動競技島','完成 10 項任務','六座島全開通'];
    const ready=()=>oldSlot&&world?.life&&world.avatars[index]&&!root.hidden;
    const make=(parent,tag,text='',cls='')=>{
      const el=document.createElement(tag);el.textContent=text;el.className=cls;parent.append(el);return el;
    };
    const btn=(parent,name,fn,cls)=>{const b=make(parent,'button',name,cls);b.onclick=fn;return b};
    const page=make(body,'div','','life-page'),card=make(page,'div','','life-profile');
    const preview=make(card,'canvas');preview.width=154;preview.height=186;
    const title=make(card,'strong'),place=make(card,'span'),location=make(card,'small');
    const now=()=>{
      if(!ready()){place.textContent='下課時開放漫遊';location.textContent='';return}
      const a=cityTraffic(world,animTime)[index];
      const island=islands.find(b=>b.id===a.id+3);
      place.textContent=({queue:'等候中',school:'中央校園',visit:'活動中',out:'前往',back:'返回校園'})[a.phase]+(island?' · '+island.name:'');
      location.textContent=a.phase==='queue'?'約 '+a.seconds+' 秒後出發':route?.[1]===oldSlot?'本節指定島嶼':'自由漫遊中';
    };
    now();
    const refresh=setInterval(()=>{if(!page.isConnected){clearInterval(refresh);return}now()},1000);
    const gesture=make(card,'select');gesture.setAttribute('aria-label','打招呼動作');
    for(const value of ['揮手','歡呼','比讚','擊掌','合照'])gesture.add(new Option(value,value));
    const find=btn(card,'找到我',()=>{
      if(!ready())return;
      const label=data.role,act=gesture.value;
      exit();city.locate(index,label,act);
    },'primary');
    find.disabled=!ready();
    const options=make(page,'div','','life-options');
    make(options,'strong','Avatar 2.0　·　全班已解鎖 '+unlocked.filter(Boolean).length+' / '+suits.length);
    function redraw(){
      const g=preview.getContext('2d');g.clearRect(0,0,154,186);
      avatar(g,[...data.avatar,...wear],77,177,5.3,1);
      title.textContent=suits[wear[0]];
    }
    const fields=[['服裝',...suits],['表情','自然','開心','驚喜','眨眼','害羞'],['髮型變化','原造型','雙丸子','自然捲','毛帽'],['隨身物','無','圍巾','斜背包','相機','手帳']];
    fields.forEach(([name,...values],i)=>{
      const row=make(options,'label',name),select=make(row,'select');
      values.forEach((v,j)=>{
        const item=new Option(i?v:v+' · '+(unlocked[j]?'✓ ':'🔒 ')+goals[j],String(j));
        item.disabled=!i&&!unlocked[j];select.add(item);
      });
      select.value=String(wear[i]);select.onchange=()=>{wear[i]=+select.value;redraw()};
    });
    redraw();
    btn(options,'儲存穿搭',()=>run('outfit',{wear}),'primary');
    const travel=make(page,'div','','life-travel');
    make(travel,'strong','這節下課想去哪裡？');
    make(travel,'small','每島四席，客滿輪候。下一節下課恢復自由漫遊。');
    const choices=make(travel,'div');
    for(const b of [{id:0,name:'自由漫遊',open:true},...islands]){
      const selected=(route?.[1]===oldSlot?route[0]:0)===b.id;
      const button=btn(choices,(b.open?'':'🔒 ')+b.name,()=>{
        if(ready())run('travel',{island:b.id,slot:oldSlot});
      },selected?'selected':'');
      button.setAttribute('aria-pressed',String(selected));
      button.disabled=!b.open||!ready();
    }
  }
  function populate(state){
    const previousSlot=world?.life?.slot,previousSince=world?.life?.since;
    model=state;world=state.sky;
    if(world.life){
      world.life.slot=oldSlot;
      world.life.since=previousSlot===oldSlot&&previousSince?previousSince:Array(6).fill(animTime);
    }
    if(civicActive(world,5)){
      const awards=world.city?.events.filter(e=>e[3]==='任務'&&e[0]===state.today)||[];
      const memo='sky-awards:'+localStorage.CLASS_CODE;
      const signature=JSON.stringify(awards);
      if(awards.length&&localStorage.getItem(memo)!==signature){
        localStorage.setItem(memo,signature);celebrate(awards[0][1]);
      }
    }
    const built=world.buildings.filter(b=>b.date).map(b=>b.id);
    world.social=!!state.campus.cityDay?.social;
    const key=JSON.stringify([world.social,civicActive(world,3),civicActive(world,4),civicActive(world,5),world.avatars,world.preferences,built,world.buildings.map(b=>b.level),oldSlot]);
    if(key!==shown){
      const n=world.avatars.length,offset=Number(oldSlot.split('-').at(-1))||0;
      actors=skyAssign(world,Math.floor(offset/10));
      shown=key;
    }
    festival=null;plots(state);city.update();scene.dataset.season=world.city?.season||'';render(0);
    el('skyClass').textContent=world.title;
    el('skyBrand').firstChild.textContent=(world.profile?.['城市名稱']||'天空校園')+' ';
    scene.dataset.theme=world.profile?.['主題']||'櫻花';
    const next=world.buildings.find(b=>!b.date);
    const buildProgress=world.vote?skyBuildProgress(world.vote):world.voteError?
      {title:'建設投票 · 請檢查設定'}:
      {title:next?'共同建設 · '+next.name+'　'+world.points+' / '+next.cost:'全校落成 · '+world.points+' 點',
        max:next?.cost,value:world.points};
    const meter=el('skyMeter');
    meter.hidden=!buildProgress.max;
    if(buildProgress.max){
      meter.max=buildProgress.max;meter.value=buildProgress.value;
      meter.setAttribute('aria-label',buildProgress.title);
    }
    el('skyTarget').textContent=buildProgress.title;
    if(buildProgress.goal){
      const goal=document.createElement('span');
      goal.className='sky-daily-goal';
      goal.textContent=buildProgress.goal;
      el('skyTarget').append(goal);
    }
    const team=el('skyTeam'),duty=state.days.find(d=>d.date===state.today)?.assigned||[];
    team.replaceChildren();
    if(!duty.length)team.textContent='今天免輪值';
    duty.forEach((label,i)=>{
      const card=document.createElement('span'),look=world.team?.[i];
      if(look){
        const portrait=document.createElement('canvas');portrait.width=92;portrait.height=84;
        avatar(portrait.getContext('2d'),look,46,181,5.8,1);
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
    if(!state.sky||!state.campus||failed||state.routine.errors.length||(!window.inV4Trial&&skyClassTime(current))){hide();oldSlot=null;return}
    const slot=state.today+'-'+(current?.start??next?.start??'end');
    if(slot!==oldSlot){simple=false;oldSlot=slot}
    el('skyReturn').hidden=false;
    if(model!==state||shownSlot!==slot){populate(state);shownSlot=slot}
    show(!simple);
    if(festival&&!simple&&!paused&&!document.hidden&&root.offsetWidth&&!document.querySelector('dialog[open]')){
      const {b,key}=festival;festival=null;
      localStorage.setItem(key,'1');openRoom(b,true);
    }
    el('skyTime').textContent=time.slice(0,5);
    el('skyDate').textContent=state.today.slice(5).replace('-',' / ')+'　'+el('homeDay').textContent;
    const hint=state.campus.reminders.find(r=>next&&[next.name,next.subject].includes(r.name))?.note;
    const day=state.campus.cityDay;
    guide.hidden=true;
    if(day){
      const tip=cityGuide(day,time,state.routine.items,state.campus.progress,current);
      guide.hidden=!tip;
      if(tip){
        guideTab=({'求助':'自主求助','挑戰':'每週挑戰'})[tip.key]||'任務';
        const msg=state.routine.steward&&tip.key==='班務'?tip.title+' · 我的任務\n'+tip.note:tip.title+'　›　'+tip.detail+'\n'+tip.note;
        if(guide.textContent!==msg)guide.textContent=msg;
      }
      lastDay=citySky(day,state.today,time);
      if(preview&&Date.now()>=preview.until)preview=null;
      climate=preview?{...lastDay,weather:preview.weather}:lastDay;social=day.social;
      scene.dataset.phase=climate.phase;scene.dataset.weather=climate.weather;
      el('skyDate').textContent+='　'+[climate.phase,climate.weather,preview?'預覽':''].filter(k=>k&&k!=='關閉').join(' · ');
    }
    el('skyPeriod').textContent=[current?.name||(next?'下課時間':'自由時間'),next&&'下一節 '+(next.subject||next.name)].filter(Boolean).join(' · ')+((hint||next?.note)?'\n'+(hint||next.note):'');
    const note=el('homeTasks').querySelector(window.inV4Trial?'p:last-child':'p')?.lastChild?.textContent||el('homeTasks').textContent;
    el('skyNote').textContent=note;
  }
  return {avatar,tick,hide,editor,ballotView,lifePanel,updateLife};
}
if(typeof document!=='undefined')window.SkyCampus=createSkyCampus();
