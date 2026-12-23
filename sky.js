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
  pair('read',garden?301:152,garden?703:662,84);
  pair('talk',729,808,90);
  pair('talk',1113,706);
  put('walk',938,507,1,30);
  put('walk',library?1121:1162,589,-1,library?19:50);
  put('walk',978,778,1,8);
  put('walk',571,635,-1,20);
  put('walk',945,650,1,31);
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
    const {kind,step,blink,beat,shoot}=pose;
    const key=[...look,kind,step,blink,kind==='walk'?0:beat,!!shoot].join('/');
    if(sprites.has(key))return sprites.get(key);
    const tile=document.createElement('canvas');tile.width=48;tile.height=68;
    const g=tile.getContext('2d');
    const [cut,hair,tone,coat,extra]=look,[dark,mid,light]=hairPal[hair],
      [skin,shade]=skinPal[tone],[cloth,fold]=uniform[coat];
    const read=kind==='read',talk=kind==='talk',sport=kind==='ball',bag=!sport&&!read;
    const skirt=(cut===1||cut===2)&&!sport;
    const lift=read?6:sport?2:Math.abs(step)>2?-1:0;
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
      const hip=24+side*4,knee=hip+(read?7:side*(sport?4:1)+side*step),
        foot=read?knee-1:hip+side*(sport?6:1)+side*step*2,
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
    if(bag){
      box(10,27,8,14,'#38456b');box(9,33,6,7,'#273558');
      r(11,34,3,1,'#9ac2df');line(17,28,20,36,2,ink);r(19,31,1,3,'#6d88a9');
    }
    function arm(side){
      const shoulder=side===1?32:17;
      const ex=shoulder+(sport?side*4:side),ey=read?34:shoot?23:35;
      const wave=talk&&side===1&&beat<2;
      const hx=shoot?37:read?side===1?39:26:wave?40:sport?side===1?37:11:shoulder+side*2-side*step;
      const hy=shoot?11:read?35:wave?26+beat*2:sport?34+beat:41-Math.abs(step);
      line(shoulder,29,ex,ey,6,ink);line(ex,ey,hx,hy,5,ink);
      line(shoulder,29,ex,ey,4,cloth);line(ex,ey,hx,hy,3,sport||coat===0?skin:fold);
      box(hx-2,hy-2,5,5,skin);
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
  function editor(body,values,save){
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
  function render(dt){
    animTime+=dt;
    ctx.clearRect(0,0,map.width,map.height);
    for(const b of world.buildings)if(b.date){
      const [x,y]=[[242,653],[1288,638],[1280,300]][b.id];
      if(b.id===2){ctx.fillStyle='#367b53';ctx.fillRect(x-92,y-9,184,15);ctx.fillStyle='#635371';for(let k=0;k<8;k++)ctx.fillRect(x-86+k*10,y+6+k*6,172-k*20,7)}
      building(ctx,b.id,x,y);
    }
    const cast=actors.map((a,i)=>({...skyPose(a,animTime,actors.length),look:a.look,index:i}));
    const players=cast.filter(a=>a.kind==='ball');
    if(players.length===4){
      const jumper=players[2],u=animTime%9;
      if(u>4.28&&u<5.2){
        jumper.shoot=true;jumper.y-=18*Math.sin((u-4.28)/.92*Math.PI);
      }
    }
    const ball=skyBall(players,animTime);
    for(const a of cast.sort((a,b)=>a.y-b.y)){
      const {x,y,size,look,face,kind}=a;
      ctx.fillStyle='#34274a46';ctx.beginPath();ctx.ellipse(x+3,y,12*size,3*size,0,0,7);ctx.fill();
      if(kind==='read'){
        ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(size,size);
        const plank=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
        for(const post of [-15,13])plank(post,-32,3,31,ink);
        for(const h of [-32,-27,-16,-12]){
          plank(-21,h,42,5,'#6b3440');plank(-21,h,42,3,'#d57942');plank(-21,h,42,1,'#ffbc64');
        }
        ctx.restore();
      }
      avatar(ctx,look,x,y,size*2,face,a);
      if(kind==='talk'&&a.beat===0&&face===1){
        ctx.save();ctx.translate(Math.round(x),Math.round(y-size*65));ctx.scale(2,2);
        ctx.fillStyle=ink;ctx.fillRect(5,-13,23,12);ctx.fillRect(9,-2,4,4);
        ctx.fillStyle='#fffdf0';ctx.fillRect(6,-12,21,10);ctx.fillRect(10,-3,2,4);
        ctx.fillStyle='#295780';
        for(let i=0;i<3;i++)ctx.fillRect(10+i*5,-8,3,3);
        ctx.restore();
      }
    }
    if(ball){
      ctx.save();ctx.translate(Math.round(ball.x),Math.round(ball.y));
      ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fillStyle='#ff8537';ctx.fill();
      ctx.strokeStyle='#672939';ctx.lineWidth=2;ctx.stroke();
      ctx.rotate(animTime*3);ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(10,0);
      ctx.moveTo(0,-10);ctx.bezierCurveTo(6,-4,6,4,0,10);
      ctx.moveTo(-6,-8);ctx.bezierCurveTo(-1,-4,-1,4,-6,8);ctx.stroke();ctx.restore();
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
      building(c.getContext('2d'),b.id,150,224);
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
      const refresh=document.createElement('button');refresh.textContent='更新進度';
      refresh.onclick=()=>{el('skyDialog').close();el('homeRefresh').click()};s.append(refresh);
      return;
    }
    dialog('校園建設 · '+world.points+' 點',[
    ['完成班務可累積全班建設點數，達標即自動落成。'],
    ...world.buildings.map(b=>[b.name+'　'+(b.date?b.date+' 已落成':'還差 '+(b.cost-world.points)+' 點')])]);
  };
  function populate(state){
    model=state;world=state.sky;
    const built=world.buildings.filter(b=>b.date).map(b=>b.id);
    const key=JSON.stringify([world.avatars,built,oldSlot]);
    if(key!==shown){
      const n=world.avatars.length,offset=Number(oldSlot.split('-').at(-1))||0;
      actors=skyPlaces(n,built).map((place,i)=>({...place,look:world.avatars[(i+Math.floor(offset/10))%n]}));
      shown=key;
    }
    render(0);
    el('skyClass').textContent=world.title;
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
    if(!state.sky||!state.campus||failed||state.routine.errors.length||skyClassTime(current)){hide();oldSlot=null;return}
    const slot=state.today+'-'+(current?.start??next?.start??'end');
    if(slot!==oldSlot){simple=false;oldSlot=slot}
    el('skyReturn').hidden=false;
    if(model!==state||shownSlot!==slot){populate(state);shownSlot=slot}
    show(!simple);
    el('skyTime').textContent=time.slice(0,5);
    el('skyDate').textContent=state.today.slice(5).replace('-',' / ')+'　'+el('homeDay').textContent;
    const hint=state.campus.reminders.find(r=>next&&[next.name,next.subject].includes(r.name))?.note;
    el('skyPeriod').textContent=[current?.name||(next?'下課時間':'自由時間'),next&&'下一節 '+(next.subject||next.name)].filter(Boolean).join(' · ')+((hint||next?.note)?'\n'+(hint||next.note):'');
    const note=el('homeTasks').querySelector('p')?.lastChild?.textContent||el('homeTasks').textContent;
    el('skyNote').textContent=note;
  }
  return {tick,hide,editor,ballotView};
}
if(typeof document!=='undefined')window.SkyCampus=createSkyCampus();
