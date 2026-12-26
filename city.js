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
  const activities=['樹屋野餐','露天音樂會','傳球投籃','星空探索','碼頭釣魚','咖啡午茶'];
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
      make(footer,'span',item.name+'　·　'+activities[id]+'　｜　'+item.date+' 通橋');
      action(footer,'返回群島',()=>show(0,id));
      draw=islandStage(c,id,w,avatar,getTime);draw();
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


// Draw the scenery once per visit, then composite the actors and props.
function islandStage(canvas,id,world,avatar,clock){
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
  g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
  const start=clock();
  const looks=world.avatars.slice(0,4).map((_,i)=>world.avatars[(4*id+i)%world.avatars.length]);
  return ()=>{
    const t=clock()-start;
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
    looks.forEach((look,i)=>{
      const f=id===2?1:i%2?-1:1;
      const x=id===2?56+i*96+9*Math.sin(t*3+i):78+108*i;
      const y=(sea?163:178)+(id===1?Math.sin(t*6+i)*4:0)-(id===2&&i===3?Math.max(0,1-Math.abs(u-4)*3)*18:0);
      const wave=Math.sin(t*4+i);
      players.push([x,y]);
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
        g.save();g.translate(a,y-45);g.scale(f,1);g.rotate(-.5+wave*.18);
        box(-9,-6,42,12,'#7c85c2');r(-7,-4,35,4,'#fff');box(27,-9,8,18,aqua);g.restore();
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
    if(id===2&&players.length){
      const path=[0,1,2,3,3,-1,2,1,0],s=Math.floor(u),k=u-s;
      const pos=j=>j===-1?[400,82]:[players[j%players.length][0]+15,players[j%players.length][1]-(j===3&&u>=3?59:34)];
      const [a,b]=pos(path[s]),[c,d]=pos(path[s+1]);
      const x=a+(c-a)*k,y=b+(d-b)*k+(s===3?0:-4*k*(1-k)*(s===4?54:s===5?-65:26));
      disk(x,y,10,ink);disk(x,y,8,'#ff812f');line(x-7,y,x+7,y,wood);line(x,y-7,x,y+7,wood);
      if(s===5&&k<.32)r(394,106,16,3,cream);
    }
    if(id===0||id===5)for(const x of [132,348]){
      if(id===5){box(x-38,163,76,12,'#c57645');box(x-5,179,10,25,wood)}
      const k=(1+Math.sin(t*2+x))/2,px=x-26+52*k;
      box(px-11,158,22,5,cream);r(px-8,153,16,5,pink);disk(px,152,3,'#af2c3c');
      if(Math.sin(t*2+x)>.6){box(x-16,83,32,16,'#fff');r(x,99,5,5,'#fff');g.fillStyle='#da4163';g.font='14px serif';g.fillText('♥',x-6,96)}
    }
    if(id===0)for(let i=0;i<20;i++)r((i*71+t*12)%480,(i*23+t*14)%232,4,3,'#ffdaeb');
  };
}

