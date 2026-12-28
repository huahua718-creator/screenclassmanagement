// Coordinates are in the 1536 x 1024 illustration. Walk inside the plaza only.
function skyClassTime(slot){
  return !!slot&&(slot.period||/上課|午休|自習|考試|測驗/.test((slot.name||'')+(slot.scene||'')));
}
// World coordinates in the original 1536 × 1024 background. A zone reserves
// both the feet of its occupants and the vertical space above them.
function skyPlaces(count,built=[]){
  const garden=built.includes(0),library=built.includes(1);
  const places=[];
  function put(kind,x,y,face=1,range=0){
    places.push({kind,x,y,face,range,phase:places.length*2.39996});
  }
  function pair(kind,x,y,gap=78){
    put(kind,x,y,1);put(kind,x+gap,y+3,-1);
  }
  // Small classes get a walking route first, then complete activity groups.
  put('walk',682,606,1,35);
  pair('talk',421,571);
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
  pair('talk',1113,706);
  put('walk',938,507,1,30);
  put('walk',library?1121:1162,589,-1,library?19:50);
  put('walk',978,778,1,8);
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
  put('walk',628,777,-1,19);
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
  return {x,y,size,face,kind,step,blink,beat:Math.floor(t*1.5+phase)%4};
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
  if(built.length){
    const visitors=places.filter(p=>p.kind!=='ball');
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
      pose.face=Math.cos(u*Math.PI/5)>0?1:-1;pose.step=Math.round(3*Math.sin(t*12+p.pair));
    }
  }
  const actor={...pose,index:p.index,look:p.look};
  const sit=()=>{
    if(p.bench){actor.kind=Math.floor(t/6+p.index)%3===0?'read':'sit';actor.bench=true}
    return actor;
  };
  if(!p.visit)return sit();
  const {id,chair,group,groups}=p.visit;
  const period=32*groups;
  // Leave the first visit slot vacant so garden activities span a full trip.
  const cycle=p.bench||p.petWalk||p.stroll?period*2:period;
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
  return {...actor,x:x+(x2-x)*f,y:y+(y2-y)*f,kind:'walk',
    face:(x2>=x?1:-1)*(u<6?1:-1),step:Math.round(3*Math.sin(18*t)),
    size:home.size*(1-.45*k),alpha:Math.min(1,(1-k)*10)};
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
function createSkyCampus(){
  const el=id=>document.getElementById(id), root=el('skyHome'),map=el('skyActors'),ctx=map.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduce.matches,simple=false,frame=0,last=0,actors=[],model,shown='',world,oldSlot,shownSlot,animTime=0;
  const ink='#1d2041';
  const hairPal=[
    ['#24243c','#3b405f','#646882'],['#51283b','#8c4741','#c27452'],
    ['#90452d','#df893e','#ffca73'],['#213458','#405c89','#80add2'],
    ['#562e59','#955388','#e091bf'],['#636882','#afb8d0','#ebf5ff']];
  const skinPal=[['#ffe1bd','#ef9e83'],['#ffc99e','#db8067'],['#df9666','#ad5b45'],['#ab6848','#7d403b']];
  const uniform=[['#fafbff','#a2b8db'],['#395082','#1e305b'],['#1b988c','#115766'],
    ['#da5251','#912f45'],['#f6b645','#c37234'],['#8561c0','#503984']];
  // Cache poses in native pixel resolution. The main canvas only composites
  // the complete sprites, keeping the number of calls independent of detail.
  const sprites=new Map();
  function sprite(look,pose){
    const {kind,step,blink,beat,shoot,gesture}=pose;
    const key=[...look,kind,step,blink,kind==='walk'?0:beat,!!shoot,gesture].join('/');
    if(sprites.has(key))return sprites.get(key);
    const tile=document.createElement('canvas');tile.width=48;tile.height=68;
    const g=tile.getContext('2d');
    const [cut,hair,tone,coat,base,suit=0,mood=0,style=0,prop=0]=look;
    const extra=suit===4?1:suit===5?3:base===2&&(style||suit===8)?0:base;
    const palette=[null,['#3775b8','#17315a'],['#ff9b54','#af4754'],['#63bb88','#28655c'],['#86385b','#43294f'],['#544374','#241e38'],['#c32f46','#7d1737'],['#30b8ae','#156173'],['#447cdc','#203881']];
    const [dark,mid,light]=hairPal[hair],
      [skin,shade]=skinPal[tone],[cloth,fold]=palette[suit]||uniform[coat];
    const read=kind==='read',seated=read||kind==='sit',talk=kind==='talk'||kind==='sit',sport=kind==='ball',bag=!sport&&!read;
    const skirt=(cut===1||cut===2)&&!sport;
    const lift=seated?6:sport?2:Math.abs(step)>2?-1:0;
    const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    function line(x,y,endX,endY,w,c){
      const n=Math.max(Math.abs(x-endX),Math.abs(y-endY),1);
      for(let i=0;i<=n;i++)r(Math.round(x+(endX-x)*i/n)-(w>>1),Math.round(y+(endY-y)*i/n)-(w>>1),w,w,c);
    }
    function box(x,y,w,h,c){r(x,y,w,h,ink);r(x+1,y+1,w-2,h-2,c)}
    function bands(y,rows,palette){
      rows.forEach((row,i)=>{
        for(let j=0;j<row.length;j++){
          const color=palette[row[j]];
          if(color)r(24-Math.floor(row.length/2)+j,y+i,1,1,color);
        }
      });
    }
    // Two articulated legs, knee bend, high socks and sneaker soles.
    for(const side of [-1,1]){
      const hip=24+side*4,knee=hip+(seated?7:side*(sport?4:1)+side*step),
        foot=seated?knee-1:hip+side*(sport?6:1)+side*step*2,
        heel=60-(side*step<0?Math.abs(step):0);
      const clothLeg=skirt||sport?skin:'#354572';
      line(hip,40+lift,knee,51,7,ink);line(knee,51,foot,heel,6,ink);
      line(hip,40+lift,knee,51,5,clothLeg);line(knee,51,foot,heel,4,skirt?ink:sport?'#f7fbfc':'#293a62');
      line(hip-1,41+lift,knee-1,50,1,skirt?shade:'#59638a');
      box(foot-3,heel,9,5,skirt?'#703942':'#f7f7fc');
      r(foot-2,heel+2,3,1,fold);r(foot+1,heel+1,3,1,'#fff');
    }
    g.save();g.translate(0,lift);
    if(skirt||sport){
      for(let i=0;i<8;i++){
        const width=8+Math.floor(i/2);
        r(24-width,39+i,width*2,1,ink);
        if(i<7)for(let x=25-width;x<23+width;x+=4)r(x,39+i,3,1,'#3d4978');
      }
      r(15,44,18,1,'#67749a');
    }
    // Jacket, pressed collar, ribbon or tie, and a contrasting school crest.
    box(16,25,17,16,cloth);r(15,31,4,9,fold);r(18,38,14,2,fold);
    r(23,26,6,6,shade);r(25,30,3,9,'#fff7df');
    line(20,27,25,32,2,'#fff');line(31,27,27,32,2,'#fff');
    if(skirt){r(22,31,9,3,'#9c2342');r(25,32,3,4,'#e94354')}
    else {r(25,31,3,2,'#ac2344');r(26,33,1,5,'#ec4d4c')}
    r(29,35,2,2,'#ffcd52');r(19,36,2,1,'#fff');
    if(bag&&!suit){
      box(10,27,8,14,'#38456b');box(9,33,6,7,'#273558');
      r(11,34,3,1,'#9ac2df');line(17,28,20,36,2,ink);r(19,31,1,3,'#6d88a9');
    }
    if(suit){
      box(16,27,17,15,cloth);r(17,39,15,2,fold);
      if(suit===1||suit===5){
        r(23,28,4,12,ink);r(24,28,2,12,'#fff');
        for(const x of [18,29])r(x,30,2,9,'#ffe192');
        r(28,32,3,3,'#ffdb61');
      }else if(suit===2||suit===7){
        r(16,26,17,4,fold);r(20,28,10,3,cloth);r(21,30,1,6,'#fff');r(28,30,1,6,'#fff');
        r(20,36,10,3,fold);r(22,36,6,1,cloth);
      }else if(suit===3){
        box(8,25,10,18,'#a96636');box(7,33,10,8,'#ec9e49');r(17,28,3,11,'#71432b');r(28,28,2,11,'#71432b');
        box(23,33,5,4,'#fff5af');
      }else if(suit===4){
        line(18,26,25,33,3,'#ffdd85');line(31,26,25,33,3,'#ffdd85');
        r(24,32,3,8,'#af2f3b');r(28,35,3,2,'#f0bd6c');
      }else if(suit===6){
        r(17,28,2,12,'#fff');r(30,28,2,12,'#fff');r(23,30,5,2,'#fff');r(26,32,2,6,'#fff');
      }else{
        for(let j=0;j<4;j++)r(15-j,32+j*3,20+j*2,3,j===3?'#e1ab40':fold);
        r(24,28,2,15,'#ffe388');r(16,30,17,4,'#fff4cc');box(22,29,6,6,'#3ff4ff');
      }
    }
    if(prop===1||suit===8){r(11,29,14,4,ink);r(12,30,12,2,'#ffbe48');r(10,31,5,8,'#d94f49')}
    if(prop===2){line(18,28,33,40,2,ink);box(25,36,11,8,'#b6693d');r(27,38,7,2,'#ffd786')}
    if(prop===3){line(20,27,24,37,2,ink);box(19,33,12,8,'#96b4db');box(23,34,6,6,'#405270')}
    if(prop===4){box(16,32,15,11,'#9d303b');r(18,34,11,2,'#fff1cc');r(21,38,7,1,'#ffd679')}
    function arm(side){
      const shoulder=side===1?32:17;
      const ex=shoulder+(sport?side*4:side),ey=read?34:shoot?23:35;
      const wave=talk&&side===1&&beat<2;
      let hx=shoot?37:read?side===1?39:26:wave?40:sport?side===1?37:11:shoulder+side*2-side*step;
      let hy=shoot?11:read?35:wave?26+beat*2:sport?34+beat:41-Math.abs(step);
      if(gesture==='歡呼'||(gesture&&side===1)){
        hx=gesture==='擊掌'?46:gesture==='揮手'?39+beat*2:24+side*19;
        hy=gesture==='擊掌'?21+beat*3:gesture==='比讚'?30:13+beat;
      }
      line(shoulder,29,ex,ey,6,ink);line(ex,ey,hx,hy,5,ink);
      line(shoulder,29,ex,ey,4,cloth);line(ex,ey,hx,hy,3,sport||coat===0?skin:fold);
      box(hx-2,hy-2,5,5,skin);if(gesture==='比讚'&&side===1)r(hx-1,hy-6,3,5,skin);
    }
    arm(1);
    // Hair silhouettes and softly shaded face, in three-quarter view.
    g.save();g.translate(0,read||talk&&beat===0?1:0);
    const pal={X:ink,D:dark,M:mid,H:light,S:skin,A:shade};
    if(cut===1){
      box(6,13,10,12,dark);r(7,13,6,10,mid);r(8,15,2,6,light);
      r(5,22,5,5,dark);r(4,26,4,2,mid);r(12,13,4,4,'#ef5661');
    }
    if(cut===2){
      box(12,14,20,19,dark);r(11,22,4,10,mid);r(13,24,1,6,light);
      r(15,31,4,4,dark);r(29,23,6,7,dark);
    }
    bands(5,[
      '.......XXXXXXXX.......',
      '.....XXMMMMMMMMXX.....',
      '...XXMMMMHHMMMMMMXX...',
      '..XMMHHHMMMMMMMMMMMX..',
      '.XMMMHMMMMMMMMHHHMMMX.',
      '.XMHMMMMMMMMMMMHMMMMX.',
      'XMHMMMMMMMMMMMMMMMMMDX',
      'XMMMMMMMMMMMMMMMMDMMDX',
      'XMMMMMMMDMMMMDMMMDDMDX',
      'XMMMMMMDDMMDADMMDAADDX',
      'XMMMMDDAAMDAASDDAASADX',
      'XDMMDDASADASSSASSSSSAX',
      'XDMMDASSSSSSSSSSSSSSSX',
      'XDDMDSSSSSSSSSSSSSSSSX',
      '.XDDDSSSSSSSSSSSSSSSSX',
      '..XADSSSSSSSSSSSSSSSSX',
      '..XASSSSSSSSSSSSSSSSSX',
      '...XDSSSSSSSSSSSSSSSSX',
      '....XASSSSSSSSSSSSSSX.',
      '.....XASSSSSSSSSSSSX..',
      '......XXASSSSSSSSXX...',
      '........XXXXXXXXX.....'
    ],pal);
    if(cut===0){
      line(17,10,15,6,3,mid);line(23,8,26,4,2,dark);r(25,5,5,2,mid);
      r(11,15,4,3,dark);r(12,12,2,3,mid);r(30,12,2,5,dark);
    }
    if(cut===3){r(14,11,20,5,mid);r(15,15,19,1,dark);r(16,15,2,7,dark);r(24,14,1,3,dark);r(33,14,2,4,dark)}
    if(cut===2){line(26,10,17,18,3,mid);r(16,17,2,9,dark);r(16,14,1,6,light)}
    for(const x of [21,30]){
      r(x-1,16,3,1,dark);
      if(blink)r(x-1,20,4,1,ink);
      else{r(x-1,18,4,1,ink);r(x,18,3,4,ink);r(x,21,2,1,'#694453');r(x+1,18,1,1,'#fff')}
    }
    r(19,22,3,1,shade);r(31,22,2,1,shade);r(26,23,3,talk&&beat===0?2:1,'#a04a53');
    if(mood===1||mood===4){
      for(const x of [21,30]){r(x-1,18,5,4,skin);r(x-1,19,5,1,ink);r(x,18,3,1,ink)}
      r(25,23,5,2,'#b23952');
    }
    if(mood===2){r(25,23,4,3,ink);r(26,24,2,1,'#ff8380')}
    if(mood===3){r(29,18,5,4,skin);r(29,20,5,1,ink);r(25,23,5,1,ink);r(29,22,1,1,ink)}
    if(mood===4)for(const x of [18,30]){r(x,21,5,2,'#ff96a3');r(x+1,21,2,1,'#ffd4c1')}
    if(style===1)for(const x of [10,31]){box(x,5,9,8,mid);r(x+2,3,5,3,mid);r(x+1,6,7,5,mid);r(x+2,5,4,2,light);r(x,12,8,2,'#ff709f')}
    if(style===2)for(let j=0;j<5;j++){box(12+j*5,7+j%2*2,7,7,mid);r(14+j*5,8+j%2*2,3,2,light)}
    if(style===3){box(11,6,26,8,fold);r(14,4,20,4,cloth);r(11,10,26,3,cloth);box(21,1,7,5,'#fff8d1')}
    if(suit===6){r(12,13,24,3,'#f9f4e9');r(29,13,3,3,'#fa595e')}
    if(suit===8){r(14,7,21,3,'#fff3b1');for(const x of [15,23,31]){box(x,3,4,6,'#ffbf31');r(x+1,3,2,2,'#fffaeb')}}
    if(extra===1){
      for(const x of [18,28]){r(x,17,8,1,ink);r(x+1,22,6,1,ink);r(x,18,1,4,ink);r(x+7,18,1,4,ink);r(x+1,18,1,2,'#fff')}
      r(25,19,4,1,ink);
    }
    if(extra===2){
      box(14,7,21,7,'#296293');r(17,5,15,6,'#326f9f');r(20,4,9,2,'#204877');
      r(26,7,3,4,'#eaf6ff');r(21,12,19,2,ink);r(22,11,16,1,'#4b96be');
    }
    if(extra===3){r(17,5,14,2,ink);line(17,6,13,14,2,'#394a70');box(11,15,7,9,'#44ccc9');r(13,17,3,5,'#34496c');r(35,17,2,4,ink)}
    if(extra===4){line(15,12,19,15,2,'#ff6588');line(15,15,19,12,2,'#ffc855');r(17,13,2,2,'#fff')}
    g.restore();arm(-1);
    if(read){
      for(let i=0;i<9;i++){
        r(23+i,30+Math.floor(i/3),1,8,'#f5cd75');r(32+i,33-Math.floor(i/3),1,8,'#fff9d3');
        r(23+i,37+Math.floor(i/3),1,2,'#ad3041');r(32+i,40-Math.floor(i/3),1,2,'#c44b43');
      }
      r(31,33,1,8,ink);r(25,35,4,1,'#ad845e');r(34,35,4,1,'#ad845e');
      if(beat===2)line(32,36,35,29,2,'white');
      r(24,36,3,3,skin);r(38,35,3,3,skin);
    }
    g.restore();
    if(sprites.size>=1200)sprites.clear();
    sprites.set(key,tile);return tile;
  }
  function avatar(g,look,x,y,size,face,pose={kind:'still',step:0,beat:0}){
    const scale=size/2;
    g.save();g.imageSmoothingEnabled=false;g.translate(Math.round(x),Math.round(y));
    g.scale(face*scale,scale);g.drawImage(sprite(look,pose),-24,-65);g.restore();
  }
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
    pet.until=animTime+10;pet.title=title;
  }
  let focus=null,cast=[],festival=null;
  const scene=el('skyScene'),panel=el('skyDialog');
  const guide=document.createElement('button');guide.id='skyGuide';guide.hidden=true;
  el('skyPeriod').after(guide);
  let climate={},social=false,guideTab='';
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
  function umbrella(x,y,i){
    ctx.save();ctx.translate(x,y);ctx.fillStyle='#182547';ctx.fillRect(16,-103,4,64);
    for(let j=-5;j<=5;j++){
      const h=Math.round(Math.sqrt(1-(j/6)**2)*30);
      ctx.fillStyle='#132749';ctx.fillRect(j*10-6,-103-h,13,h+5);
      ctx.fillStyle=j%3===0?'#fff6cf':['#fd846c','#4edec8','#ffd866','#ad9cf8'][i%4];
      ctx.fillRect(j*10-4,-101-h,10,h+1);
    }
    ctx.restore();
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
    bg.addColorStop(0,'#232255');bg.addColorStop(1,'#985487');r(0,0,360,200,bg);
    for(let i=0;i<90;i++)r((i*53)%360,(i*61)%126,1,1,'#fff3ce');
    for(let i=0;i<5;i++){
      const k=(t*.6+i*.32)%1;
      for(let j=0;j<16;j++)r(38+i*70+Math.cos(j*.393)*34*k,35+i%2*29+Math.sin(j*.393)*32*k+k*k*12,2,2,['#ffda74','#ffa3c5','#77ffdf'][i%3]);
    }
    g.save();g.translate(180,98);g.scale(.38,.38);building(g,b.id,0,0);g.restore();
    r(0,96,360,104,'#4b507f');
    const n=world.avatars.length,rows=Math.ceil(n/15),scale=Math.min(.82,1.8/rows);
    for(let i=0;i<n;i++){
      const row=Math.floor(i/15),cols=Math.min(15,n-row*15);
      const x=180+(i%15-(cols-1)/2)*23,y=105+(row+1)*88/rows;
      r(x-9,y-1,18,3,'#303053');
      avatar(g,world.avatars[i],x,y-Math.max(0,Math.sin(t*5+i*.6))*5,scale*2,x>180?-1:1,{kind:'talk',beat:Math.floor(t*2+i)%4,step:0});
    }
    for(let i=0;i<58;i++)r(i*83%360,(i*19+28*t)%200,2,3,['#ffd450','#ff9cb9','#74eeff'][i%3]);
  }
  function paintFocus(){
    if(!focus||!panel.open)return;
    const {b,g,status,start}=focus;
    const guests=cast.filter(a=>a.id===b.id&&a.phase==='inside');
    if(start!=null){
      portrait(g,b,animTime-start);
      if(animTime-start>=10)openRoom(b);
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
    canvas.width=360;canvas.height=200;canvas.className='sky-room';
    const status=document.createElement('strong'),bar=document.createElement('div');
    bar.className='sky-actions';
    body.replaceChildren(canvas,status,bar);
    function action(text,fn){
      const btn=document.createElement('button');btn.textContent=text;btn.onclick=fn;bar.append(btn);
    }
    focus={b,g:canvas.getContext('2d'),status,start:celebrate?animTime:null};
    if(celebrate){
      status.textContent=b.date+'　全班 '+world.avatars.length+' 人共同建設';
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
      const g=photo.getContext('2d');g.scale(4,4);portrait(g,b,2);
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
    const b=world.buildings.find(b=>b.date&&b.name===world.vote?.winner&&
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
      cast=actors.map(a=>skyTrip(a,animTime,actors.length));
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
    for(const a of cast.filter(a=>a.phase!=='inside').sort((a,b)=>a.y-b.y)){
      ctx.globalAlpha=a.alpha??1;
      const {x,y,size,look,face,kind}=a;
      ctx.fillStyle='#34274a46';ctx.beginPath();ctx.ellipse(x+3,y,12*size,3*size,0,0,7);ctx.fill();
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
      if(climate.weather==='雨天'&&!a.phase&&kind!=='ball'&&!a.bench)umbrella(x,y+94-size*58,a.index);
      if(climate.weather==='雪天'&&!a.phase){ctx.fillStyle=a.index%2?'#cf4255':'#087976';ctx.fillRect(x-size*10,y-size*35,size*20,7);ctx.fillRect(x+size*5,y-size*35,7,22)}
      if((kind==='talk'||kind==='sit')&&a.beat===0&&face===1){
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
  el('skyMore').onclick=()=>dialog('工具箱',[
    ...(world?.town?.flag?[['班旗票選',()=>campusDesk(true,'班旗票選')]]:[]),
    ...(civicActive(world,5)?[['重播流星慶典',()=>celebrate(world.city?.events.find(e=>e[3]==='任務')?.[1]||'全班一起加油')]]:[]),
    ...(world?.town?[['班級提案與投票',()=>campusDesk(true,'班級提案')]]:[]),
    ['倒數計時',openCountdownTool],['碼表',openStopwatchTool],['課堂抽籤',openLotteryTool],
    ['座位表',openSeating],['班級提醒',openReminders],['今日作息',click('livePeriod')],
    ['值日輪值',click('dutyCard')],['更新資料',click('homeRefresh')],
    ...Array.from(el('workTabs').children,b=>[b.textContent,()=>b.click()])]);
  function ballotView(body,v,submit){
    function add(parent,tag,text,cls=''){
      const node=document.createElement(tag);
      node.className=cls;node.textContent=text;parent.append(node);return node;
    }
    const panel=add(body,'div','','sky-ballot');
    const heading=add(panel,'div','','sky-funds');
    add(heading,'strong',v.winner?v.winner+' · '+v.status:v.name+' · '+v.status);
    add(heading,'b','可用 '+v.balance+' 點');
    add(panel,'p','班務累積 '+v.earned+' 點　已投入 '+v.spent+' 點　｜　'+v.cast+' / '+v.total+' 人投票');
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
      if(won)add(card,'b',v.status==='集資中'?'還差 '+(b.cost-v.balance)+' 點':'已落成');
      if(submit&&v.open&&!v.voted){
        const btn=add(card,'button','投給'+b.name,'primary');
        btn.onclick=()=>{if(confirm('確定投給「'+b.name+'」？每輪一票，送出後無法更改。'))submit(b.id)};
      }
    }
    if(v.open){
      add(panel,'p',(v.voted?'已投票，謝謝參與！':'每人一票，開票後公布結果。')+' 至少 '+v.minimum+' 人參與'+(v.until?'，截止 '+v.until:'，全員投完或老師開票時結算。'));
      if(!submit)add(panel,'button','學生登入投票','primary').onclick=()=>{el('skyDialog').close();campusDesk(true,'建設投票')};
    }else if(['平手','未達門檻'].includes(v.status))add(panel,'p','本輪未扣點，等待老師開啟新一輪。');
    else if(v.status==='集資中')add(panel,'p','完成班務累積點數，達標後自動落成。');
    else if(v.status==='無候選')add(panel,'p','目前沒有可投票的建築。');
  }
  el('skyBuild').onclick=()=>{
    if(world.vote||world.voteError){
      dialog('全班共同建設',[]);
      const s=el('skyDialog').querySelector('section');
      if(world.vote)ballotView(s,world.vote);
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
    const key=JSON.stringify([world.social,civicActive(world,3),civicActive(world,4),world.avatars,world.preferences,built,world.buildings.map(b=>b.level),oldSlot]);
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
    el('skyMeter').max=next?.cost||1;el('skyMeter').value=next?world.points:1;
    el('skyTarget').textContent=next?'共同建設 · '+next.name+'　'+world.points+' / '+next.cost:'全校落成 · '+world.points+' 點';
    const v=world.vote;
    if(v){
      const target=v.options.find(o=>o.name===v.winner);
      el('skyMeter').max=v.status==='集資中'?target.cost:Math.max(1,v.total);
      el('skyMeter').value=v.status==='集資中'?v.balance:v.cast;
      el('skyTarget').textContent=(target?v.winner+' · '+v.status:'建設'+v.status+' '+v.cast+'/'+v.total+' 人')+'　'+v.balance+' 點';
    }else if(world.voteError)el('skyTarget').textContent='建設投票 · 請檢查設定';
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
        const msg=tip.title+'　›　'+tip.detail+'\n'+tip.note;
        if(guide.textContent!==msg)guide.textContent=msg;
      }
      climate=citySky(day,state.today,time);social=day.social;
      scene.dataset.phase=climate.phase;scene.dataset.weather=climate.weather;
      el('skyDate').textContent+='　'+[climate.phase,climate.weather].filter(k=>k&&k!=='關閉').join(' · ');
    }
    el('skyPeriod').textContent=[current?.name||(next?'下課時間':'自由時間'),next&&'下一節 '+(next.subject||next.name)].filter(Boolean).join(' · ')+((hint||next?.note)?'\n'+(hint||next.note):'');
    const note=el('homeTasks').querySelector(window.inV4Trial?'p:last-child':'p')?.lastChild?.textContent||el('homeTasks').textContent;
    el('skyNote').textContent=note;
  }
  return {avatar,tick,hide,editor,ballotView,lifePanel,updateLife};
}
if(typeof document!=='undefined')window.SkyCampus=createSkyCampus();
