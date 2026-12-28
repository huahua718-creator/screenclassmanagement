// Low-resolution pixel art. Landscape and bridges are cached between frames.
function cityArt(g,id,x,y,season='春',open=true){
  g.save();g.translate(x,y);g.globalAlpha=open?1:.59;
  const r=(a,b,w,h,c)=>{g.fillStyle=c;g.fillRect(a,b,w,h)};
  const dark='#222449',gold='#ffce64',leaf={春:'#fc8fb1',夏:'#4fd58e',秋:'#ed8042',冬:'#e6faff'}[season];
  const turf={春:'#99da7a',夏:'#6bd997',秋:'#e5b857',冬:'#ddf8ff'}[season];
  for(let j=0;j<13;j++){
    const w=57-j*4;
    r(-w,j*3,w*2,5,dark);r(-w+2,j*3,w-2,4,'#98606c');r(0,j*3,w-2,4,'#594976');
    if(j%2)r(-w+7,j*3,9,4,'#d18666');
  }
  for(let j=-10;j<=10;j++){
    const w=65-Math.abs(j)*4;
    r(-w-2,j*2,w*2+4,3,dark);r(-w,j*2,w*2,3,j>8?'#39877f':id===7?'#ffe3a3':turf);
  }
  for(let j=0;j<9;j++)r(-14+j%2*3,2*j,26,2,'#fff0c5');
  const tree=(a,b)=>{
    r(a-2,b-16,4,17,'#774445');r(a-9,b-23,19,12,dark);r(a-7,b-27,15,18,dark);
    r(a-8,b-22,17,10,leaf);r(a-6,b-26,13,15,leaf);r(a-5,b-25,8,3,'#fff6bf');
    r(a+2,b-18,6,6,'#15296644');
  };
  function house(a,b,color){
    r(a-18,b-22,36,23,dark);r(a-16,b-19,32,18,'#ffe5ad');
    for(let k=-1;k<=1;k++){r(a+10*k-3,b-14,6,k?8:14,dark);r(a+10*k-2,b-13,4,5,'#80def7')}
    for(let j=0;j<10;j++){
      const w=22-j*2;
      r(a-w-1,b-22-j*2,w*2+2,3,dark);r(a-w,b-22-j*2,w*2,2,color);
      r(a-w,b-22-j*2,w,1,'#ffffff77');
    }
  }
  tree(-40,0);tree(40,0);
  if(id===3){
    tree(-20,-8);tree(22,-4);tree(0,-17);house(0,-9,'#bb5353');
    for(let i=0;i<5;i++)r(-6,i*3-8,12,2,'#a56045');
  }else if(id===4){
    r(-29,-32,58,36,dark);r(-25,-29,50,29,'#824e98');r(-30,-34,60,5,'#fe7979');
    for(let k=-2;k<=2;k++){r(k*12-2,-30,5,4,gold);r(k*12-3,0,10,4,'#e2a774')}
    r(-5,-22,17,3,'white');for(let k of [-5,9]){r(k,-22,3,13,'white');r(k-4,-11,7,5,'white')}
  }else if(id===5){
    r(-35,-9,70,21,dark);r(-34,-8,68,18,'#e87c52');r(-1,-8,2,18,'#fff4df');
    for(const a of [-27,27]){r(a,-30,3,24,dark);r(a-8,-33,19,13,dark);r(a-7,-32,17,11,'white');r(a-5,-24,13,3,'#cb4049')}
  }else if(id===6){
    house(0,0,'#4a598f');
    for(let j=0;j<14;j++){const w=Math.round(Math.sqrt(196-j*j));r(-w,-23-j,2*w,2,'#a6a8ed')}
    for(let j=0;j<17;j++)r(j,-33-j,9,7,dark);
    r(15,-51,11,7,'#81edff');
  }else if(id===7){
    for(let i=0;i<5;i++)r(-8,-39+i*8,16,8,i%2?'#e84e45':'#fff5cb');
    r(-10,-45,20,9,dark);r(-7,-43,14,5,gold);r(-4,-48,8,4,'#ce4843');
    r(15,-4,22,5,'#85454a');for(let j=0;j<12;j++)r(22,-17+j,j+1,1,'#fffef1');
  }else if(id===8){
    house(0,0,'#ab6451');for(let j=-3;j<4;j++)r(j*5-2,-20,5,6,j%2?'#ff6753':'#fff5de');
  }else{
    house(-20,0,'#517cba');house(20,0,'#517cba');house(0,-5,'#ba4764');
    r(-5,-37,10,10,dark);r(-4,-36,8,8,'#fff');r(0,-35,1,4,dark);r(0,-32,3,1,dark);
  }
  for(const j of [-1,1]){r(j*31,15,3,13,'#409683');r(j*30,16,3,7,'#94cd6e')}
  g.restore();
}
const citySites=[[214,103],[586,103],[701,216],[571,337],[229,337],[99,216]];
const cityHub=[400,221];
const citySheet=typeof Image==='undefined'?null:new Image();
const citySchool=typeof Image==='undefined'?null:new Image();
if(citySheet){citySheet.src='archipelago.png';citySchool.src='sky-campus.png'}

