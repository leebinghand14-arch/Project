// Parametric objects, all coordinates in local model space.
function objectRenderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:false});
  if(!gl)return null;
  const program=gl.createProgram();
  function shader(type,src){
    const sh=gl.createShader(type);gl.shaderSource(sh,'#version 300 es\n'+src);
    gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
  }
  shader(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 detail;
    uniform vec4 pose;
    uniform vec2 offset;
    out vec3 n,d,pos;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 spin(vec3 p){
      p.xz=rot(pose.y)*p.xz;
      p.yz=rot(pose.x)*p.yz;
      p.xy=rot(pose.z)*p.xy;
      return p;
    }
    void main(){
      n=spin(normal);d=detail;pos=spin(point);
      gl_Position=vec4(pos.xy*pose.w+offset,-pos.z*.55,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    in vec3 n,d,pos;
    out vec4 outColor;
    uniform vec3 pigment;
    uniform float reveal;
    void main(){
      if(pos.y>reveal)discard;
      vec3 N=normalize(n);
      vec3 L=normalize(vec3(-.55,.84,.46));
      vec3 V=vec3(0,0,1);
      float diff=dot(N,L);
      float gloss=pow(max(0.,dot(N,normalize(L+V))),34.);
      float edge=pow(1.-abs(N.z),3.);
      float rim=max(0.,dot(N,normalize(vec3(.85,.35,-.4))));
      float ribs=sin(d.y)*smoothstep(0.,3.,3.-min(3.,fwidth(d.y)));
      float ao=d.x*(.85+.15*pos.z);
      vec3 base=mix(pigment*vec3(.63,.19,.24),pigment,smoothstep(-.8,.65,diff));
      vec3 col=base*(.64+.66*ao)*ao+.19*max(0.,diff)*pigment;
      col+=vec3(.95,.97,1.)*(gloss*.32+.24*rim*rim+.12*edge)*ao;
      col+=.038*ribs*ao+.06*d.z;
      col+=.028*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5);
      outColor=vec4(col,1.);
    }`);
  gl.linkProgram(program);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  const uniform=name=>gl.getUniformLocation(program,name);
  const [pose,offset,pigment,reveal]=['pose','offset','pigment','reveal'].map(uniform);
  const {sin,cos,PI,exp,hypot}=Math,tau=2*PI;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const unit=a=>{const m=hypot(...a)||1;return a.map(v=>v/m)};
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const spine=t=>[.237*(sin(t)+2*sin(2*t)),.237*(cos(t)-2*cos(2*t))+.045,-.306*sin(3*t)];
  const samples=Array.from({length:54},(_,i)=>spine(tau*i/54));
  function geometry(id){
    const rows=id?130:648,cols=id?216:40;
    const vertices=new Float32Array((rows+1)*(cols+1)*9),indices=new Uint32Array(rows*cols*6);
    let at=0,ix=0;
    for(let i=0;i<=rows;i++){
      const t=i/rows*tau,center=spine(t);
      const tangent=unit(sub(spine(t+.001),spine(t-.001)));
      const B=unit(cross(tangent,[0,0,1])),C=cross(tangent,B);
      const neighbors=samples.filter((p,j)=>Math.cos(t-j*tau/54)<.66);
      for(let j=0;j<=cols;j++){
        const a=j/cols*tau;
        let p,ao=1,texture=0,accent=0;
        if(!id){
          const r=.218+.011*cos(t*108);
          p=center.map((v,k)=>v+r*(cos(a)*B[k]+sin(a)*C[k]));
          let nearest=1;
          for(const q of neighbors){
            const x=p[0]-q[0],y=p[1]-q[1],z=p[2]-q[2];
            nearest=Math.min(nearest,x*x+y*y+z*z);
          }
          ao=.45+.55*Math.min(1,Math.max(0,(Math.sqrt(nearest)-.225)*2.2));
          texture=t*540;
        }else{
          // Outer profile, rolled lip, recessed interior and floor.
          const u=Math.min(1,i/96),inside=i>98;
          let h=inside?1-(i-99)/32:u;
          if(i===130)h=.08;
          let r=id===1?.43+.235*sin(5.65*h+.24)+.15*h:.62+.035*cos(h*PI);
          const wave=id===1?cos(28*a-5*h):cos(36*a);
          r+=.027*wave;
          if(id===2)r+=.065*cos(5*a);
          if(i>=97)r-=.073*Math.min(1,(i-96)/3);
          if(i===130)r=.001;
          p=[r*cos(a),(h-.5)*(id===1?1.52:1.11),r*sin(a)];
          ao=inside?.2+.6*h**6:.85+.12*h+.04*wave;
          texture=h*145*tau;accent=i===97?1:0;
        }
        vertices.set([...p,0,0,0,ao,texture,accent],at);at+=9;
        if(i<rows&&j<cols){
          const k=i*(cols+1)+j,m=k+cols+1;
          indices.set([k,k+1,m,m,k+1,m+1],ix);ix+=6;
        }
      }
    }
    const get=(i,j)=>{const k=9*(i*(cols+1)+j);return vertices.subarray(k,k+3)};
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const along=sub(get(i===rows?(id?rows:1):i+1,j),get(i?i-1:(id?0:rows-1),j));
      const around=sub(get(i,j===cols?1:j+1),get(i,j?j-1:cols-1));
      const n=unit(cross(along,around));
      vertices.set(id?n:n.map(v=>-v),9*(i*(cols+1)+j)+3);
    }
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    function buffer(type,data){gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,data,gl.STATIC_DRAW)}
    buffer(gl.ARRAY_BUFFER,vertices);buffer(gl.ELEMENT_ARRAY_BUFFER,indices);
    for(let k=0;k<3;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,3,gl.FLOAT,false,36,k*12)}
    return {vao,count:indices.length};
  }
  const models=[],colors=[[1,.83,.045],[.32,.41,1],[.78,1,.2]];
  const prepare=window.requestIdleCallback||((fn)=>setTimeout(fn,150));
  prepare(()=>{models[1]??=geometry(1);prepare(()=>{models[2]??=geometry(2)})});
  return function render(id,turn=0,tilt=0,roll=0,size=.97,x=0,y=0,cut=2,color=colors[id]){
    const mesh=models[id]??=geometry(id);
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(pose,(id===2 ? .46 : .23)+tilt,turn,roll+(id===0 ? .32 : id===1 ? -.19 : .14),size);
    gl.uniform2f(offset,x+(id?0:.063),y);gl.uniform3fv(pigment,color);gl.uniform1f(reveal,cut);
    gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_INT,0);
  }
}
