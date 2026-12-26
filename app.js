const $=(s,e=document)=>e.querySelector(s), $$=(s,e=document)=>[...e.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches, portrait=matchMedia('(max-aspect-ratio: 4/5)').matches;
const press=(b,all)=>all.forEach(x=>x.setAttribute('aria-pressed',x===b));

// ---- The room: one picture per light, added together on the graphics card ----
const VS='#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0,1);}';
const FS=n=>`#version 300 es
precision highp float; uniform sampler2D t[${n}]; uniform vec3 c[${n}]; uniform vec2 size,look; uniform float gain,seed; out vec4 o;
vec3 agx(vec3 v){ v=mat3(.842479062,.0423282422,.0423756549,.0784336,.878468636,.0784336,.0792237451,.0791661274,.879142974)*v; vec3 x=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.),a=x*x,b=a*a;
  v=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232; v=pow(max(v,0.),vec3(look.x)); float l=dot(v,vec3(.2126,.7152,.0722)); v=l+look.y*(v-l);
  return clamp(mat3(1.196879005,-.0528968518,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297441,-.0989611768,1.151073673)*v,0.,1.); }
void main(){ vec2 u=gl_FragCoord.xy/size; u.y=1.-u.y; vec3 s=vec3(0.),q; ${Array.from({length:n},(_,i)=>`q=texture(t[${i}],u).rgb; s+=q*q*c[${i}];`).join(' ')}
  vec3 r=agx(s*gain); float g=fract(sin(dot(gl_FragCoord.xy+seed,vec2(12.9898,78.233)))*43758.5453)-.5; o=vec4(r+g*.018,1.); }`;
async function room(el,name,start){
  const cv=$('canvas',el), gl=cv.getContext('webgl2',{antialias:false}); if(!gl) return null;
  const info=await (await fetch(`img/${name}.json`)).json(), n=info.layers.length;
  const pics=await Promise.all(info.layers.map(async l=>{ const i=new Image(); i.src=`img/${name}-${l.k}.webp`; await i.decode(); return i; }));
  const p=gl.createProgram(); for(const [k,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS(n)]]){ const h=gl.createShader(k); gl.shaderSource(h,s); gl.compileShader(h); gl.attachShader(p,h); } gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)){ console.warn(gl.getProgramInfoLog(p)); return null; }
  gl.useProgram(p); const u=k=>gl.getUniformLocation(p,k);
  pics.forEach((im,i)=>{ gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE); });
  gl.uniform1iv(u('t'),pics.map((_,i)=>i)); gl.uniform2fv(u('look'),info.look); gl.uniform1f(u('gain'),info.exp);
  const now={...start}, want={...start}; let going=false;
  const draw=()=>{ const d=Math.min(devicePixelRatio,2), w=Math.min(2400,Math.round(cv.clientWidth*d)), h=Math.round(w*cv.clientHeight/cv.clientWidth); if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; } gl.viewport(0,0,w,h); gl.uniform2f(u('size'),w,h); gl.uniform1f(u('seed'),1);
    gl.uniform3fv(u('c'),info.layers.flatMap(l=>l.col.map(v=>v*l.scale*info.mix[l.k]*(now[l.k]??1)))); gl.drawArrays(gl.TRIANGLES,0,3); };
  const step=()=>{ let more=false; for(const k in want){ const d=want[k]-(now[k]??1); if(Math.abs(d)>.004&&!calm){ now[k]=(now[k]??1)+d*.14; more=true; } else now[k]=want[k]; } draw(); going=more; if(more) requestAnimationFrame(step); };
  addEventListener('resize',draw); draw();
  if(info.screen){ const s=new Image(); s.src=`img/${name}.webp`; s.alt=''; s.className='laptop'; s.style.clipPath=`polygon(${info.screen.map(([x,y])=>`${x*100}% ${y*100}%`).join(',')})`; cv.after(s); } // the laptop's screen stays on whatever the lamps do
  el.classList.add('live');
  return { set(v){ Object.assign(want,v); if(!going){ going=true; requestAnimationFrame(step); } }, info };
}

const APPS=JSON.parse($('#spots').textContent);
const view=portrait?'tall':'hero', hero=$('[data-room]');
fetch(`img/${view}.json`).then(r=>r.json()).then(({spots})=>{ const nav=$('.spots'); for(const [id,[name,what]] of Object.entries(APPS)){ if(!spots[id]) continue; const [x,y]=spots[id]; if(x<.02||x>.98||y<.02||y>.98) continue; const a=document.createElement('a'); a.href='#'+id; a.style.left=x*100+'%'; a.style.top=y*100+'%'; a.className=x>.78?'edge':x<.2?'start':''; a.innerHTML=`<span><b>${name}</b>${what}</span>`; nav.append(a); } });
room(hero,view,{}).then(r=>{ if(!r) return; const box=$('.lights'); box.hidden=false;
  $$('button',box).forEach(b=>b.onclick=()=>{ const on=b.getAttribute('aria-pressed')!=='true'; b.setAttribute('aria-pressed',on); r.set({[b.dataset.light]:on?1:0}); });
  $('input',box).oninput=e=>r.set({1:1-.93*e.target.value/100}); }).catch(console.warn);