// One lap includes every open island. Stagger arrivals evenly across the
// roster; the same position determines both the map and the stage guest list.
function cityTraffic(world,t){
  const open=world.city.islands.filter(b=>b.date).map(b=>b.id-3);
  const n=world.avatars.length,m=open.length;
  const groups=new Map(),plans=[];
  if(world.life?.slot)world.life.routes.forEach((route,index)=>{
    if(!route||route[1]!==world.life.slot||!open.includes(route[0]-3))return;
    const id=route[0]-3;
    if(!groups.has(id))groups.set(id,[]);
    const group=groups.get(id);
    plans[index]={id,rank:group.length};group.push(index);
  });
  const leg=Math.max(30,n*4/m);
  const dwell=Math.min(leg-12,3.85*leg*m/n);
  const travel=6,wait=leg-dwell-2*travel;
  return world.avatars.map((look,index)=>{
    const home=[400+((index%10)-4.5)*14,218+(Math.floor(index/10)%3)*9];
    if(!m)return {look,index,x:home[0],y:home[1],phase:'school',id:-1};
    const offset=t+leg*(index+.43)*m/n;
    const turn=Math.floor(offset/leg),plan=plans[index];
    const id=plan?plan.id:open[turn%m];
    const [x,y]=citySites[id];
    const chair=plan?plan.rank%4:(index+Math.floor(turn/m)*n)%4;
    let u=offset%leg,stay=dwell,period=leg-wait;
    const reserved=groups.get(id)?.length||0;
    if(plan){
      const round=Math.floor(plan.rank/4),rounds=Math.ceil(reserved/4);
      const elapsed=Math.max(0,t-(world.life.since?.[id]??0));
      const cycle=elapsed%(rounds*32);
      u=cycle-round*32-chair*.8;
      stay=17;period=29;
      if(u<0||u>=period)return {look,index,id,phase:'queue',x:home[0],y:home[1],seconds:Math.ceil((round*32+chair*.8-cycle+rounds*32)%(rounds*32))};
    }else if(chair<reserved){
      return {look,index,id:-1,phase:'school',x:home[0],y:home[1]};
    }
    const dx=(chair-1.5)*(id===4?14:20)-(id===4?15:0);
    let phase,k,fade=1;
    if(u<travel){phase='out';k=u/travel}
    else if(u<travel+stay){
      phase='visit';k=1;fade=Math.min(1,(u-travel)/.65,(travel+stay-u)/.65);
    }else if(u<period){phase='back';k=(period-u)/travel}
    else{phase='school';k=0}
    const gate=Math.min(1,k*5),arrival=Math.max(0,1-(1-k)*6);
    const side=x<400?-1:1;
    const ax=home[0]+(400-home[0])*gate,ay=home[1]+(221-home[1])*gate;
    // Differentiate the curved bridge, including both approach ramps.
    const velocity=phase==='out'?1:phase==='back'?-1:0;
    const vx=x-ax+(k<.2?(400-home[0])*5*(1-k):0)+(arrival?6*(dx+Math.sin(t*1.3+index)*3):0);
    const vy=y-ay+(k<.2?(221-home[1])*5*(1-k):0)+Math.PI*Math.cos(k*Math.PI)*(phase==='back'?14:6)+(arrival?6*(chair%2)*4:0);
    return {look,index,id,phase,chair,fade,dx:vx*velocity,dy:vy*velocity,
      x:ax+(x-ax)*k+arrival*(dx+Math.sin(t*1.3+index)*3),
      y:ay+(y-ay)*k+Math.sin(k*Math.PI)*(10+(phase==='back'?4:-4))+arrival*(chair%2)*4,
      face:phase==='visit'?(chair%2?-1:1):side*(phase==='back'?-1:1)};
  });
}
// A tier changes the accent palette, with the running total kept in the ledger.
function flagInk(name){
  return ({翡翠綠:'#078974',海洋藍:'#2162cc',莓果紅:'#cc3257',暮光紫:'#7045bf',暖橘:'#dc6417'})[name]||'#078974';
}
const crestPixels={
  星芒:['0001000','0001000','0011100','1111111','0011100','0001000','0001000'],
  月牙:['0011100','0110000','1100000','1100000','1110001','0111110','0011100'],
  山峰:['0001000','0011100','0010110','0110110','1101011','1000001','1111111'],
  愛心:['0110110','1111111','1111111','1111111','0111110','0011100','0001000'],
  閃電:['0000111','0001110','0011100','0111110','0001100','0011000','0110000']
};
function crest(r,icon,x,y,size,color){
  const pixels=crestPixels[icon]||crestPixels.星芒;
  for(let i=0;i<7;i++)for(let j=0;j<7;j++)if(pixels[i][j]==='1')r(x+j*size,y+i*size,size,size,color);
}
function civicArt(g,id,x,y,tier,t,scale=1,flag){
  const ink='#17264a',gold='#ffd569',light='#fff7df';
  const color=flag&&[1,2].includes(id)?flagInk(flag.color):['#17988b','#e95576','#8064d4','#dd8125','#3984de'][(tier-1)%5];
  g.save();g.translate(Math.round(x),Math.round(y));g.scale(scale,scale);
  function r(a,b,w,h,c){g.fillStyle=c;g.fillRect(Math.round(a),Math.round(b),w,h)}
  function box(a,b,w,h,c){r(a-1,b-1,w+2,h+2,ink);r(a,b,w,h,c)}
  function sparkle(a,b,c){r(a-1,b-5,2,10,c);r(a-5,b-1,10,2,c);r(a-2,b-2,4,4,c)}
  if(id===0){
    for(let i=-24;i<=24;i+=4){
      const h=-9-Math.round(i*i/55);
      box(i,h,4,6,gold);
      if(i%12===0){box(i,h-10,2,10,color);sparkle(i+1,h-11,light)}
    }
  }else if(id===1){
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const a=(i-j)*7,b=-28+(i+j)*4;
      for(let k=-4;k<=4;k++)r(a-7+Math.abs(k)*2,b+k,Math.max(1,15-4*Math.abs(k)),1,(i+j)%2?color:light);
    }
  }else if(id===2){
    box(-16,-40,3,40,gold);box(-21,-2,13,3,ink);sparkle(-15,-40,gold);
    for(let j=0;j<32;j++){
      const h=-36+2*Math.sin(t*3+j*.24);
      r(j-13,h,1,21,ink);r(j-13,h+1,1,19,color);r(j-13,h+16,1,2,gold);
    }
    crest(r,flag?.icon,-5,-34,2,light);
    for(let j=0;j<Math.min(5,tier);j++)r(-11+j*4,-17,2,2,gold);
  }else if(id===3){
    for(const a of [-26,21]){
      box(a,-10,6,10,'#ae6857');
      for(let j=-1;j<7;j+=3){r(a+j,-15,3,6,'#328166');r(a+j,-16,3,3,j===2?gold:'#ff869a')}
    }
    for(const a of [-17,14])box(a,-23,3,24,ink);
    for(let j=0;j<3;j++){box(-21,-25+j*7,42,5,color);r(-20,-25+j*7,40,1,light)}
    box(-24,-8,48,5,'#f8be64');
  }else if(id===4){
    const z=Math.round(Math.sin(t*3)*3);g.translate(0,z);
    box(-11,-32,21,24,light);box(-21,-25,41,16,light);box(-16,-14,31,9,light);
    r(-10,-27,19,20,light);r(-18,-22,36,11,light);
    for(const a of [-8,6])box(a,-21,2,3,ink);
    r(-2,-16,5,2,ink);r(-14,-16,5,2,'#ff94ab');r(10,-16,5,2,'#ff94ab');box(-11,-7,23,4,color);
    box(-9,-34,17,4,color);box(-5,-38,10,4,color);
    r(-8,-35,16,1,gold);sparkle(16,-31,gold);
    for(const side of [-1,1])box(side*19-2,-12+side*3*Math.sin(t*5),5,4,light);
  }else{
    for(let i=0;i<3;i++){
      // Velocity is (-1,+.13). Tail samples follow the opposite vector.
      const hx=-18+i*15,hy=-30+i*9,len=28+i*6;
      for(let j=len;j>=1;j--){
        const dx=j*1.5,dy=-dx*.13;
        r(hx+dx,hy+dy,2,j<8?3:2,j>len*.74?'#ffd49477':j>len*.45?'#ffad74':gold);
        if(j<11)r(hx+dx,hy+dy,2,1,'#fff9ce');
      }
      sparkle(hx,hy,gold);r(hx-2,hy-2,4,4,'#ffffec');
      if(Math.sin(t*5+i)>0)r(hx+22,hy-7,2,2,light);
    }
  }
  g.restore();
}
function civicActive(world,i){
  const b=world.town?.levels[i];return !!(b?.visible&&b.tier);
}
function civicScene(g,world,t,cast,pet){
  skylineLandmark(g,world.profile,t);
  const flag=world.town?.flag;
  if(civicActive(world,1)){
    const tier=world.town.levels[1].tier,limit=Math.min(6,3+tier);
    g.save();g.translate(563,807);g.transform(15,7,-15,7,0,0);
    for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++){
      const d=Math.max(Math.abs(i),Math.abs(j));
      g.fillStyle=d===limit?(i+j)%2?'#ffca61':'#fff2c7':d===limit-1?'#17365a':flagInk(flag?.color);
      g.fillRect(i-.48,j-.48,.96,.96);
    }
    g.restore();
    crest((x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)},flag?.icon,531,777,9,'#fff9df');
  }
  if(civicActive(world,2))civicArt(g,2,446,479,world.town.levels[2].tier,t,3.65,flag);
  if(civicActive(world,3))civicArt(g,3,774,818,world.town.levels[3].tier,t,3.9);
  if(civicActive(world,4)){
    const near=cast.filter(a=>!a.phase&&a.kind==='walk'&&a.x>800&&a.x<1060&&a.y>570);
    const friend=t%20<14&&(near.find(a=>a.index===pet.id)||near[0]);
    pet.id=friend?.index;
    const x=friend?friend.x+87:1150,y=friend?friend.y+36:787;
    const dt=Math.max(0,Math.min(.1,t-pet.t));pet.t=t;
    const k=Math.min(1,dt*175/Math.max(1,Math.hypot(x-pet.x,y-pet.y)));
    pet.x+=(x-pet.x)*k;pet.y+=(y-pet.y)*k;
    g.fillStyle='#18244d44';g.fillRect(pet.x-41,pet.y,82,8);
    civicArt(g,4,pet.x,pet.y,world.town.levels[4].tier,t,2.75);
    if(world.profile?.['吉祥物']){
      g.save();g.textAlign='center';g.font='bold 22px sans-serif';
      const label=world.profile['吉祥物'].slice(0,8),width=g.measureText(label).width+24;
      g.fillStyle='#152b4df2';g.fillRect(pet.x-width/2,pet.y+7,width,32);g.fillStyle='#ffe6a2';g.fillText(label,pet.x,pet.y+31);g.restore();
    }
    if(friend&&Math.hypot(x-pet.x,y-pet.y)<30){
      friend.gesture='揮手';
      crest((x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)},'愛心',pet.x-77,pet.y-129+6*Math.sin(t*4),4,'#ff4779');
    }
  }
  if(civicActive(world,5)){
    const show=t<pet.until;
    for(let i=0;i<(show?16:3);i++){
      const u=(t*(show?325:152)+i*(show?379:123))%1860;
      civicArt(g,5,1680-u,45+u*.13+(i%3)*47+(show?(i*137)%425:0),world.town.levels[5].tier,t,2.4);
    }
    if(show){
      g.fillStyle='#152953ed';g.fillRect(495,105,546,69);
      g.textAlign='center';g.font='bold 34px sans-serif';g.fillStyle='#ffdf79';
      g.fillText('共同達標  ·  '+pet.title,768,151,510);g.textAlign='start';
    }
  }
}
function cityLandscape(world){
  const c=document.createElement('canvas');c.width=1600;c.height=840;
  const g=c.getContext('2d'),{season,islands}=world.city;
  g.scale(2,2);
  const bg=g.createLinearGradient(0,0,0,420);
  bg.addColorStop(0,({森林:'#007d77',魔法:'#652392',星空:'#232267',海洋:'#026699',蒸汽:'#a44626'})[world.profile?.['主題']]||({春:'#2599ee',夏:'#117fe3',秋:'#b275b7',冬:'#226cce'})[season]);
  bg.addColorStop(.6,'#71d5ff');bg.addColorStop(1,'#cdefff');
  g.fillStyle=bg;g.fillRect(0,0,800,420);
  // Soft stepped cloud banks with a clear patch of sky behind the school.
  for(let i=0;i<40;i++){
    const x=(i*293)%950-86,y=(i*97)%453;
    const scale=.45+(i*17%13)/14;
    g.save();g.translate(x,y);g.scale(scale,scale);
    for(let j=0;j<7;j++){
      const radius=11+(i*23+j*7)%17;
      const cy=4*Math.sin(i+j*2)-radius*.72;
      for(let h=0;h<3;h++){
        g.fillStyle=['#9dcfff','#d9f1ff','#ffffff'][h];
        for(let k=-radius;k<=radius;k+=2){
          const height=Math.round(Math.sqrt(radius*radius-k*k)*.52);
          g.fillRect(j*19+k,cy-height+8-h*4,2,2*height+2);
        }
      }
    }
    g.restore();
  }
  for(let i=0;i<18;i++){
    const x=i*179%800,y=i*59%420;g.fillStyle='#457cb7';g.fillRect(x,y,16,3);
    for(let j=0;j<6;j++)g.fillRect(x+j,y+3+j,15-2*j,2);
    g.fillStyle='#8ae070';g.fillRect(x,y-1,16,3);
  }
  if(citySchool.complete&&citySchool.naturalWidth){
    g.save();g.translate(400,221);g.scale(.158,.158);
    g.translate(-768,-650);g.beginPath();
    const outline=[[8,659],[5,561],[47,473],[14,354],[117,266],[175,189],[353,196],[485,109],[691,81],[720,56],[897,70],[925,132],[1115,156],[1206,258],[1210,367],[1301,373],[1301,311],[1384,307],[1382,400],[1515,478],[1520,658],[1400,807],[1250,978],[760,1045],[225,929]];
    for(const [x,y] of outline)g.lineTo(x,y);g.closePath();g.clip();
    g.drawImage(citySchool,0,0);g.restore();
  }else cityArt(g,0,400,221,season);
  islands.forEach((b,i)=>{
    const [x,y]=citySites[i];
    g.save();if(!b.date)g.filter='saturate(0.25) brightness(0.8)';
    if(citySheet.complete&&citySheet.naturalWidth){
      g.drawImage(citySheet,i%3*512,Math.floor(i/3)*512,512,512,x-86,y-(i===3||i===4?92:101),172,(i===3||i===4?146:160));
    }else cityArt(g,b.id,x,y,season,!!b.date);
    g.restore();
  });
  islands.forEach((b,i)=>{
    const [x,y]=citySites[i],d=Math.hypot(x-400,y-221);
    const start=i===2||i===5 ? .34:.23,end=i===2||i===5 ? .8:i<2 ? .89:.78;
    function at(k,dy=0){return [Math.round(400+(x-400)*k),Math.round(221+(y-221)*k+10*Math.sin(k*Math.PI))+dy]}
    const path=(dy,width,color)=>{
      g.strokeStyle=color;g.lineWidth=width;g.beginPath();
      for(let j=0;j<=40;j++)g.lineTo(...at(start+(end-start)*j/40,dy));g.stroke();
    };
    if(!b.date){g.setLineDash([3,5]);path(0,2,'#ffffff');g.setLineDash([]);return}
    path(3,16,'#253452');path(2,14,'#83494a');path(0,12,'#ffc36a');
    for(let j=0;j<=Math.floor(d*(end-start)/4);j++){
      const k=start+j*4/d,[a,z]=at(k);
      g.fillStyle='#b56c3b';g.fillRect(a,z-5,1,11);
      if(j%5===0)for(const sign of [-1,1]){
        g.fillStyle='#39315c';g.fillRect(a-1,z+sign*6-8,3,10);
        g.fillStyle='#ffed89';g.fillRect(a-1,z+sign*6-8,2,3);
      }
    }
    path(-11,1,'#534064');path(4,1,'#734041');
    const lights=world.town?.levels[0];
    if(lights?.visible&&lights.tier){
      path(-11,2,({金色:'#ffc135',冰藍:'#49f2ff',粉紅:'#ff77be'})[world.profile?.['橋燈']]||['#ffc135','#84f1ff','#ff9bd6'][(lights.tier-1)%3]);
      for(let j=0;j<=7;j++){
        const [a,z]=at(start+(end-start)*j/7,-11);
        g.fillStyle='#ffef96';g.fillRect(a-1,z-5,3,11);g.fillRect(a-5,z-1,11,3);
        g.fillStyle='white';g.fillRect(a-1,z-1,3,3);
      }
    }
  });
  return c;
}
function createCity({panel,dialog,avatar,building,getWorld,getTime,openRoom}){
  let draw=null,stateKey;
  const button=document.createElement('button');
  button.id='skyCity';button.hidden=true;document.getElementById('skyScene').append(button);
  const make=(p,tag,title='',cls='')=>{
    const n=document.createElement(tag);n.className=cls;n.textContent=title;p.append(n);return n;
  };
  const action=(p,title,fn,cls='')=>{const b=make(p,'button',title,cls);b.onclick=fn;return b};
  const activities=['樹屋野餐','露天音樂會','傳球投籃','星空探索','碼頭釣魚','咖啡午茶'];
  let locator=null,expiry;
  function locate(index,seat,gesture){
    if(!getWorld()?.avatars[index])return;
    clearTimeout(expiry);
    locator={index,seat,gesture,start:getTime()};
    show();
    expiry=setTimeout(()=>{locator=null;if(panel.open&&draw)draw()},12000);
  }
  function mark(g,cast,t){
    if(!locator)return;
    const a=cast.find(a=>a.index===locator.index);
    if(!a)return;
    const {seat,gesture,start}=locator,dt=t-start;
    const x=Math.round(a.x),y=Math.round(a.y);
    g.save();
    g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.ellipse(x,y,15,6,0,0,Math.PI*2);g.stroke();
    g.strokeStyle='#ff9f00';g.lineWidth=2;g.stroke();
    if(locator.peer===undefined)locator.peer=cast.filter(p=>p.index!==a.index).sort((p,q)=>Math.hypot(p.x-x,p.y-y)-Math.hypot(q.x-x,q.y-y))[0]?.index;
    const peer=cast.find(p=>p.index===locator.peer);
    const bx=x>400?x-155:x+24,by=Math.min(305,Math.max(10,y-85));
    g.fillStyle='#10284cf5';g.fillRect(bx,by,130,98);
    g.fillStyle='#ffd66d';g.fillRect(bx,by,130,3);
    g.font='bold 12px sans-serif';g.textAlign='center';
    g.fillText(seat+' · '+gesture,bx+65,by+18);
    const pair=peer&&['擊掌','合照'].includes(gesture);
    const wave=Math.sin(dt*7),beat=Math.floor(dt*3)%4;
    const pose={kind:'talk',beat,step:0,gesture,blink:dt%3<.1};
    const jump=gesture==='歡呼'?Math.max(0,wave)*9:0;
    avatar(g,a.look,bx+(pair?42:65),by+89-jump,2,1,pose);
    if(pair)avatar(g,peer.look,bx+88,by+89,2,-1,pose);
    if(gesture==='擊掌'&&beat<2){g.fillStyle='#ffde62';g.fillText('✦',bx+65,by+34)}
    if(gesture==='合照'&&dt<.3){g.fillStyle='#ffffffaa';g.fillRect(bx,by,130,98)}
    g.strokeStyle='#ffd551';g.lineWidth=1.5;g.beginPath();g.moveTo(bx+(bx<x?130:0),by+46);g.lineTo(x,y-36);g.stroke();
    g.fillStyle='#ffdb60';g.fillRect(x-3,y-39,6,6);g.fillRect(x-1,y-33,2,3);
    g.restore();
  }
  panel.addEventListener('close',()=>{locator=null;draw=null});
  function show(tab=0,selected=-1){
    const w=getWorld(),city=w.city;
    if(!city)return;
    if(!panel.open)dialog('',[]);
    panel.querySelector('b').textContent=w.title+'　·　'+(w.profile?.['城市名稱']||'我們的天空之城');
    const body=panel.querySelector('section');body.replaceChildren();draw=null;
    const nav=make(body,'div','','city-nav');
    ['群島地圖','建築升級','共同任務','回憶館',...(w.town?['城市建設']:[])].forEach((label,i)=>action(nav,label,()=>show(i),i===tab?'chosen':''));
    const page=make(body,'div','','city-page');
    const footer=make(body,'div','','city-foot');
    const project=w.vote?.status==='集資中'?w.vote:null;
    const open=city.islands.filter(b=>b.date);
    const vote=()=>{panel.close();document.getElementById('skyBuild').click()};
    if(tab===0){
      const field=make(page,'div','','city-field'),canvas=make(field,'canvas');
      canvas.width=1600;canvas.height=840;
      const g=canvas.getContext('2d',{alpha:false});
      let base=cityLandscape(w);
      if(!citySheet.naturalWidth||!citySchool.naturalWidth)Promise.all([citySheet.decode(),citySchool.decode()]).then(()=>{
        if(canvas.isConnected){base=cityLandscape(w);draw?.()}
      }).catch(()=>{});
      g.scale(2,2);
      city.islands.forEach((b,i)=>{
        const [x,y]=citySites[i];
        const label=action(field,b.name+(b.date?' ›':b.disabled?' · 停用':' · '+b.cost),()=>show(0,i),'city-pin'+(b.date?' live':'')+(i===selected?' picked':''));
        label.style.left=(x+(i===0?-28:i===1?28:0))/8+'%';label.style.top=(y+37)/4.2+'%';
      });
      const item=city.islands[selected];
      const summary=make(footer,'span',city.season+'季　'+open.length+' / 6 座橋通車　·　可用 '+(w.vote?.balance??w.points)+' 點');
      if(item)summary.textContent=item.name+' · '+activities[selected]+'　'+(item.date?item.date+' 通橋':item.disabled?'老師已停用':item.cost+' 點（含天空橋）');
      else if(project)summary.textContent+='　集資中 · '+project.winner;
      if(item?.date)action(footer,'前往島嶼',()=>visit(item,selected));
      action(footer,'建設投票',vote);
      draw=()=>{
        const t=getTime();g.drawImage(base,0,0,800,420);
        const lights=civicActive(w,0),hour=new Date().getHours(),night=hour>=18||hour<6;
        if(lights&&night){
          g.fillStyle='#10134e80';g.fillRect(0,0,800,420);
          city.islands.forEach((b,i)=>{
            if(!b.date)return;
            const [x,y]=citySites[i],start=i===2||i===5 ? .34:.23,end=i===2||i===5 ? .8:i<2 ? .89:.78;
            for(let j=0;j<=7;j++){
              const k=start+(end-start)*j/7,a=400+(x-400)*k,z=210+(y-221)*k+10*Math.sin(k*Math.PI);
              g.fillStyle='#ffbf424d';g.fillRect(a-6,z-6,12,12);
              g.fillStyle='#fff191';g.fillRect(a-5,z-1,11,3);g.fillRect(a-1,z-5,3,11);
              g.fillStyle='#fff';g.fillRect(a-1,z-1,3,3);
            }
          });
        }
        const cast=cityTraffic(w,t).sort((a,b)=>a.y-b.y);
        for(const a of cast)if(a.phase==='out'){
          const other=cast.find(b=>b.id===a.id&&b.phase==='back'&&Math.hypot(a.x-b.x,a.y-b.y)<24);
          if(other)a.wave=other.wave=true;
        }
        for(const a of cast){
          const walking=['out','back'].includes(a.phase);
          if(lights&&walking){
            for(let j=0;j<4;j++){
              const x=a.x-a.face*(5+j*4),y=a.y-3+Math.sin(t*7+j)*3;
              g.fillStyle=j%2?'#ffec76':'#8efffc';g.fillRect(x-2,y,5,1);g.fillRect(x,y-2,1,5);
            }
          }
          g.fillStyle='#0b254066';g.fillRect(a.x-5,a.y-1,10,2);
          avatar(g,a.look,a.x,a.y,walking ? .68:.81,a.face||1,
            {kind:walking?'walk':a.id===0?'read':'talk',dx:a.dx,dy:a.dy,gesture:a.wave?'揮手':'',step:walking?Math.round(Math.sin(t*13+a.index)*3):0,beat:Math.floor(t*2+a.index)%4});
        }
        mark(g,cast,t);
        for(let i=0;i<38;i++){
          g.fillStyle=city.season==='秋'?'#ffb349':city.season==='春'?'#ffb7d6':'#ffffffbd';
          g.fillRect((i*89+t*7)%800,(i*43+t*10)%420,2,2);
        }
      };
      draw();
    }else if(tab===1){
      const cards=make(page,'div','','city-cards');
      for(const b of w.buildings){
        const card=make(cards,'div'),c=make(card,'canvas');c.width=300;c.height=260;
        building(c.getContext('2d'),b.id,150,238,b);
        make(card,'strong',b.name+' · '+(b.date?'Lv.'+b.level:'未落成'));
        make(card,'p',b.date?(b.style||'經典')+'　'+(b.level===4?'最高等級':'下階 Lv.'+(b.level+1)):'先投票完成初建');
        if(b.date)action(card,'進入建築',()=>{draw=null;openRoom(b)});
      }
      make(footer,'span','逐級擴建　·　木造、學院、玻璃、魔法四種外觀');
      action(footer,'投票選外觀',vote);
    }else if(tab===4){
      const cards=make(page,'div','','city-cards civic-gallery');
      w.town.levels.forEach((b,i)=>{
        const card=make(cards,'div'),c=make(card,'canvas');c.width=240;c.height=132;
        civicArt(c.getContext('2d'),i,120,112,b.tier||1,0,2.4,w.town.flag);
        make(card,'strong',b.name+(i===2&&w.town.flag?' · '+w.town.flag.color+' '+w.town.flag.icon:''));
        make(card,'div',b.tier?'Lv.'+b.tier+(b.visible?' · 已展示':' · 已收藏'):'尚未建設');
      });
      make(footer,'span',w.town.complete?'全城滿級　·　每輪可再提升一級，外觀隨等級變化':'六島通橋且三棟建築滿級後開放');
      action(footer,'建設投票',vote);
    }else if(tab===2){
      for(const a of city.tasks){
        const row=make(page,'div','','city-line');
        make(row,'strong',a.name);make(row,'span',a.type+'　'+a.value+' / '+a.goal);
        const bar=make(row,'progress');bar.max=a.goal;bar.value=a.done?a.goal:a.value;
        make(row,'b',(a.done?'✓ 已獲得 ':'解鎖 ')+a.prize);
      }
      make(footer,'span','本週任務每週一重新計算，已獲得的裝飾會保留。');
      action(footer,'看班級回憶',()=>show(3));
    }else{
      if(!city.events.length)make(page,'p','第一次開票、落成或達成任務後，故事將從這裡開始。');
      for(const [date,name,note,type] of city.events){
        const line=make(page,'div','','city-event');
        make(line,'time',date);make(line,'b',type);make(line,'strong',name);make(line,'span',note);
      }
      make(footer,'span',city.events.length+' 則回憶　·　'+w.avatars.length+' 位同學');
      action(footer,'下載班級紀念海報',()=>poster(w));
    }
    function visit(item,id){
      page.replaceChildren();footer.replaceChildren();
      const c=make(page,'canvas','','city-visit');c.width=400;c.height=188;
      const info=make(footer,'span'),label=item.name+' · '+activities[id];
      let lastCount=-1;
      const update=n=>{if(lastCount!==n){info.textContent=label+'　｜　'+(n?n+' 人活動中':'等待同學過橋');lastCount=n}};
      action(footer,'返回群島',()=>show(0,id));
      draw=islandStage(c,id,w,avatar,getTime,update);draw();
    }
  }
  function poster(w){
    const c=document.createElement('canvas');c.width=1600;c.height=1800;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.fillStyle='#102847';g.fillRect(0,0,1600,1800);
    g.textAlign='center';g.fillStyle='#ffe7a9';g.font='bold 66px sans-serif';g.fillText(w.title+' · '+(w.profile?.['城市名稱']||'我們的天空之城'),800,88,1480);
    g.font='30px sans-serif';g.fillText(w.profile?.['班級宣言']||'',800,132,1420);
    g.drawImage(cityLandscape(w),0,150,1600,825);
    const n=w.avatars.length,rows=Math.max(1,Math.ceil(n/15));
    w.avatars.forEach((look,i)=>avatar(g,look,800+(i%15-(Math.min(15,n-15*Math.floor(i/15))-1)/2)*100,985+(1+Math.floor(i/15))*370/rows,Math.min(4.5,10/rows),i%15<8?1:-1));
    g.font='bold 38px sans-serif';g.fillText(n+' 位同學　·　'+w.city.events.length+' 則回憶　·　'+w.city.islands.filter(b=>b.date).length+' 座天空橋',800,1430);
    g.font='34px sans-serif';g.fillStyle='white';
    w.city.events.slice(0,4).forEach(([date,name,note,type],i)=>g.fillText([date,type,name,note].join('　'),800,1515+65*i,1450));
    const link=document.createElement('a');link.download='我們的天空之城.png';link.href=c.toDataURL();link.click();
  }
  button.onclick=()=>show();
  return {locate,tick(){if(panel.open&&draw)draw()},update(){
    const city=getWorld().city;button.hidden=!city;
    const nextKey=JSON.stringify([city,getWorld().town,getWorld().profile,getWorld().avatars,getWorld().vote?.balance]);
    if(!city){if(panel.open&&draw)panel.close();return}
    if(city)button.textContent='天空之城　'+city.season+'季 · '+city.islands.filter(b=>b.date).length+'/6';
    if(panel.open&&draw&&stateKey!==nextKey)show();
    stateKey=nextKey;
  }};
}


