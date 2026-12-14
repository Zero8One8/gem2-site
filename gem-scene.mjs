import * as T from './three.mjs';

// All distances in units of the visible oak surface's height.
export async function mount(card,scatter){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context) throw Error('WebGL2 unavailable');
  const loader=new T.TextureLoader();
  const [wood,atlas]=await Promise.all([loader.loadAsync(card.querySelector('img').src),
    loader.loadAsync(new URL('bracelet-mineral-textures.webp',import.meta.url).href)]);
  wood.colorSpace=T.SRGBColorSpace;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(28,1,.1,10);
  const table=new T.Mesh(new T.PlaneGeometry(1.5,1),new T.MeshBasicMaterial({map:wood}));
  scene.add(table);
  const order=[2,5,0,10,8,9,15,3,6,7,12,5,0,10,7,6,9,3,15,8,2,5];
  const radius=.040, ring=radius/Math.sin(Math.PI/order.length);
  const geometry=new T.SphereGeometry(radius,48,32);
  const shadeGeo=new T.PlaneGeometry(radius*4,radius*4);
  const beads=order.map((index,i)=>{
    const center=new T.Vector2((index%4+.5)/4,1-(Math.floor(index/4)+.5)/4);
    const material=new T.ShaderMaterial({
      uniforms:{atlas:{value:atlas},center:{value:center},turn:{value:0}},
      vertexShader:`varying vec3 n;varying vec3 v;
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
      fragmentShader:`uniform sampler2D atlas;uniform vec2 center;uniform float turn;
        varying vec3 n;varying vec3 v;
        void main(){
          vec3 N=normalize(n),V=normalize(v),L=normalize(vec3(-.48,.68,.75));
          vec2 uv=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*N.xy;
          vec3 col=texture2D(atlas,center+.089*uv*(1.-.18*N.z)).rgb;
          float diff=max(0.,dot(N,L)),rim=pow(1.-max(dot(N,V),0.),3.);
          vec3 R=reflect(-V,N);
          vec2 q=(R-L).xy;
          float windowLight=exp(-dot(q*q,q*q*vec2(760.,115.)));
          float spec=.60*windowLight+.54*pow(max(0.,dot(R,L)),29.);
          float glow=pow(max(0.,dot(N,normalize(vec3(.4,-.7,.51)))),8.);
          float glint=pow(max(0.,dot(R,normalize(vec3(.6,.55,.5)))),95.);
          col=mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.25);
          col*=.65+.47*diff+.18*glow;
          col+=.21*rim+.73*spec+.22*glint+vec3(.13,.06,.015)*max(0.,-N.y);
          gl_FragColor=vec4(col,1.);
        }`
    });
    const gem=new T.Mesh(geometry,material);
    const shadow=new T.Mesh(shadeGeo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{opacity:{value:1}},
      vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 u;uniform float opacity;void main(){float d=length(u-.5);gl_FragColor=vec4(.11,.032,.012,opacity*(.63*exp(-33.*d*d)+.28*exp(-14.*d*d))*(1.-smoothstep(.36,.5,d)));}'
    }));
    scene.add(gem,shadow);
    return {gem,shadow,offsetWidth:82};
  });
  const ease=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*x*(10+x*(-15+6*x))};
  let tracks,frame,start,last=matchMedia("(prefers-reduced-motion: reduce)").matches?8000:0,targets;
  function reset(){
    tracks=scatter(beads,1000,true);
    // Keep angular order when closing the ring to avoid trajectories crossing.
    const sorted=tracks.map((t,i)=>({i,a:Math.atan2(t.at(-1).y-.5,t.at(-1).x-.5)})).sort((a,b)=>a.a-b.a);
    targets=[];
    sorted.forEach(({i},k)=>targets[i]=(k/order.length-.5)*2*Math.PI);
  }
  function draw(ms){
    last=ms;
    const zoom=1-ease(ms/2000)+ease((ms-5650)/2350);
    const viewHeight=.998*(1-.116*zoom);
    camera.position.z=viewHeight/(2*Math.tan(14*Math.PI/180));
    const step=ms*.041;
    beads.forEach(({gem,shadow},i)=>{
      const track=tracks[i],first=track[0],a=targets[i];
      const k=track.findIndex(p=>p.step>=step);
      const b=k<0?track.at(-1):track[k],p=track[Math.max(0,k-1)];
      const f=k<0||!k?1:(step-p.step)/(b.step-p.step);
      const entry=Math.max(0,(first.step-step)/31);
      const close=ease((ms-4000-i*13)/2120);
      const lerp=(u,v)=>u+(v-u)*f;
      let x=lerp(p.x,b.x)-.5, y=.5-lerp(p.y,b.y);
      x+=Math.sin(i*12.31)*entry*.3;
      y+=entry*(1.6-Math.min(1,entry)*.62);
      const z=radius+Math.min(.45,entry*.32)+lerp(p.lift,b.lift)+.028*Math.sin(close*Math.PI);
      gem.position.set(T.MathUtils.lerp(x,ring*Math.cos(a),close),T.MathUtils.lerp(y,-ring*Math.sin(a),close),z);
      gem.material.uniforms.turn.value=i*.67+(lerp(p.angle,b.angle)*.017+entry*2.2)+close*Math.sin(a)*1.6;
      shadow.position.set(gem.position.x+.009+z*.065,gem.position.y-.013-z*.09,.001);
      shadow.scale.setScalar(1+Math.min(.9,(z-radius)*3.5));
      shadow.material.uniforms.opacity.value=radius/z;
    });
    renderer.render(scene,camera);
  }
  function resize(){
    const w=card.clientWidth,h=card.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,2048/w));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;table.scale.x=Math.max(1,camera.aspect/1.5);camera.updateProjectionMatrix();draw(last);
  }
  function tick(now){
    start??=now;draw(Math.min(8000,now-start));
    if(last<8000)frame=requestAnimationFrame(tick);
  }
  reset();resize();
  canvas.setAttribute('aria-hidden','true');
  card.prepend(canvas);
  card.classList.add('has-3d');
  new ResizeObserver(resize).observe(card);
  canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(frame);card.classList.remove('has-3d')});
  return {play(){cancelAnimationFrame(frame);reset();start=null;frame=requestAnimationFrame(tick)},
    stop(){cancelAnimationFrame(frame);draw(8000)}};
}
