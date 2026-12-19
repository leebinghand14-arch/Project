// A trefoil made of fine blue strands. Render only when the viewport changes.
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const {sin, cos, PI, hypot} = Math;
function curve(t) {
  return [sin(t)+2*sin(2*t), cos(t)-2*cos(2*t), -sin(3*t)];
}
function render() {
  const size = Math.min(1800, Math.round(canvas.clientWidth * Math.max(2, devicePixelRatio)));
  canvas.width = canvas.height = size;
  ctx.translate(size*.5, size*.515);
  ctx.scale(size/9,size/9);
  ctx.rotate(-.38);
  ctx.globalCompositeOperation = 'lighter';
  let seed = 9;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for(let i=0;i<1700;i++){
    const x=random()*9-4.5, y=random()*9-4.5;
    ctx.fillStyle = 'rgba(76,148,255,'+random()*.8*Math.max(0,1-hypot(x,y)/4.5)+')';
    ctx.fillRect(x,y,.018,.018);
  }
  const frames = Array.from({length:501},(_,i)=>{
    const t=i*2*PI/500;
    const [x,y,z]=curve(t);
    const dx=cos(t)+4*cos(2*t), dy=-sin(t)+4*sin(2*t), dz=-3*cos(3*t);
    const h=hypot(dx,dy), length=hypot(h,dz);
    return {x,y,z,t,u:-dy/h,v:dx/h,w:dz/length,k:h/length};
  });
  for(let j=0;j<340;j++){
    const haze = j>=220;
    const radius = haze ? .8+random()**3*.48 : .66+.15*random();
    const angle = random()*2*PI;
    let prev;
    for(const {x,y,z,t,u,v,w,k} of frames){
      const a=angle+2*t+.5*sin(3*t);
      const r=radius*(1+.14*cos(3*t));
      const px=x+r*(u*cos(a)-v*w*sin(a));
      const py=y+r*(v*cos(a)+u*w*sin(a));
      const light=(1.9+z+r*k*sin(a))/3.8;
      if(haze){
        if(random()<.16){
          ctx.fillStyle='rgba(49,125,255,'+(.18+light*.7)+')';
          ctx.fillRect(px,py,.015,.015);
        }
      }else if(prev){
        ctx.strokeStyle='rgba(31,104,255,'+(.06+.54*light**2)+')';
        ctx.lineWidth=.007;
        ctx.beginPath();
        ctx.moveTo(...prev);
        ctx.lineTo(px,py);
        ctx.stroke();
      }
      prev=[px,py];
    }
  }
}
new ResizeObserver(render).observe(canvas);