// Draw the scenery once per visit, then composite the actors and props.
function islandStage(canvas,id,world,avatar,clock,update=()=>{}){
  const background=document.createElement('canvas');
  canvas.width=background.width=480;canvas.height=background.height=232;
  let g=background.getContext('2d');
  const ink='#20203e',wood='#753853',cream='#fff1bd',gold='#ffba45',pink='#fe7299',aqua='#61eced';
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
  const box=(x,y,w,h,c)=>{r(x-2,y-2,w+4,h+4,ink);r(x,y,w,h,c)};
  function disk(x,y,s,c){
    for(let j=-s;j<=s;j+=2){
      const w=Math.round(Math.sqrt(s*s-j*j));r(x-w,y+j,2*w,2,c);
    }
  }
  function line(x,y,X,Y,c,width=2){
    const n=Math.ceil(Math.max(1,Math.abs(X-x),Math.abs(Y-y))/width);
    for(let i=0;i<=n;i++)r(x+(X-x)*i/n,y+(Y-y)*i/n,width,width,c);
  }
  const night=id===1||id===3,sea=id===4;
  const sky=g.createLinearGradient(0,0,0,150);
  sky.addColorStop(0,['#328ac1','#392372','#3182cc','#101644','#128dd4','#eb7383'][id]);
  sky.addColorStop(.74,['#a1eff6','#f68793','#8ddafe','#5954b9','#9bfbfa','#ffc680'][id]);
  sky.addColorStop(1,cream);r(0,0,480,232,sky);
  disk(344,45,24,night?'#fffada':'#fff4ab');
  if(night)for(let i=0;i<96;i++)r(i*107%480,i*59%101,2,2,'#fffeee');
  for(let j=0;j<15;j++){
    const x=j*139%560-60,y=j*67%90+19;
    for(let k=0;k<5;k++)r(x+k*9,y-k*3,95-17*k,4,night?'#ffacc430':'#ffffff99');
  }
  for(let i=0;i<50;i++){
    const h=9+i*31%43;
    r(i*10,145-h,11,h,night?'#2b2861':'#5189b7');
    for(let j=0;j<h-4;j+=7)r(i*10+2,148-h+j,4,3,night?gold:'#aee6fc');
  }
  const season=world.city.season;
  function tree(x,y,s){
    const leaf=({春:'#ff9dc4',夏:'#68d58d',秋:'#ff9648',冬:'#bbeaff'})[season];
    box(x-5,y-s,10,s,'#924758');
    for(let j=0;j<8;j++){
      const a=x+(j*17%35)-16,b=y-s+j*11%24-15;
      disk(a,b,18,ink);disk(a,b-2,16,'#246678');disk(a,b-6,14,leaf);
      r(a-7,b-15,10,4,'#fff9ce');r(a+6,b-9,4,4,'#fff9ce');
    }
  }
  function fence(){
    for(let i=0;i<18;i++)box(i*29,124,5,30,wood);
    box(0,121,480,5,'#d88956');r(0,121,480,2,cream);
  }
  fence();
  for(let i=0;i<10;i++){
    r(0,150+i*9,480,9,ink);
    r(0,150+i*9,480,8,night?'#655186':i%2?'#df935a':'#fac57b');
    for(let j=0;j<9;j++)r(j*69-i%3*23,150+i*9,2,8,wood);
  }
  function lamps(){
    for(let j=0;j<480;j+=2){
      const y=9+Math.abs(Math.sin(Math.PI*j/240))*25;
      r(j,y,2,2,ink);
      if(j%24===0){r(j,y,2,7,ink);disk(j,y+9,7,'#ffda6844');disk(j,y+9,4,cream)}
    }
  }
  if(id===0){
    r(0,145,480,90,'#67ac66');
    for(let i=0;i<280;i++)r(i*71%480,147+i*37%84,5,3,i%6?'#90cc71':cream);
    for(const x of [20,75,147,244,354,423,470])tree(x,148,64+x%35);
    box(75,58,111,63,'#c8764b');
    for(let i=0;i<10;i++)r(76,60+i*6,109,2,'#9e4a3b');
    for(let i=0;i<18;i++){r(57+i*3,60-i*2,147-i*6,3,ink);r(60+i*3,60-i*2,141-i*6,2,i%4?'#c33d47':'#fe8556')}
    for(const x of [86,148]){box(x,76,23,29,gold);r(x+10,76,3,29,wood);r(x,89,23,3,wood)}
    box(65,115,133,6,wood);box(121,84,18,32,wood);
    for(let i=0;i<6;i++)r(117,123+i*4,26,2,cream);
    for(let j=0;j<6;j++)for(let i=0;i<32;i++)r(48+i*12,162+10*j,12,10,(i+j)%2?'#e75d64':'#ffe7bd');
    lamps();
  }else if(id===1){
    for(let j=0;j<2;j++){
      const x=j*418+7;
      for(let k=0;k<2;k++){box(x,59+k*52,46,49,'#2f2b55');disk(x+23,84+k*52,18,ink);disk(x+23,84+k*52,13,'#635999');disk(x+23,84+k*52,6,pink)}
    }
    box(0,0,480,13,ink);
    for(let j=0;j<9;j++){box(10+j*55,9,18,10,'#4e4770');r(12+j*55,18,14,4,j%2?pink:aqua)}
    box(140,47,200,42,'#302251');g.fillStyle=cream;g.font='bold 24px monospace';g.fillText('SKY LIVE',181,77);
    lamps();
  }else if(id===2){
    r(0,150,480,82,'#207d87');r(25,157,430,70,'#d96b45');
    for(const y of [157,224])r(24,y,431,3,cream);
    r(237,157,4,70,cream);disk(240,191,30,cream);disk(240,191,27,'#ca664c');
    box(438,69,7,119,ink);box(393,39,76,51,'#ecffff');box(410,56,37,28,'#ef6151');r(413,59,31,22,'#d1f8ff');
    for(let i=0;i<6;i++){line(388+i*5,85,394+i*3,105,cream);r(391,90+i*3,20,1,cream)}
    box(386,82,30,4,'#ef663a');
    box(29,36,88,45,ink);g.fillStyle=gold;g.font='bold 19px monospace';g.fillText('24 : 24',34,65);
    tree(10,150,49);tree(142,148,51);
  }else if(id===3){
    for(let j=0;j<3;j++){
      disk(48,110,46-j*4,[ink,'#858fd4','#40457d'][j]);
    }
    box(0,101,102,51,'#4a508d');line(44,83,89,46,ink,13);line(47,83,89,46,'#a7cffa',7);
    for(let i=0;i<6;i++)r(6+i*16,113,7,16,aqua);
    for(let j=0;j<6;j++)line(136+j*25,35+15*Math.sin(j*2),161+j*25,35+15*Math.sin((j+1)*2),'#85b5dc',1);
  }else if(sea){
    r(0,100,480,135,'#1385b7');r(0,121,480,111,'#19b5c1');
    for(let j=0;j<90;j++)r(j*47%480,102+j*33%129,6+j%17,2,'#6eeae1');
    for(let i=0;i<5;i++)box(49-i*2,39+i*14,22+i*4,14,i%2?'#e95f5f':cream);
    box(44,23,32,16,gold);box(40,19,40,4,wood);disk(60,17,7,wood);
    for(let i=0;i<12;i++)box(16+i*37,153,35,29,'#cc7746');
    for(let j=0;j<6;j++)box(28+81*j,177,9,26,wood);
  }else{
    for(let i=0;i<4;i++){box(12+i*120,16,96,112,'#833e49');r(17+i*120,21,86,101,'#ffc473');r(58+i*120,21,5,101,wood);r(17+i*120,67,86,5,wood)}
    for(let i=0;i<24;i++){r(i*20,0,20,33,i%2?'#dc5251':'#fff1c0');disk(i*20+10,32,10,i%2?'#dc5251':'#fff1c0')}
    box(145,42,190,42,'#36444a');g.fillStyle=cream;g.font='bold 21px monospace';g.fillText('CLOUD CAFE',177,71);
    tree(14,155,48);tree(466,155,48);
  }
  // Prepaint the telescope pivots and the full sweep of the barrels once.
  let scopes;
  if(id===3){
    scopes=document.createElement('canvas');scopes.width=64*17;scopes.height=52;
    g=scopes.getContext('2d');
    for(let j=0;j<=16;j++){
      g.save();g.translate(64*j+16,35);g.rotate(-.5+(j-8)*.0225);
      box(-9,-6,42,12,'#7c85c2');r(-7,-4,35,4,'#fff');box(27,-9,8,18,aqua);g.restore();
    }
  }
  g=canvas.getContext('2d',{alpha:false});g.imageSmoothingEnabled=false;
  const start=clock();
  const fixed=world.avatars.slice(0,4).map((look,chair)=>({look,chair,fade:1}));
  return ()=>{
    const now=clock(),t=now-start;
    const guests=world.city.islands?cityTraffic(world,now).filter(a=>a.id===id&&a.phase==='visit'):fixed;
    update(guests.length);
    g.drawImage(background,0,0);
    const beat=Math.floor(t*3)%4;
    if(id===1)for(let i=0;i<5;i++){
      const x=i*110+20,z=x+Math.sin(t+i)*75;
      g.fillStyle=i%2?'#ff8aca42':'#86ffff40';g.beginPath();g.moveTo(x,20);g.lineTo(z-36,186);g.lineTo(z+36,186);g.fill();
    }
    if(id===3){
      for(let i=0;i<7;i++)disk(136+i*25,35+15*Math.sin(i*2),2+(beat===i%4?2:0),cream);
      const x=t*105%640;line(x,8+x*.18,x+36,15+x*.18,'#9aadff');disk(x+36,15+x*.18,2,'#fff');
    }
    const u=t%8,players=[];
    guests.forEach(({look,chair:i,fade})=>{
      g.globalAlpha=fade;
      const f=id===2?1:i%2?-1:1;
      const x=id===2?56+i*96+9*Math.sin(t*3+i):78+108*i;
      const y=(sea?163:178)+(id===1?Math.sin(t*6+i)*4:0)-(id===2&&i===3?Math.max(0,1-Math.abs(u-4)*3)*18:0);
      const wave=Math.sin(t*4+i);
      players[i]=[x,y];
      r(x-21,y-2,42,5,'#38234866');
      avatar(g,look,x,y,2.35,f,{kind:id===2?'ball':'talk',step:Math.round(wave*2),blink:(t+i)%4<.14,beat:(beat+i)%4,shoot:id===2&&i===3&&Math.abs(u-4)<.4});
      const hand=(X,Y)=>{line(x+f*13,y-35,X,Y,ink,5);r(X-1,Y-1,7,6,'#ffcb96')};
      if(id===1){
        if(i===1){
          for(let j of [-1,1]){
            box(x+j*17-14,y-28,28,22,'#be4159');r(x+j*17-14,y-27,28,5,cream);
            line(x+j*11,y-37,x+j*22,y-38+Math.sin(t*11)*10*j,gold);
          }
        }else if(i===2){
          line(x+17,y-45,x+17,y,ink,3);line(x+17,y-45,x+6,y-45,ink,5);disk(x+6,y-45,5,'#999bbe');hand(x+15,y-37);
        }else{
          disk(x-f*7,y-28,14,ink);disk(x-f*7,y-28,12,'#e99035');
          line(x,y-31,x+f*31,y-48,ink,6);line(x,y-31,x+f*31,y-48,gold,2);
          disk(x-f*6,y-28,5,wood);hand(x-f*6,y-29+Math.sin(12*t)*5);
        }
        g.font='16px serif';g.fillStyle=cream;g.fillText('♫',x+23,y-79-(t*20+i*7)%21);
      }else if(id===3){
        const a=x+f*22;
        for(let j of [-1,1])line(a,y-42,a+j*14,y,ink,3);
        hand(a,y-37);
        g.save();g.translate(a,y-45);g.scale(f,1);
        g.drawImage(scopes,(8+Math.round(wave*8))*64,0,64,52,-16,-35,64,52);g.restore();
      }else if(sea){
        const k=(t*.23+i*.29)%1,lift=Math.max(0,1-Math.abs(k-.72)*6);
        const hx=x+f*15,px=hx+f*(28-10*lift),py=198-110*lift;
        hand(hx,y-28);line(hx,y-28,px,112-42*lift,ink,3);line(px,112-42*lift,px,py,'#fffeec',1);
        disk(px,py,3,'#ff6941');
        if(lift>.03){box(px-7,py+5,13,7,gold);r(px+4,py+7,2,2,ink);r(px-11,py+4,4,9,pink)}
        else r(px-9,py+4,18,2,aqua);
      }else if(id===5||id===0){
        const phase=(t*.34+Math.floor(i/2)*.5)%1;
        const sip=Math.max(0,Math.sin(phase*6.28+i*Math.PI));
        const X=x+f*(22-14*sip),Y=y-23-sip*20;
        hand(X,Y);
        if(id===5){
          box(X-6,Y-6,12,11,cream);r(X-5,Y-5,10,3,wood);r(X+6,Y-3,4,6,cream);
          for(let j=0;j<3;j++)r(X+Math.sin(t*4+j)*3,Y-10-j*4,2,3,'#fff9db');
        }else{
          disk(X,Y,6,'#fff4c4');r(X-3,Y,6,6,ink);
        }
      }
    });
    g.globalAlpha=1;
    if(id===2&&players.length){
      const path=[0,1,2,3,3,-1,2,1,0],s=Math.floor(u),k=u-s;
      const pos=j=>{
        if(j===-1)return [400,82];
        const [x,y]=players[j]||players.find(Boolean);
        return [x+15,y-(j===3&&u>=3?59:34)];
      };
      const [a,b]=pos(path[s]),[c,d]=pos(path[s+1]);
      const x=a+(c-a)*k,y=b+(d-b)*k+(s===3?0:-4*k*(1-k)*(s===4?54:s===5?-65:26));
      disk(x,y,10,ink);disk(x,y,8,'#ff812f');line(x-7,y,x+7,y,wood);line(x,y-7,x,y+7,wood);
      if(s===5&&k<.32)r(394,106,16,3,cream);
    }
    if(guests.length&&(id===0||id===5))for(const x of [132,348]){
      if(id===5){box(x-38,163,76,12,'#c57645');box(x-5,179,10,25,wood)}
      const k=(1+Math.sin(t*2+x))/2,px=x-26+52*k;
      box(px-11,158,22,5,cream);r(px-8,153,16,5,pink);disk(px,152,3,'#af2c3c');
      if(Math.sin(t*2+x)>.6){box(x-16,83,32,16,'#fff');r(x,99,5,5,'#fff');g.fillStyle='#da4163';g.font='14px serif';g.fillText('♥',x-6,96)}
    }
    if(id===0)for(let i=0;i<20;i++)r((i*71+t*12)%480,(i*23+t*14)%232,4,3,'#ffdaeb');
  };
}


