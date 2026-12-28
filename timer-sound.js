(()=>{
  const select=document.getElementById('timerTone');
  const volume=document.getElementById('timerVolume');
  const ticks=document.getElementById('timerTicks');
  const label=document.getElementById('timerVolumeLabel');
  const hint=document.getElementById('toneHint');
  const cache=new Map();
  let serial=0,bus=null,previewing=false;
  const current=()=>select.value;
  function stop(onlyPreview=false){
    if(onlyPreview&&!previewing)return;
    serial++;
    if(bus){bus.disconnect();bus=null}
    previewing=false;
  }
  function load(ctx,id){
    if(!cache.has(id)){
      const data=fetch('/timer-sounds/'+id+'.wav',{signal:AbortSignal.timeout(3000)})
        .then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
        .then(buf=>ctx.decodeAudioData(buf))
        .catch(()=>{cache.delete(id);return null});
      cache.set(id,data);
    }
    return cache.get(id);
  }
  function volumeChange(){
    label.textContent=volume.value+'%';
    if(bus)bus.gain.value=Number(volume.value)/100;
  }
  function save(){
    try{localStorage.setItem('classTimerPrefs',JSON.stringify({id:current(),volume:volume.value,ticks:ticks.checked}))}catch{}
  }
  try{
    const p=JSON.parse(localStorage.getItem('classTimerPrefs')||'{}');
    if(Array.from(select.options).some(o=>o.value===p.id))select.value=p.id;
    if(/^\d{1,3}$/.test(p.volume))volume.value=p.volume;
    ticks.checked=p.ticks!==false;
  }catch{}
  volumeChange();
  volume.oninput=()=>{volumeChange();save()};
  ticks.onchange=save;
  select.onchange=()=>{stop();save();hint.textContent='';prepare()};
  function prepare(){
    const ctx=getAudioContext();
    if(ctx&&current()!=='classic')load(ctx,current());
  }
  async function play(preview=false){
    if(preview&&isTimerRunning&&timerRemainingSeconds<=5){
      hint.textContent='倒數最後五秒暫停試聽';return;
    }
    stop();previewing=preview;
    hint.textContent='';
    if(+volume.value===0){hint.textContent='目前靜音';return}
    const ctx=getAudioContext();if(!ctx){hint.textContent='裝置不支援音訊';return}
    const id=current(),job=serial;
    const buffer=id==='classic'?null:await load(ctx,id);
    if(job!==serial)return;
    if(preview&&isTimerRunning&&timerRemainingSeconds<=5)return;
    bus=ctx.createGain();bus.connect(ctx.destination);volumeChange();
    if(buffer){
      const sound=ctx.createBufferSource();sound.buffer=buffer;sound.connect(bus);
      sound.onended=()=>{if(job===serial)stop()};
      sound.start();
    }else{
      if(id!=='classic')hint.textContent='音效讀取失敗，改用木琴';
      classicAlarm(ctx,bus);
      setTimeout(()=>{if(job===serial)stop()},2150);
    }
  }
  window.timerSound={prepare,play,stop,tickLevel:()=>ticks.checked?Number(volume.value)/100:0};
})();