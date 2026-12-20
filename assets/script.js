const $=q=>document.querySelector(q);
const stage=$('.stage'), canvas=$('#render'),object=$('.object'), fallback=$('#fallback');
const scenes=[
  ['Loop sculpture','From custom designs to small batches. Explore what your next 3D print could look like.','#ed310e','#ff611e','#ffe733'],
  ['Ripple vase','Preview a prototype. Turn the piece to study its silhouette, from the rounded base to the rippled lip.','#bb2261','#ff7284','#fff14b'],
  ['Bloom cup','Picture a small batch of fluted desk organizers. Explore the shape before deciding how many to make.','#5824d7','#9451ff','#d3ff44']
];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let draw;
try{draw=objectRenderer(canvas)}catch{draw=null}
let paused=reduced.matches, current=0, target=0, distance, time=0, last=0, raf=0;
let angle=0, desired=0, drag=null, travel=0, transition=null, visible=true;
const clamp=v=>Math.min(1,Math.max(0,v));
const smooth=v=>v*v*(3-2*v);
function palette(id){
  const [,,base,light,accent]=scenes[id];
  for(const [key,value] of Object.entries({base,light,accent}))stage.style.setProperty('--'+key,value);
}
function update(id){
  current=id;
  const [name,description]=scenes[id];
  [...$('.titles').children].forEach((node,i)=>node.hidden=i!==id);
  $('#lead').textContent=description;
  $('.caption strong').textContent=name;
  $('#number').textContent='0'+(id+1);
  $('.track i').style.transform='scaleX('+((id+1)/3)+')';
  palette(id);
  fallback.src='assets/piece'+id+'.webp';
  canvas.setAttribute('aria-label','Rotate '+name);
  rotate(0);angle=0;
}
function request(){if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(frame)}
function frame(now){
  raf=0;
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!paused&&!drag)time+=dt;
  const ease=paused?1:1-Math.exp(-dt*13);
  if(!paused||drag||angle!==desired)angle+=(desired-angle)*ease;
  const scroll=distance?2*clamp(scrollY/distance):current;
  travel+=((paused?0:Math.sin(Math.PI*scroll))-travel)*ease;
  let shift=0,boost=0;
  if(transition){
    const t=clamp((now-transition.start)/830);
    if(t>=.45 && !transition.swapped){
      transition.swapped=true;
      if(current!==target)update(target);
    }
    const out=t<.45;
    const f=out?smooth(t/.45):1-smooth((t-.45)/.55);
    boost=f;shift=(out?-1:1)*f*transition.dir;
    object.style.opacity=1-f**6;
    object.style.transform='translateX('+shift*54+'%) scale('+(1-.45*f)+')';
    $('.copy').style.opacity=1-f**4;
    $('.copy').style.filter=f>.05?'blur('+f*6+'px)':'none';
    $('.copy').style.transform='translateY('+shift*36+'px)';
    if(t>=1){
      transition=null;
      if(current!==target)change(target,Math.sign(target-current));
    }
  }
  const yaw=angle+travel*.53+shift*1.4+.43*Math.sin(time*.71);
  const tilt=.13*Math.sin(time*.86)+.16*travel;
  if(draw)draw(current,yaw,tilt,.12*Math.sin(time*.79)-.48*shift,.965,0,.035*Math.sin(time*1.32));
  else fallback.style.transform='rotate('+yaw+'rad) translateY('+Math.sin(time)*2+'%)';
  $('.shadow').style.opacity=.81-.16*Math.sin(time*1.32)-.35*boost;
  $('.orbit').style.transform='rotate('+(-23+travel*12+4*Math.sin(time*.51))+'deg)';
  if(!paused)request();
}
function change(id,dir,instant=false){
  target=id;
  if(instant||paused){
    transition=null;
    object.removeAttribute('style');$('.copy').removeAttribute('style');
    update(id);
  }else if(current!==id&&!transition){
    palette(id);
    transition={dir,start:performance.now()};
    window.soundCue?.(dir);
  }
  request();
}
function go(id,dir){
  const dest=(id+3)%3;
  scrollTo(0,Math.round(dest*distance/2));
  change(dest,dir);
}
$('#prev').onclick=()=>go(target-1,-1);
$('#next').onclick=()=>go(target+1,1);
function rotate(value){
  desired=value;
  canvas.setAttribute('aria-valuenow',Math.round((value*180/Math.PI%360+360)%360));
  request();
}
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',e=>{
  if(paused||e.metaKey||e.ctrlKey||e.shiftKey)return;
  e.preventDefault();
  const destination=$(link.hash);
  destination.setAttribute('tabindex','-1');
  destination.focus({preventScroll:true});
  destination.scrollIntoView({behavior:'smooth'});
  history.replaceState(null,'',link.hash);
}));
$('#rotate').onclick=()=>rotate(desired+Math.PI/2);
canvas.onpointerdown=e=>{
  if(e.button!==0)return;
  drag={x:e.clientX,start:desired};canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{if(drag)rotate(drag.start+(e.clientX-drag.x)*6/canvas.clientWidth)};
canvas.onlostpointercapture=()=>drag=null;
canvas.onkeydown=e=>{
  const step={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];
  if(step||['Home','End'].includes(e.key)){
    e.preventDefault();e.stopPropagation();rotate(step?desired+step*Math.PI/12:e.key==='Home'?0:2*Math.PI);
  }
};
stage.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();const dir=e.key==='ArrowRight'?1:-1;go(target+dir,dir);
  }
};
function size(){
  const w=Math.min(920,Math.round(canvas.clientWidth*Math.min(1.55,devicePixelRatio)));
  if(canvas.width!==w)canvas.width=canvas.height=w;
  distance=$('#top').offsetHeight-stage.offsetHeight;
  request();
}
function mode(stop,initial=false){
  const below=scrollY>distance,offset=scrollY-distance;
  paused=stop;document.body.classList.toggle('static',stop);
  $('#motion').setAttribute('aria-label',stop?'Resume motion':'Pause motion');
  $('#motion use').setAttribute('href',stop?'#play':'#pause');
  size();
  if(!initial){
    scrollTo(0,below?offset+distance:target*distance/2);
    if(transition)change(target,1,true);
  }
}
$('#motion').onclick=()=>mode(!paused);
reduced.onchange=()=>mode(reduced.matches);
mode(paused,true);
update(distance?Math.round(2*clamp(scrollY/distance)):0);target=current;
if(draw){draw(current);fallback.hidden=true}
else{canvas.hidden=true;$('#rotate').hidden=true}
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)request()}).observe(stage);
document.addEventListener('visibilitychange',request);
addEventListener('resize',()=>{
  const before=distance;size();
  if(before&&scrollY<=before+1&&distance!==before)scrollTo(0,distance*clamp(scrollY/before));
});
addEventListener('scroll',()=>{
  document.body.classList.toggle('below',scrollY>distance+stage.offsetHeight*.95);
  if(paused||!distance)return;
  const progress=2*clamp(scrollY/distance),id=Math.round(progress);
  if(target!==id&&Math.abs(progress-target)>.53)change(id,Math.sign(id-target),scrollY>distance+stage.offsetHeight*.5);
},{passive:true});
document.querySelectorAll('[data-piece]').forEach(btn=>btn.onclick=()=>{
  const id=+btn.dataset.piece;
  change(id,1,true);scrollTo(0,id*distance/2);history.replaceState(null,"","#top");
  (draw?canvas:$('#next')).focus({preventScroll:true});
});
function menu(show){
  $('#nav').classList.toggle('visible',show);
  $('#menu').setAttribute('aria-expanded',String(show));
}
$('#menu').onclick=()=>{
  menu(!$('#nav').classList.contains('visible'));
  if($('#nav').classList.contains('visible'))$('#nav a').focus();
};
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menu(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('#nav').classList.contains('visible')){menu(false);$('#menu').focus()}
});
const dialog=$('dialog');
document.querySelectorAll('.plan').forEach((el,i)=>el.onclick=()=>{
  if(i)$('select').selectedIndex=i-1;
  dialog.showModal();
});
$('#save').onclick=()=>{
  const text=['Project type: '+$('select').value,'Object and use: '+$('textarea').value,'Size and quantity: '+$('input').value].join('\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));link.download='print-brief.txt';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
