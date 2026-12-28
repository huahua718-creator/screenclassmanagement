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
  // Screen-space octants clockwise from east. Pauses keep the last heading.
  function heading(dx,dy,previous=1){
    if(!Number.isFinite(dx+dy)||Math.hypot(dx,dy)<.001)return previous;
    return (Math.round(Math.atan2(dy,dx)*4/Math.PI)+8)%8;
  }
  function sprite(look,pose,view=3){
    const {kind,step=0,blink,beat=0,shoot,gesture,pace}=pose;
    const key=[...look,view,kind,step,!!blink,kind==='walk'&&!gesture?0:beat,!!shoot,gesture,pace].join('/');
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
    // A sprite is built at 48x68. Rear and profile views have their own
    // silhouettes, layer order and joint positions. The opposite side is mirrored.
    function directional(){
      const back=view<2,side=view===2,straight=view===0||view===4;
      const run=pace==='run',stride=step/3,bob=step===0?0:run?-2:-1;
      const body=side?25:24,spread=straight?4:side?1:3;
      const near=side||view===1?-1:1;
      const uniformLeg=skirt||sport?skin:'#354572';
      function leg(s){
        const phase=stride*s,depth=Math.max(0,-phase);
        const hip=body+spread*s,travel=straight?0:Math.round(phase*(run?10:7));
        const ankle=hip+travel,heel=60-Math.round(depth*(run?7:4))-(straight?Math.round(phase*2):0)-Number(s!==near);
        const knee=hip+Math.round(travel*.63)+(straight?0:run?4:2);
        const k=50+bob-Math.round(depth*2);
        for(const w of [7,5]){
          line(hip,40+bob,knee,k,w,w===7?ink:uniformLeg);
          line(knee,k,ankle,heel,w-1,w===7?ink:skirt?'#32406b':sport?'#f9f6e8':'#263356');
        }
        r(ankle-2,heel-3,4,2,'#acc6ee');
        const shoe=ankle-(straight?4:3);
        box(shoe,heel,9,5,skirt?'#8c4546':'#edf5ff');r(shoe+1,heel+3,7,1,fold);
        r(shoe+2,heel+1,3,1,'#fff');
      }
      leg(-near);leg(near);
      g.save();g.translate(0,bob);
      function sleeve(s){
        const shoulder=body+s*(side?2:8),swing=-s*stride;
        let ex=shoulder+(straight?s:Math.round(swing*5)),ey=35;
        let hx=shoulder+(straight?s*2:Math.round(swing*(run?11:8))),hy=41-Math.abs(step);
        if(run){ey=36;hy=31-Math.round(swing*4);hx+=3}
        if(gesture==='撐傘'&&s===1){ex=36;ey=38;hx=39;hy=33}
        if(gesture==='揮手'&&s===1){ex=37;ey=27;hx=39+beat;hy=17}
        line(shoulder,29,ex,ey,7,ink);line(ex,ey,hx,hy,6,ink);
        line(shoulder,29,ex,ey,5,cloth);line(ex,ey,hx,hy,4,coat?fold:skin);
        box(hx-2,hy-2,5,5,skin);
      }
      sleeve(-near);
      const w=side?14:18,x=body-w/2;
      box(x,25,w,18,cloth);r(x+1,27,3,14,fold);r(x+1,39,w-2,2,fold);
      if(skirt){
        for(let j=0;j<7;j++){
          const d=Math.floor(j/2);
          r(x-d,39+j,w+d*2,1,ink);
          if(j<6)for(let k=x-d+1;k<x+w+d-2;k+=4)r(k,39+j,3,1,'#45578a');
        }
      }
      if(view===4){
        line(17,27,24,33,2,'#fff');line(31,27,24,33,2,'#fff');
        r(23,31,3,7,'#c33751');r(28,33,3,2,'#ffcc69');r(17,28,2,10,ink);r(29,28,2,10,ink);
      }else if(side){r(30,29,2,10,'#fff7de');r(29,32,2,4,'#c44a59')}
      if(suit===6){r(x+4,29,2,10,'white');r(x+w-5,29,2,10,'white')}
      if(suit===2||suit===7){box(x,25,w,7,fold);r(x+4,29,w-8,3,cloth)}
      if(suit===4||suit===5||suit===8)r(x+2,38,w-4,2,'#ffdc7c');
      if((back||side)&&(!suit||suit===3||prop===2)){
        const left=view===0?16:view===1?12:10,width=side?11:16;
        const leather=suit===3||prop===2;
        box(left,26,width,18,leather?'#a36539':'#334569');
        r(left+2,27,width-4,2,leather?'#ffc56c':'#798fbe');
        box(left+1,34,width-2,8,leather?'#d78943':'#4b6793');
        r(left+3,36,4,2,'#ffe7ad');r(left+width-4,29,2,4,'#b3ddf5');
      }
      if(prop===1||suit===8){r(14,27,19,3,'#f2a448');r(9,30,10,3,'#d74c50');r(7,31,5,4,'#ffba49')}
      if(prop>1&&!back){
        const ax=side?29:23;
        if(prop===2)box(ax,36,10,7,'#c98b48');
        if(prop===3){box(ax-4,33,11,8,'#96b4db');box(ax-1,34,6,6,'#405270')}
        if(prop===4){box(ax-3,33,13,10,'#a44141');r(ax-2,35,10,2,'#ffecca')}
      }
      // Stepped outline with separate nape, sideburns and ponytail.
      const cx=side?26:24;
      if(cut===2){box(cx-11,13,side?14:22,20,dark);r(cx-10,22,4,9,mid);r(cx-8,28,1,4,light)}
      if(cut===1&&!back){box(cx-17,12,9,12,mid);r(cx-18,19,5,8,dark);r(cx-16,15,2,6,light);r(cx-12,13,4,4,'#ff617d')}
      for(let j=0;j<22;j++){
        const radius=[5,8,9,10,11,11,11,11,11,11,11,11,11,11,11,10,10,9,8,7,6,4][j];
        r(cx-radius,5+j,radius*2,1,ink);
        if(j&&j<21)r(cx-radius+1,5+j,radius*2-2,1,j<11?mid:dark);
      }
      r(cx-6,7,10,2,light);r(cx-8,9,5,2,light);r(cx+5,10,3,2,light);
      if(cut===0){line(cx-6,8,cx-8,4,2,dark);r(cx+1,4,5,2,mid)}
      if(back){
        for(let j=-8;j<9;j+=4){const h=(j+12)%3+4;r(cx+j,12,3,h,mid);r(cx+j,17,1,3,light)}
        if(cut===3)r(16,19,16,2,mid);
        if(cut===2){r(cx-7,16,14,15,dark);for(let j=-6;j<6;j+=4)r(cx+j,20,2,11,mid)}
        if(cut===1){const tx=cx-(view===1?8:3);box(tx,16,9,13,mid);r(tx+1,15,7,3,'#fa566f');r(tx+2,19,2,6,light);r(tx+step,27,6,4,dark)}
        if(view===1){r(32,14,3,8,shade);r(33,16,2,5,skin);r(30,18,3,4,shade);r(31,19,2,2,skin)}
      }else{
        const x0=side?28:16,x1=side?36:32;
        r(x0,15,x1-x0,7,shade);r(x0+1,16,x1-x0-1,6,skin);
        r(x0+1,21,x1-x0-2,3,skin);r(x0+3,24,x1-x0-5,2,skin);
        if(side){r(26,18,3,5,shade);r(27,19,2,2,skin);r(35,20,3,2,skin)}
        const eyes=side?[32]:[19,27];
        for(const eye of eyes){
          r(eye,16,3,1,dark);
          if(blink||mood===1||mood===4||mood===3&&eye===27)r(eye,20,4,1,ink);
          else{r(eye,18,3,4,ink);r(eye+1,18,1,1,'#fff')}
          r(eye-1,22,3,1,mood===4?'#fa8a98':shade);
          if(extra===1){r(eye-2,17,7,1,ink);r(eye-2,22,7,1,ink);r(eye-2,18,1,4,ink);r(eye+4,18,1,4,ink)}
        }
        if(extra===1)r(side?26:23,18,side?5:3,1,ink);
        r(side?33:23,23,3,mood===2?2:1,'#af4a50');
        if(cut===3)r(x0-1,13,x1-x0+1,3,dark);
        else{r(x0,13,4,4,mid);r(x0+5,13,2,3,mid)}
      }
      if(style===1)for(const xx of [cx-13,cx+5]){box(xx,5,9,8,mid);r(xx+2,6,4,2,light);r(xx,12,8,2,'#ff719f')}
      if(style===2)for(let j=0;j<4;j++)box(cx-11+5*j,6+j%2,7,7,mid);
      if(style===3){box(cx-12,6,25,8,fold);r(cx-9,4,19,5,cloth);box(cx-3,1,7,5,'#fff7ca')}
      if(extra===2){box(cx-11,6,22,8,'#326f9f');r(cx-6,4,12,3,'#204877');r(cx-2,7,4,3,'#c5efff');
        if(!back)r(cx+(side?5:-10),12,side?13:20,3,ink);else r(cx-4,11,8,2,ink)}
      if(extra===3){r(cx-7,5,14,2,ink);box(side?23:cx-12,15,6,9,'#42cfc9');if(straight)box(cx+6,15,6,9,'#42cfc9')}
      if(extra===4){line(cx-9,12,cx-5,15,2,'#fa6382');line(cx-9,15,cx-5,12,2,'#ffcf5c')}
      if(suit===6)r(cx-11,12,22,2,'#fff7de');
      if(suit===8)for(let j=-1;j<=1;j++)box(cx+j*7-2,3,5,7,'#ffd572');
      sleeve(near);g.restore();
    }
    if(view!==3)directional();
    else {
    // Two articulated legs, knee bend, high socks and sneaker soles.
    for(const side of [-1,1]){
      const hip=24+side*4,knee=hip+(seated?7:side*(sport?4:1)+side*step),
        kick=gesture==='踢毽'&&side===1&&!beat,
        foot=kick?38:seated?knee-1:hip+side*(sport?6:1)+side*step*2,
        heel=kick?50:60-(side*step<0?Math.abs(step):0);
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
      if(gesture==='跳繩'){hx=24+side*18;hy=38}
      else if(gesture==='拍照'){hx=side>0?39:24;hy=24}
      else if(gesture==='堆雪'){hx=side>0?40:30;hy=42}
      else if(gesture==='接球'&&side===1){hx=40;hy=23}
      else if(gesture==='踢毽'){hx=24+side*16;hy=35}
      else if(gesture==='滑降'){hx=24+side*18;hy=16}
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
    }
    if(sprites.size>=1600)sprites.delete(sprites.keys().next().value);
    sprites.set(key,tile);return tile;
  }
  function avatar(g,look,x,y,size,face,pose={kind:'still',step:0,beat:0}){
    const scale=size/2;
    const moving=pose.kind==='walk'&&(!pose.gesture||['撐傘','揮手'].includes(pose.gesture));
    const dir=moving?heading(pose.dx,pose.dy,face<0?3:1):face<0?3:1;
    const view=[2,3,4,3,2,1,0,1][dir];
    const flip=dir===2||dir===6?(pose.gesture==='撐傘'?face:1):dir>=3&&dir<=5?-1:1;
    g.save();g.imageSmoothingEnabled=false;g.translate(Math.round(x),Math.round(y));
    g.scale(flip*scale,scale);g.drawImage(sprite(look,pose,view),-24,-65);g.restore();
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
  return {avatar,url,fallback,hydrate,heading};
})();
