// Each row has front, profile, rear, stride, sit, sleep, SE, NE, run, bow.
const Mascots=(()=>{
  const names=['雲朵精靈','雲朵柴犬','雲朵貓咪'];
  const sheet=typeof Image==='function'?new Image():null;
  if(sheet)sheet.src='mascots.png';
  function icon(c,name){
    const draw=()=>c.getContext('2d').drawImage(sheet,0,128*Math.max(0,names.indexOf(name)),128,128,60,6,120,120);
    if(sheet.naturalWidth)draw();else sheet.addEventListener('load',draw,{once:true});
  }
  const stops=[[542,690],[609,562],[837,572],[967,631],[1036,760],[829,737],[663,741],[479,653]];
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function plan(p,t,students,social){
    const {id,turn,weather,night}=p;
    const rain=weather==='雨天',snow=weather==='雪天';
    const readers=id===2&&!rain;
    const near=students.filter(a=>a.x>=350&&a.x<=1120&&a.y>548&&a.y<796&&
      !a.station&&!a.phase&&!a.air&&!a.bench&&!a.gesture&&a.kind===(readers?'read':'walk'));
    const canVisit=social&&near.length&&(rain||turn%3!==2);
    const a=canVisit&&near[(turn+id*3)%near.length];
    p.friend=undefined;p.arrival=null;p.ball=null;p.turn++;
    p.until=t+12;
    if(a){
      p.friend=a.index;
      p.event=rain?'shelter':readers?'read':id===1?'fetch':'star';
      p.side=a.x>890?-1:1;
      p.goal={x:a.x+p.side*71,y:a.y+28};
    }else{
      const [x,y]=stops[(turn*3+id*2)%stops.length];
      p.goal={x,y};
      p.event=night?'sleep':snow?'snow':rain?'sit':['hover','bow','sleep'][id];
    }
  }
  function update(state,world,cast,t,climate,social){
    const town=world.town,level=town?.levels?.[4],poll=town?.mascot;
    if(!level?.visible||(!level.tier&&!poll?.winner))return [];
    const pets=state.pets||(state.pets=[]),active=[];
    for(const name of poll?.unlocked||[names[0]]){
      const id=names.indexOf(name);
      if(id<0)continue;
      const p=pets[id]||(pets[id]={id,mascot:true,x:880+id*108,y:748-id*30,turn:0,t,until:0,dir:2,step:0,speed:0});
      const dt=Math.min(.1,Math.max(0,t-p.t));p.t=t;
      const night=climate.phase==='夜晚';
      if(p.weather!==climate.weather||night!==p.night||t>=p.until||(!social&&p.friend!==undefined)){
        p.weather=climate.weather;p.night=night;plan(p,t,cast,social);
      }
      const a=p.friend===undefined?null:cast.find(a=>a.index===p.friend&&!a.phase&&!a.air&&!a.station);
      if(p.friend!==undefined&&!a){p.friend=undefined;p.until=t;p.event='sit';p.ball=null}
      if(a&&!p.ball)p.goal={x:a.x+p.side*71,y:a.y+28};
      const elapsed=p.arrival===null?0:t-p.arrival;
      p.star=false;p.carry=false;p.splash=false;
      if(p.event==='fetch'&&a&&elapsed>1){
        const start={x:a.x+p.side*23,y:a.y-52};
        if(!p.ball)p.ball={x:start.x,y:start.y,target:{x:a.x+p.side*191,y:a.y+36}};
        const b=p.ball;
        if(!b.got){
          const u=Math.min(1,(elapsed-1)/.95);
          b.x=start.x+(b.target.x-start.x)*u;
          b.y=start.y+(b.target.y-start.y)*u-240*u*(1-u);
          if(u<.6&&!a.gesture)a.gesture='揮手';
          p.goal=b.target;
          if(u===1&&distance(p,b)<13)b.got=true;
        }
        if(b.got){
          p.goal={x:a.x+p.side*65,y:a.y+27};
          p.carry=true;
          if(distance(p,p.goal)<13){p.event='bow';p.ball=null;p.carry=false;p.until=t+2.4;p.arrival=t}
        }
      }
      let dx=p.goal.x-p.x,dy=p.goal.y-p.y;
      // Avoid other paws, students and the central fountain while crossing the plaza.
      for(const o of [...active,...cast,{x:742,y:644,fountain:true}]){
        if(o.phase||o.air||o===a)continue;
        const d=distance(p,o),radius=o.fountain?85:o.mascot?74:53;
        if(d>0&&d<radius){
          const force=(radius-d)*1.6/d;
          dx+=(p.x-o.x)*force;dy+=(p.y-o.y)*force;
        }
      }
      const len=Math.hypot(dx,dy),far=distance(p,p.goal);
      const max=id===1?186:id===2?98:126;
      const desired=len<9?0:Math.min(max,len*3);
      p.speed+=Math.max(-520*dt,Math.min(370*dt,desired-p.speed));
      const step=Math.min(len,p.speed*dt);
      if(len>0){
        p.x+=dx/len*step;p.y+=dy/len*step;
        if(p.speed>12)p.dir=SkyPortrait.heading(dx,dy,p.dir);
      }
      p.step+=step/68;
      p.moving=p.speed>12;
      if(far<26&&p.arrival===null){
        p.arrival=t;p.until=t+(p.event==='fetch'?7:id===2?6:4);
      }
      p.pose=p.moving?'move':'idle';
      if(!p.moving&&p.arrival!==null){
        if(a)p.dir=p.side<0?1:3;else p.dir=1;
        if(p.event==='read'||p.event==='sleep')p.pose=elapsed<1.5?'sit':'sleep';
        if(p.event==='bow'||p.event==='snow')p.pose=elapsed%2<1?'bow':'sit';
        if(p.event==='star'||p.event==='hover')p.star=elapsed<2.7;
        if(p.event==='shelter'||p.event==='sit')p.pose='sit';
        if(a&&!a.gesture&&a.kind==='walk'){
          if(p.event==='shelter'){a.gesture='撐傘';a.shared=71/a.size;a.face=p.side;a.dx=p.side;a.dy=0}
          else if(elapsed<1.2){a.face=p.side;a.gesture=p.event==='star'?'歡呼':'比讚'}
        }
      }
      p.splash=p.weather==='雨天'&&p.moving;
      p.label=name===poll?.winner||!poll?.winner?world.profile?.['吉祥物']||name:name;
      active.push(p);
    }
    return active;
  }
  function paint(g,p,t){
    if(!sheet?.naturalWidth)return;
    const {id,dir,pose,step,weather}=p;
    const phase=step*Math.PI*2;
    const side=dir===0||dir===4,flip=dir>=3&&dir<=5?-1:1;
    const walk=p.moving&&side;
    const col=pose==='sleep'?5:pose==='sit'?4:pose==='bow'?9:
      walk?[1,8,3,8][Math.floor(step*4)%4]:[1,6,0,6,1,7,2,7][dir];
    const s=Math.round(70+Math.max(0,p.y-570)*.072);
    const lift=id===0&&pose!=='sleep'&&pose!=='sit'?16+Math.sin(t*3)*6:
      p.moving?Math.abs(Math.sin(phase))*(p.speed>110?9:4):0;
    g.save();g.translate(Math.round(p.x),Math.round(p.y));g.imageSmoothingEnabled=false;
    g.fillStyle='#18244d44';g.beginPath();g.ellipse(0,0,s*.38-lift*.33,6,0,0,Math.PI*2);g.fill();
    const r=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
    if(p.splash&&Math.sin(phase)>0)for(const sign of [-1,1]){
      r(sign*29,-5,8,4,'#94e5ff');r(sign*35,-10,4,4,'#e9ffff');
    }
    if(weather==='雪天'&&p.moving&&id>0){
      const angle=dir*Math.PI/4;
      for(let i=1;i<4;i++)r(-Math.cos(angle)*i*17,-Math.sin(angle)*i*17+4*(i%2),7,4,'#d4eaff');
    }
    g.save();g.scale(flip,1);
    const x=-Math.floor(s/2),y=-Math.round(s*120/128+lift);
    const draw=(u,v,w,h,dx=0,dy=0)=>{
      const q=n=>Math.round(n*s/128);
      g.drawImage(sheet,col*128+u,id*128+v,w,h,x+q(u)+dx,y+q(v)+dy,q(u+w)-q(u),q(v+h)-q(v));
    };
    if(p.moving&&!side){
      // Alternate the two paw layers while the body follows the path.
      const mid=col===6||col===7?72:64;
      const paw=Math.round(4*Math.sin(phase));
      draw(0,0,128,105);
      draw(0,105,mid,23,0,-Math.max(0,paw));
      draw(mid,105,128-mid,23,0,Math.min(0,paw));
    }else draw(0,0,128,128);
    g.restore();
    if(p.star||weather==='雪天'&&id===0){
      for(let j=0;j<3;j++){
        const a=t*2+j*2.1,bx=Math.cos(a)*39,by=y+Math.sin(a)*16;
        const c=weather==='雪天'?'#edffff':'#ffe95e';
        r(bx-6,by,15,3,c);r(bx,by-6,3,15,c);r(bx,by,3,3,'white');
      }
    }
    if(p.ball){
      const bx=p.carry?flip*s*.31:p.ball.x-p.x,by=p.carry?-s*.44-lift:p.ball.y-p.y;
      g.fillStyle=weather==='雪天'?'#effcff':'#fa583e';
      g.beginPath();g.arc(bx,by,10,0,Math.PI*2);g.fill();g.lineWidth=2;g.strokeStyle='#17264a';g.stroke();
      r(bx-6,by-6,6,4,'white');
    }
    if(p.arrival!==null&&t-p.arrival<1.4&&p.label){
      g.font='bold 18px sans-serif';g.textAlign='center';
      const w=g.measureText(p.label).width+16;
      r(-w/2,8,w,25,'#17264ade');g.fillStyle='white';g.fillText(p.label,0,27);
    }
    g.restore();
  }
  function gallery(panel,world,dialog){
    const poll=world.town?.mascot;
    const info=poll?'全班完成 '+poll.achievements+' 次共同任務 · '+(poll.winner?'當選 '+poll.winner:'等待選出班級吉祥物'):
      world.town?.mascotError||'教師一鍵更新班級程式後即可投票';
    dialog('班級夥伴 · 動作預覽',[[info],...(poll?[['學生登入投票',()=>campusDesk(true,'吉祥物票選')]]:[])]);
    const grid=document.createElement('div');grid.className='pet-ballot';
    const contexts=names.map((name,id)=>{
      const card=document.createElement('article'),c=document.createElement('canvas');
      c.width=210;c.height=133;c.style.maxWidth='100%';
      const label=document.createElement('strong');label.textContent=name;
      const note=document.createElement('small');
      const others=names.filter(n=>n!==poll?.winner);
      note.textContent=!poll?.winner?'候選夥伴':poll.winner===name?'班級吉祥物':
        poll.unlocked.includes(name)?'已解鎖':'完成 '+poll.limits[others.indexOf(name)]+' 次任務解鎖';
      card.append(c,label,note);grid.append(card);return c.getContext('2d');
    });
    panel.querySelector('section').prepend(grid);
    const start=performance.now();
    function loop(){
      if(!panel.open||!grid.isConnected)return;
      const t=(performance.now()-start)/1000,u=t%14;
      contexts.forEach((g,id)=>{
        g.clearRect(0,0,210,133);g.save();g.translate(105,112);g.scale(1.32,1.32);
        const dir=Math.floor(u)%8;
        paint(g,{x:0,y:0,id,dir:u<8?dir:1,step:t*1.4,moving:u<8,arrival:null,
          pose:u<8?'move':u<10?'bow':u<12?'sit':'sleep',star:id===0&&u>=8&&u<10},t);
        g.restore();
      });
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)setTimeout(loop,66);
    }
    loop();
  }
  return {update,paint,icon,gallery};
})();
