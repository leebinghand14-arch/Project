// Original electronic score. Sixteenth notes at 128 BPM, scheduled on the audio clock.
(()=>{
  const button=document.querySelector('#sound'), step=60/128/4;
  let ctx,mix,volume,echo,noise,clock,tick=0,next=0,playing=false;
  function setup(){
    ctx=new AudioContext();
    mix=ctx.createDynamicsCompressor();
    mix.threshold.value=-14;mix.ratio.value=5;mix.attack.value=.004;mix.release.value=.15;
    volume=ctx.createGain();volume.gain.value=0;mix.connect(volume).connect(ctx.destination);
    const delay=ctx.createDelay(),feedback=ctx.createGain(),tone=ctx.createBiquadFilter();
    delay.delayTime.value=step*3;feedback.gain.value=.32;tone.frequency.value=3200;
    echo=ctx.createGain();echo.gain.value=.31;
    echo.connect(delay).connect(tone).connect(feedback).connect(delay);tone.connect(mix);
    noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    const samples=noise.getChannelData(0);
    let seed=17;
    for(let i=0;i<samples.length;i++){
      seed=(seed*16807)%2147483647;samples[i]=seed/1073741824-1;
    }
  }
  function voice(t,d,wave,freq,end,level,attack,filter,cut,to,pan=0,send=false){
    const src=wave==='noise'?ctx.createBufferSource():ctx.createOscillator();
    if(wave==='noise')src.buffer=noise;
    else{
      src.type=wave;src.frequency.setValueAtTime(freq,t);
      if(end)src.frequency.exponentialRampToValueAtTime(end,t+Math.min(.105,d));
    }
    const amp=ctx.createGain(),stereo=ctx.createStereoPanner();stereo.pan.value=pan;
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(level,t+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,t+d);
    if(filter){
      const eq=ctx.createBiquadFilter();eq.type=filter;
      eq.frequency.setValueAtTime(cut,t);eq.frequency.exponentialRampToValueAtTime(to,t+d*.77);
      src.connect(eq).connect(amp);
    }else src.connect(amp);
    amp.connect(stereo).connect(mix);if(send)stereo.connect(echo);
    src.start(t);src.stop(t+d);
  }
  const hz=n=>440*2**((n-69)/12);
  function sweep(t,dir){
    voice(t,.76,'noise',0,0,.16,.32,'bandpass',dir>0?340:6700,dir>0?6900:310,dir*.42,true);
    voice(t+.32,.36,'sine',102,42,.32,.005);
  }
  function beat(s,t){
    const bar=(s>>4)%16,i=s%16,fill=bar%4===3,breakdown=bar===11;
    const [root,...notes]=[[29,65,68,72,79],[25,65,68,72,75],[32,63,68,72,77],[27,63,67,70,75]][bar%4];
    if(i%4===0&&(!breakdown||i===0)){
      voice(t,.44,'sine',158,48,.81,.003);
      voice(t,.048,'noise',0,0,.18,.001,'lowpass',6100,700);
    }
    if(i===4||i===12){
      for(const offset of [0,.012,.023])voice(t+offset,offset?.125:.32,'noise',0,0,.29,.002,'bandpass',1900,960,offset*25-.24);
      voice(t,.16,'triangle',242,155,.13,.002);
    }
    if(i%2===0||fill||bar>=8){
      const open=i%4===2;
      voice(t+(i%2?.012:0),open?.18:.062,'noise',0,0,open?.135:.061,.002,'highpass',7800,10500,i%3?.32:-.4);
    }
    if([2,3,6,9,10,14].includes(i)&&!breakdown){
      const f=hz(root+(i===3||i===9?12:0));
      voice(t,.26,'sine',f,0,.39,.008);
      voice(t,.26,'sawtooth',f,0,.185,.008,'lowpass',680,95);
    }
    if([2,7,10,14].includes(i)&&!breakdown){
      notes.slice(0,3).forEach((n,j)=>{
        for(const side of [-1,1])voice(t,.46,'sawtooth',hz(n)*(1+.004*side),0,.059,.015,'lowpass',bar<4?1800:3800,540,side*.66,true);
      });
    }
    const phrase=[3,-1,-1,2,-1,1,-1,-1,0,-1,-1,2,-1,3,-1,1];
    const k=phrase[(i+(bar%2?8:0))%16];
    if(k>=0&&(bar%8!==6||i<8)){
      const f=hz(notes[k]+(bar>=12?12:0));
      voice(t,.52,'triangle',f,0,.16,.008,'lowpass',5100,860,k%2?.25:-.25,true);
      voice(t,.26,'sine',f*2,0,.048,.006,null,0,0,0,true);
    }
    if(fill&&i===12)sweep(t,1);
  }
  function schedule(){
    if(next<ctx.currentTime)next=ctx.currentTime+.025;
    while(next<ctx.currentTime+.18){beat(tick++,next);next+=step}
  }
  window.soundCue=dir=>{if(playing)sweep(ctx.currentTime+.01,dir)};
  const preference='bhan.soundMuted';
  let muted=false, suspendTimer;
  try{muted=localStorage.getItem(preference)==='yes'}catch{/* Storage may be disabled. */}

  function display(){
    const label=playing?'Mute':muted?'Unmute':'Play sound';
    button.dataset.playing=String(playing);
    button.lastElementChild.textContent=label;
    button.setAttribute('aria-label',label==='Play sound'?label:label+' sound');
  }

  function sync(){
    const running=!muted && ctx?.state==='running';
    if(running!==playing){
      playing=running;
      clearInterval(clock);
      if(playing){
        schedule();
        clock=setInterval(schedule,45);
      }
      volume.gain.setTargetAtTime(playing ? .68 : 0,ctx.currentTime,playing ? .018 : .008);
    }
    display();
  }

  function start(){
    if(muted||playing||button.disabled)return;
    clearTimeout(suspendTimer);
    try{
      if(!ctx){
        setup();
        ctx.onstatechange=sync;
      }
      // A blocked resume may stay pending. Keep the control available for a fresh gesture.
      if(ctx.state!=='running')ctx.resume().then(sync,sync);
      sync();
    }catch{
      clearInterval(clock);
      button.disabled=true;
      button.lastElementChild.textContent='No audio';
      button.setAttribute('aria-label','Audio unavailable');
    }
  }

  button.onclick=()=>{
    muted=playing;
    try{localStorage.setItem(preference,muted?'yes':'no')}catch{/* Keep the choice in memory. */}
    if(muted){
      sync();
      suspendTimer=setTimeout(()=>{
        if(muted)ctx.suspend().catch(()=>{});
      },60);
    }else start();
  };
  function unlock(event){
    if(!event.isTrusted||muted||playing||button.contains(event.target))return;
    if(event.type==='keydown'&&(event.repeat||event.ctrlKey||event.metaKey||event.altKey||
       ['Shift','Control','Alt','Meta','Escape','Tab'].includes(event.key)))return;
    start();
  }
  for(const event of ['pointerup','click','keydown']){
    document.addEventListener(event,unlock,{capture:true,passive:true});
  }
  display();
  start();
})();
