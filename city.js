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
const citySites=[[95,98],[320,64],[545,98],[545,232],[320,268],[95,232]];
function cityLandscape(world){
  const c=document.createElement('canvas');c.width=640;c.height=330;
  const g=c.getContext('2d'),{season,islands}=world.city;
  const bg=g.createLinearGradient(0,0,0,330);
  bg.addColorStop(0,({春:'#519ee0',夏:'#287ed4',秋:'#c3768b',冬:'#435ba0'})[season]);bg.addColorStop(1,'#bceeff');
  g.fillStyle=bg;g.fillRect(0,0,640,330);
  for(let j=0;j<75;j++){
    const x=j*157%743-60,y=j*61%337;
    g.fillStyle=j%3?'#ffffff50':'#e9ffff94';
    g.fillRect(x,y,72,6);g.fillRect(x+12,y-5,44,5);g.fillRect(x+21,y-11,21,6);
  }
  islands.forEach((b,i)=>{
    const [x,y]=citySites[i];
    for(let j=1;j<62;j++){
      const k=j/62,px=Math.round(320+(x-320)*k),py=Math.round(170+(y-170)*k+Math.sin(k*Math.PI)*10);
      if(!b.date){
        if(j%4===0){g.fillStyle='#edfaff';g.fillRect(px,py,3,3)}
        continue;
      }
      const w=x===320?14:5,h=x===320?3:9;
      g.fillStyle='#523856';g.fillRect(px-w/2,py,w,h+3);
      g.fillStyle=j%2?'#ffc37c':'#eb9963';g.fillRect(px-w/2,py,w,h);
      if(j%5===0){g.fillStyle='#613f55';g.fillRect(px-w/2,py-5,2,6);g.fillStyle='#ffef8d';g.fillRect(px-w/2,py-6,3,2)}
    }
  });
  islands.forEach((b,i)=>cityArt(g,b.id,...citySites[i],season,!!b.date));
  cityArt(g,0,320,170,season);
  return c;
}
function createCity({panel,dialog,avatar,building,getWorld,getTime,openRoom}){
  let draw=null;
  const button=document.createElement('button');
  button.id='skyCity';button.hidden=true;document.getElementById('skyScene').append(button);
  const make=(p,tag,title='',cls='')=>{
    const n=document.createElement(tag);n.className=cls;n.textContent=title;p.append(n);return n;
  };
  const action=(p,title,fn,cls='')=>{const b=make(p,'button',title,cls);b.onclick=fn;return b};
  const activities=['樹屋野餐','露天音樂會','投籃練習','星空探索','海岸帆船','咖啡午茶'];
  panel.addEventListener('close',()=>{draw=null});
  function show(tab=0,selected=-1){
    const w=getWorld(),city=w.city;
    if(!city)return;
    if(!panel.open)dialog('',[]);
    panel.querySelector('b').textContent=w.title+'　·　我們的天空之城';
    const body=panel.querySelector('section');body.replaceChildren();draw=null;
    const nav=make(body,'div','','city-nav');
    ['群島地圖','建築升級','共同任務','回憶館'].forEach((label,i)=>action(nav,label,()=>show(i),i===tab?'chosen':''));
    const page=make(body,'div','','city-page');
    const footer=make(body,'div','','city-foot');
    const project=w.vote?.status==='集資中'?w.vote:null;
    const open=city.islands.filter(b=>b.date);
    const vote=()=>{panel.close();document.getElementById('skyBuild').click()};
    if(tab===0){
      const field=make(page,'div','','city-field'),canvas=make(field,'canvas');
      canvas.width=640;canvas.height=330;
      const g=canvas.getContext('2d'),base=cityLandscape(w);
      city.islands.forEach((b,i)=>{
        const [x,y]=citySites[i];
        const label=action(field,b.name+(b.date?' ›':b.disabled?' · 停用':' · '+b.cost),()=>show(0,i),'city-pin'+(b.date?' live':'')+(i===selected?' picked':''));
        label.style.left=x/6.4+'%';label.style.top=(y+31)/3.3+'%';
      });
      const item=city.islands[selected];
      const summary=make(footer,'span',city.season+'季　'+open.length+' / 6 座橋通車　·　可用 '+(w.vote?.balance??w.points)+' 點');
      if(item)summary.textContent=item.name+' · '+activities[selected]+'　'+(item.date?item.date+' 通橋':item.disabled?'老師已停用':item.cost+' 點（含天空橋）');
      else if(project)summary.textContent+='　集資中 · '+project.winner;
      if(item?.date)action(footer,'前往島嶼',()=>visit(item,selected));
      action(footer,'建設投票',vote);
      draw=()=>{
        const t=getTime();g.drawImage(base,0,0);
        for(const [i,b] of open.entries()){
          const [x,y]=citySites[b.id-3];
          for(let j=0;j<Math.min(3,w.avatars.length-i*3);j++){
            const u=(t/9+j*.73+i*.37)%2,k=u<1?u:2-u;
            avatar(g,w.avatars[i*3+j],320+(x-320)*k,174+(y-170)*k+Math.sin(k*Math.PI)*10,.68,(u<1?1:-1)*(x<320?-1:1),
              {kind:'walk',step:Math.round(Math.sin(t*12)*3),beat:0});
          }
        }
        for(let i=0;i<38;i++){
          g.fillStyle=city.season==='秋'?'#ffb349':city.season==='春'?'#ffb7d6':'#ffffffbd';
          g.fillRect((i*89+t*7)%640,(i*43+t*10)%330,2,2);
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
      const g=c.getContext('2d');
      make(footer,'span',item.name+'　·　'+activities[id]+'　｜　'+item.date+' 通橋');
      action(footer,'返回群島',()=>show(0,id));
      draw=()=>{
        const t=getTime();
        g.fillStyle=id===3?'#252654':'#91dcff';g.fillRect(0,0,400,188);
        for(let i=0;i<26;i++){
          g.fillStyle='#ffffffba';g.fillRect((i*79+t*5)%400,i*23%180,id===3?2:28,3);
        }
        g.save();g.translate(200,122);g.scale(3,2.2);cityArt(g,item.id,0,0,city.season);g.restore();
        w.avatars.slice(0,4).forEach((_,i)=>{
          const x=89+i*74,y=143+Math.sin(t*2+i)*2;
          const who=(id*4+i)%w.avatars.length;
          avatar(g,w.avatars[who],x,y,1.8,i%2?-1:1,{kind:['read','talk','ball','talk','walk','talk'][id],beat:Math.floor(t*2+i)%4,step:Math.round(Math.sin(t*5)*2)});
          if(id===1){g.font='bold 16px serif';g.fillStyle='#fff';g.fillText('♫',x,78+Math.sin(t*4+i)*6)}
        });
        if(id===2){g.fillStyle='#ff8233';g.beginPath();g.arc(50+(t*90)%300,116-78*Math.abs(Math.sin(t*1.885)),7,0,Math.PI*2);g.fill()}
        if(id===3){g.fillStyle='#fff';g.fillRect((t*72)%420,(t*72)%420*.13,9,2)}
        if(id===4){g.fillStyle='#147fb7';g.fillRect(0,151,400,37);g.fillStyle='white';g.fillRect((t*28)%420-18,156,28,5);for(let j=0;j<12;j++)g.fillRect((t*28)%420-7,142+j,j,1)}
      };draw();
    }
  }
  function poster(w){
    const c=document.createElement('canvas');c.width=1600;c.height=1800;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.fillStyle='#102847';g.fillRect(0,0,1600,1800);
    g.textAlign='center';g.fillStyle='#ffe7a9';g.font='bold 66px sans-serif';g.fillText(w.title+' · 我們的天空之城',800,103,1480);
    g.drawImage(cityLandscape(w),0,150,1600,825);
    const n=w.avatars.length,rows=Math.max(1,Math.ceil(n/15));
    w.avatars.forEach((look,i)=>avatar(g,look,800+(i%15-(Math.min(15,n-15*Math.floor(i/15))-1)/2)*100,985+(1+Math.floor(i/15))*370/rows,Math.min(4.5,10/rows),i%15<8?1:-1));
    g.font='bold 38px sans-serif';g.fillText(n+' 位同學　·　'+w.city.events.length+' 則回憶　·　'+w.city.islands.filter(b=>b.date).length+' 座天空橋',800,1430);
    g.font='34px sans-serif';g.fillStyle='white';
    w.city.events.slice(0,4).forEach(([date,name,note,type],i)=>g.fillText([date,type,name,note].join('　'),800,1515+65*i,1450));
    const link=document.createElement('a');link.download='我們的天空之城.png';link.href=c.toDataURL();link.click();
  }
  button.onclick=()=>show();
  return {tick(){if(panel.open&&draw)draw()},update(){
    const city=getWorld().city;button.hidden=!city;
    if(city)button.textContent='天空之城　'+city.season+'季 · '+city.islands.filter(b=>b.date).length+'/6';
    if(panel.open&&draw)show();
  }};
}