function skylineLandmark(g,profile,t){
  if(!profile||profile['城市地標']==='無')return;
  const theme=profile['主題'],ink='#202346',sun='#ffdc77',cream='#fff4d2';
  const colors=({櫻花:['#f76987','#ffbdd3'],森林:['#19795b','#91df73'],星空:['#3930a1','#94b2ff'],蒸汽:['#aa402b','#ff995f'],海洋:['#0076a1','#74ebec'],魔法:['#7844a8','#ec9bff']})[theme]||['#157b88','#86e4ff'];
  g.save();g.translate(profile['地標位置']==='西側'?88:1420,profile['地標位置']==='西側'?373:735);g.scale(3,3);
  const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
  const box=(x,y,w,h,c)=>{r(x-1,y-1,w+2,h+2,ink);r(x,y,w,h,c)};
  const star=(x,y)=>{r(x-3,y,7,1,sun);r(x,y-3,1,7,sun);r(x-1,y-1,3,3,cream)};
  for(let j=0;j<4;j++)r(-23+j*3,j*3,46-j*6,4,ink);
  box(-24,-4,48,6,colors[0]);r(-23,-4,46,2,colors[1]);
  if(profile['城市地標']==='星樹'){
    box(-3,-34,6,30,'#995848');
    for(const [x,y,w] of [[-19,-29,38],[-15,-38,30],[-10,-46,20],[-5,-52,10]]){
      box(x,y,w,10,colors[0]);r(x,y,w,3,colors[1]);r(x+2,y+3,w-4,1,cream);
    }
    star(0,-56);
    for(let i=0;i<7;i++)star(i*17%31-15,-18-i*11%22+Math.sin(t*3+i));
  }else{
    for(let j=0;j<7;j++){const w=12-Math.floor(j/2);box(-w,-10-j*5,w*2,6,j%3===1?colors[0]:cream);r(w-4,-10-j*5,4,6,'#d5946b')}
    box(-4,-15,8,10,colors[0]);r(1,-10,2,2,sun);
    box(-12,-44,24,5,colors[0]);box(-8,-55,16,10,sun);
    for(let j=0;j<6;j++)box(-11+j*2,-57-j*2,22-j*4,2,colors[0]);
    if(profile['城市地標']==='風車'){
      for(let k=0;k<4;k++)for(let j=2;j<25;j++){
        const a=t*.8+k*Math.PI/2,x=j*Math.cos(a),y=j*Math.sin(a)-42;
        r(x-3,y-3,7,7,ink);r(x-2,y-2,5,5,j%5===0?colors[1]:cream);
      }
      box(-3,-45,7,7,sun);
    }else{r(-6,-54,12,7,cream);star(6*Math.sin(t*2),-51)}
  }
  for(let i=0;i<4;i++)star(i%2?21:-21,-10-(t*9+i*12)%40);
  g.restore();
}
