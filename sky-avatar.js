// One renderer for campus actors, roster, seating, and lottery.
const SkyPortrait=(()=>{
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
      const ex=shoulder+(sport?side*4:side),ey=gesture==='滑降'?24:read?34:shoot?23:35;
      const wave=talk&&side===1&&beat<2;
      let hx=shoot?37:read?side===1?39:26:wave?40:sport?side===1?37:11:shoulder+side*2-side*step;
      let hy=shoot?11:read?35:wave?26+beat*2:sport?34+beat:41-Math.abs(step);
      if(gesture==='滑降'){hx=24+side*18;hy=16}
      else if(gesture==='撐傘'&&side===1){hx=39;hy=33}
      else if(gesture==='歡呼'||(gesture&&side===1)){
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

  const urls=new Map();
  function fallback(id){
    const n=Number(id)||0;
    return [n%4,n%6,(n*3)%4,(n*5)%6,n%5];
  }
  function url(student){
    const values=student.look,limits=[4,6,4,6,5,9,5,4,5];
    const look=Array.isArray(values)&&[5,9].includes(values.length)&&values.every((v,i)=>Number.isInteger(v)&&v>=0&&v<limits[i])?values:fallback(student.id);
    const key=look.join('/');
    if(!urls.has(key)){
      if(urls.size>=240)urls.clear();
      urls.set(key,sprite(look,{kind:'still',step:0,beat:0}).toDataURL());
    }
    return urls.get(key);
  }
  async function hydrate(students,request){
    if(!students.length||students.some(s=>s.look))return;
    try{
      const looks=(await request('getClassPlanner'))?.sky?.avatars;
      if(looks?.length===students.length)students.forEach((s,i)=>s.look=looks[i]);
    }catch{} // Older class deployments can still use seat-based defaults.
  }
  return {avatar,url,fallback,hydrate};
})();