// ---- What you see, what a computer gets ----
$('.both input').oninput=e=>$('.both').style.setProperty('--at',e.target.value+'%');

// ---- Whereabouts ----
fetch('img/top.json').then(r=>r.json()).then(at=>{ const pin=$('.pin'), all=$$('[data-pin]'); const go=b=>{ const [x,y]=at[b.dataset.pin]; pin.style.left=x*100+'%'; pin.style.top=y*100+'%'; pin.firstChild.textContent={keys:'Keys',book:'Book',passport:'Passport'}[b.dataset.pin]; press(b,all); }; all.forEach(b=>b.onclick=()=>go(b)); go(all[0]); });

// ---- Better XR: the app's own three modes. Angles are in degrees. ----
{ const f=$('.look'), pic=$('img',f), scr=$('.screens',f), btns=$$('[data-mode]'); let head=0,want=0,anchor=0,mode='anchored',last=0,run=false; const GAP=4, SPEED=3;
  const span=()=>(pic.clientWidth-f.clientWidth)/2, perDeg=()=>pic.clientWidth/154.7, clamp=v=>{ const m=Math.max(0,span()/perDeg()); return Math.max(-m,Math.min(m,v)); };
  const tick=t=>{ const dt=Math.min(.05,(t-last)/1000||.016); last=t; head+=(want-head)*(calm?1:1-Math.exp(-14*dt)); const d=head-anchor; if(mode==='follow'&&Math.abs(d)>GAP) anchor+=(d-Math.sign(d)*GAP)*(1-Math.exp(-SPEED*dt)); if(mode==='locked') anchor=head;
    pic.style.transform=`translateX(${-span()-head*perDeg()}px)`; scr.style.transform=`translateX(${(anchor-head)*perDeg()}px)`; run=Math.abs(want-head)>.01||(mode==='follow'&&Math.abs(head-anchor)>GAP+.02); if(run) requestAnimationFrame(tick); };
  const wake=()=>{ if(!run){ run=true; last=performance.now(); requestAnimationFrame(tick); } }; let from=null;
  f.onpointerdown=e=>{ from=[e.clientX,want]; f.setPointerCapture(e.pointerId); }; f.onpointermove=e=>{ if(from){ want=clamp(from[1]-(e.clientX-from[0])/perDeg()); f.classList.add('looked'); wake(); } }; f.onpointerup=f.onpointercancel=()=>from=null;
  f.onkeydown=e=>{ const s={ArrowLeft:-8,ArrowRight:8}[e.key]; if(s){ e.preventDefault(); want=clamp(want+s); wake(); } };
  btns.forEach(b=>b.onclick=()=>{ mode=b.dataset.mode; if(mode==='anchored') anchor=0; press(b,btns); wake(); }); pic.addEventListener('load',wake); addEventListener('resize',wake); wake(); }

// ---- Wallwake ----
for(const app of $$('.app:has([data-scene])')){ const all=[...app.querySelectorAll('[data-scene]')]; all.forEach(b=>b.onclick=()=>{ press(b,all); app.querySelectorAll('[data-shot]').forEach(i=>i.classList.toggle('on',i.dataset.shot===b.dataset.scene)); }); }
$('[data-plug]').onclick=e=>{ const off=$('#wallwake').classList.toggle('unplugged'); e.target.textContent=off?'Plug it back in':'Pull the plug'; $('.state').textContent=off?'On battery. Wallwake let go, so the Mac slept.':'On power. The Mac stays awake.'; };

// ---- Signal Predictor: a short demo cycle, only while it is on screen ----
{ const s=$('#signal'), out=$('.count'); const G=8,Y=3,R=11,C=G+Y+R; let timer; const show=()=>{ const t=(Date.now()/1000)%C, c=t<G?'green':t<G+Y?'yellow':'red'; $$('[data-lamp]',s).forEach(i=>i.classList.toggle('on',i.dataset.lamp===c)); out.textContent=c==='green'?'Go':`Green in ${Math.ceil(C-t)} s`; };
  new IntersectionObserver(([e])=>{ clearInterval(timer); if(e.isIntersecting){ show(); timer=setInterval(show,200); } }).observe(s); }

// ---- Goodnight ----
new IntersectionObserver(async([e],o)=>{ if(!e.isIntersecting) return; o.disconnect(); const r=await room($('[data-night]'),'hero',{1:.10,0:.5}).catch(()=>null); if(!r) return; const b=$('[data-out]'); b.hidden=false; let on=true; b.onclick=()=>{ on=!on; r.set({4:on?1:0,0:on?.5:0,1:on?.10:.05}); b.textContent=on?'Turn off the lamp on your way out':'Turn it back on'; $('.bye p').textContent=on?'That’s the room.':'The laptop stays on. It’s plugged in.'; }; },{rootMargin:'600px'}).observe($('footer'));
