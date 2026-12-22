// @ts-nocheck
/**
 * Sip & Shine interaction engine.
 * Ported unchanged from the original single-page build so every animation behaves identically:
 * real-time Three.js cup + ingredients, flavour switching (drag / swipe / keys), GSAP + ScrollTrigger
 * story, Lenis smooth scroll, cart + sticky cart bar, size popup, demo account, checkout and orders.
 * React renders the markup once (see src/pages/Index.tsx); this module then drives it by element id.
 */
import * as THREE from 'three';
import gsapCore from 'gsap';
import { ScrollTrigger as ST } from 'gsap/ScrollTrigger';
import LenisCore from 'lenis';
import { F, SIZES } from '@/data/flavours';
import { cartSubtotal, deliveryFee } from '@/lib/cart-rules';
import { loadAccount, authenticate, saveAccount, saveAddress, submitDemoOrder, signOut } from '@/lib/store-account';
import { supabase } from '@/integrations/supabase/client';

let started = false;

export function initSite(): void {
if (started) return;
started = true;
const gsap = gsapCore;
const Lenis = LenisCore;
// the engine checks window.gsap / window.ScrollTrigger / window.Lenis before using them
Object.assign(window, { gsap: gsapCore, ScrollTrigger: ST, Lenis: LenisCore });
const ScrollTrigger = ST;
if('scrollRestoration' in history)history.scrollRestoration='manual';
if(!location.hash)window.scrollTo(0,0);
let touched=false;for(const ev of['wheel','touchstart','keydown','pointerdown'])addEventListener(ev,()=>touched=true,{once:true,passive:true});
const toTop=()=>{if(location.hash||touched)return;window.scrollTo(0,0);lenis?.scrollTo(0,{immediate:true,force:true})};
addEventListener('load',()=>setTimeout(toTop,0));
/* ---------- flavour data ---------- */

const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE=matchMedia('(pointer: fine)').matches;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const money=n=>'$'+n.toFixed(2);
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const sm=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const D=RM?0.001:1;
const root=document.documentElement;
let cur=0,busy=false,pending=null,snaps=[],snapsCup=[],snapsShop=[],snapsShopIng=[];
const st={cart:[],size:0,qty:1};

/* ---------- static markup from data ---------- */
const lum=h=>{const v=[1,3,5].map(k=>parseInt(h.slice(k,k+2),16)/255);return .2126*v[0]+.7152*v[1]+.0722*v[2]};
$('#sel').innerHTML=F.map((f,i)=>`<button class="sw" style="--c:${f.bg}" data-i="${i}" aria-label="${f.name}" aria-pressed="${i===0}"><img alt="" data-snapc="${i}" hidden><span class="sw-l">${f.short}</span></button>`).join('');
$('#cards').innerHTML=F.map((f,i)=>`<article class="card" data-i="${i}" style="--c:${f.bg};--c2:${f.bg2};--k:${f.ink};--a:${f.acc};--ai:${lum(f.acc)>.55?f.dark:'#fff'}"><div class="card-m"><span class="card-w" aria-hidden="true">${f.word}</span><span class="ph" data-ph="${i}"></span><img alt="${f.name} with ingredients" data-snap="${i}" hidden></div><div class="card-b"><div class="card-top"><span class="card-k">${f.kick}</span><b class="card-p">${money(f.price)}</b></div><h3 class="card-n">${f.name}</h3><p class="card-t">${f.desc}</p><div class="card-r"><button class="card-x" data-x="${i}">Explore flavour</button><button class="card-add" data-add="${i}" aria-label="Add ${f.name} to cart">Add +</button></div></div></article>`).join('');
$('#fpick').innerHTML=F.map((f,i)=>`<button data-i="${i}" style="--c:${f.bg}" aria-pressed="${i===0}"><i></i>${f.short}</button>`).join('');
$('#sizes').insertAdjacentHTML('beforeend',SIZES.map((s,i)=>`<label><input type="radio" name="size" id="size${i}" value="${i}" ${i===0?'checked':''}><b>${s.n}</b><span>${s.ml} ml${s.add?' · +'+money(s.add):''}</span></label>`).join(''));
const mq=F.map(f=>`<span>${f.name} ✦</span>`).join('');$('#marq').innerHTML=mq+mq;

function bindText(f,i){
 $$('[data-f]').forEach(el=>{const k=el.dataset.f;if(k==='price')el.textContent=money(f.price);else if(f[k]!=null)el.textContent=f[k]});
 $('#hChips').innerHTML=f.chips.map(c=>`<li>${c}</li>`).join('');
 $('#hInside').innerHTML=f.inside.map(x=>`<li><span><b>${x[1]}</b><small>${x[2]}</small></span></li>`).join('');
 $('#insideList').innerHTML=f.inside.map(x=>`<li><b>${x[1]}</b><small>${x[2]}</small></li>`).join('');
 $('#hStats').innerHTML=f.stats.map(s=>`<div><dt>${s[0]}</dt><dd>${s[1]}</dd></div>`).join('');
 $('#hIdx').textContent=String(i+1).padStart(2,'0');
 $('#hName').innerHTML=[...f.name].map(c=>`<span class="c">${c}</span>`).join('');
 $('#hName').setAttribute('aria-label',f.name);
 $$('#sel .sw').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
 $$('#fpick button').forEach((b,k)=>b.setAttribute('aria-pressed',k===i));
 $('#bigword').textContent=f.word;
 if(snapsShop[i]){$('#sImg').src=snapsShop[i];$('#sIng').src=snapsShopIng[i]}
 $('#sImg').alt=f.name+' in a domed cup';
 updTotal();
}
function setVars(f,instant){
 const v={'--ink':f.ink,'--acc':f.acc,'--soft':f.soft,'--bg2':f.bg2};
 root.style.setProperty('--bg',f.bg);
 if(instant||!window.gsap){for(const k in v)root.style.setProperty(k,v[k]);root.style.setProperty('--base',f.bg)}
 else gsap.to(root,{...v,duration:.9*D,ease:'power2.inOut'});
}

/* ---------- 3D ---------- */
const T=THREE;
let glOK=false,renderer,scene,camera,cupA,lights={},VH=3,VW=3;
const items=[];
const S={switchRot:0,drag:0,dip:0,intro:RM?1:0,idle:0};
const P={meet:0,inside:0,pour:0};
const ptr={x:0,y:0,tx:0,ty:0};
const C=h=>new T.Color(h).convertSRGBToLinear();
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hx=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16));
const mixc=(a,b,t)=>{const A=hx(a),B=hx(b);return`rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')})`};

function softTex(){return mc('soft',()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,10,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.6,'#e6e6e6');g.addColorStop(1,'#000');x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)})}
function makeEnv(r){
 const s=new T.Scene();
 const sg=new T.SphereGeometry(30,32,16),pa=sg.attributes.position,col=[];
 for(let i=0;i<pa.count;i++){const y=pa.getY(i)/30,v=y>0?lerp(.32,.62,y):lerp(.32,.1,-y);col.push(v*1.02,v,v*.97)}
 sg.setAttribute('color',new T.Float32BufferAttribute(col,3));
 s.add(new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
 const st=softTex();
 const panel=(w,h,x,y,z,b)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:st,side:T.DoubleSide}));m.material.color.setRGB(b,b,b);m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
 panel(14,10,-13,7,10,7);panel(4,18,13,1,5,6);panel(18,5,0,15,-4,3);panel(10,10,0,-6,-16,1.4);panel(3,14,-15,0,-5,3.5);panel(6,6,8,-8,8,1.2);
 const pm=new T.PMREMGenerator(r);const t=pm.fromScene(s,.035).texture;pm.dispose();return t;
}
function addLights(sc){
 const L={};
 L.hemi=new T.HemisphereLight(0xffffff,0xffffff,.42);sc.add(L.hemi);
 L.key=new T.DirectionalLight(0xffffff,1.35);L.key.position.set(-4,6,6);sc.add(L.key);
 L.rimR=new T.DirectionalLight(0xffffff,1.0);L.rimR.position.set(6,2,-4);sc.add(L.rimR);
 L.rimL=new T.DirectionalLight(0xffffff,.9);L.rimL.position.set(-6,1,-3);sc.add(L.rimL);
 L.fill=new T.DirectionalLight(0xffffff,.35);L.fill.position.set(0,-1,8);sc.add(L.fill);
 return L;
}
function tintLights(L,fa,fb,t){const a=C(fa.bg),b=C(fb.bg);L.hemi.groundColor.copy(a).lerp(b,t);L.rimR.color.set(0xffffff).lerp(C(fa.soft).lerp(C(fb.soft),t),.6);L.rimL.color.copy(C(fa.bg).lerp(C(fb.bg),t)).lerp(new T.Color(1,1,1),.4)}
function setTone(r){r.outputEncoding=T.sRGBEncoding;r.localClippingEnabled=true;r.setClearColor(0,0)}

/* geometry, material and texture caches */
const GC={},MC={};
const gc=(k,f)=>GC[k]||(GC[k]=f()),mc=(k,f)=>MC[k]||(MC[k]=f());
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const ctex=(c,srgb)=>{const t=new T.CanvasTexture(c);if(srgb)t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t};
function noiseCanvas(seed,sz=256){const c=cv(sz,sz),x=c.getContext('2d');x.fillStyle='#808080';x.fillRect(0,0,sz,sz);const r=mulberry(seed);[8,16,32,64,sz].forEach((n,o)=>{const s=cv(n,n),sx=s.getContext('2d'),d=sx.createImageData(n,n);for(let i=0;i<n*n;i++){const v=r()*255;d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=v;d.data[i*4+3]=255}sx.putImageData(d,0,0);x.globalAlpha=[.5,.4,.3,.25,.22][o];x.drawImage(s,0,0,sz,sz)});x.globalAlpha=1;return c}
function noiseTex(seed,rx=1,ry=1){return mc('nz'+seed+'_'+rx+'_'+ry,()=>{const t=ctex(noiseCanvas(seed));t.repeat.set(rx,ry);return t})}
function fiberTex(rx=1,ry=1){return mc('fb'+rx+ry,()=>{const c=cv(256,256),x=c.getContext('2d'),r=mulberry(5);x.fillStyle='#808080';x.fillRect(0,0,256,256);for(let i=0;i<260;i++){const v=Math.round(90+r()*90);x.strokeStyle=`rgba(${v},${v},${v},.6)`;x.lineWidth=.6+r()*2;const px=r()*256;x.beginPath();x.moveTo(px,0);x.bezierCurveTo(px+r()*8-4,85,px+r()*8-4,170,px+r()*6-3,256);x.stroke()}const t=ctex(c);t.repeat.set(rx,ry);return t})}
function rbox(w,h,d,r,seg=5){const g=new T.BoxGeometry(w,h,d,seg,seg,seg),p=g.attributes.position,n=g.attributes.normal,v=new T.Vector3(),c=new T.Vector3(),hx=w/2-r,hy=h/2-r,hz=d/2-r;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);c.set(clamp(v.x,-hx,hx),clamp(v.y,-hy,hy),clamp(v.z,-hz,hz));const nn=v.clone().sub(c).normalize();v.copy(c).addScaledVector(nn,r);p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,nn.x,nn.y,nn.z)}return g}
function radTex(){return mc('rad',()=>{const c=cv(128,128),x=c.getContext('2d'),r=mulberry(9);for(let i=0;i<60;i++){const px=40+r()*48,py=40+r()*48,rr=10+r()*26,g=x.createRadialGradient(px,py,0,px,py,rr);g.addColorStop(0,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}return new T.CanvasTexture(c)})}
function leafTex(base,light,dark){return mc('lt'+base,()=>{const c=cv(128,256),x=c.getContext('2d'),g=x.createLinearGradient(0,0,128,0);g.addColorStop(0,dark);g.addColorStop(.5,base);g.addColorStop(1,dark);x.fillStyle=g;x.fillRect(0,0,128,256);const r=mulberry(3);
 x.globalAlpha=.25;for(let i=0;i<500;i++){x.fillStyle=r()>.5?light:dark;x.fillRect(r()*128,r()*256,1.5,1.5)}x.globalAlpha=1;
 x.strokeStyle=light;x.lineWidth=4;x.beginPath();x.moveTo(64,256);x.lineTo(64,0);x.stroke();x.lineWidth=1.6;x.globalAlpha=.7;
 for(let i=1;i<9;i++){const y=256-i*28;for(const s of[-1,1]){x.beginPath();x.moveTo(64,y);x.quadraticCurveTo(64+s*30,y-18,64+s*62,y-40);x.stroke()}}x.globalAlpha=1;return ctex(c,true)})}
const SPRO=[[0,-.52],[.13,-.46],[.26,-.32],[.36,-.12],[.4,.08],[.37,.24],[.28,.35],[.13,.41],[0,.42]];
const sprR=y=>{for(let i=1;i<SPRO.length;i++){const a=SPRO[i-1],b=SPRO[i];if(y<=b[1])return lerp(a[0],b[0],(y-a[1])/(b[1]-a[1]))}return 0};
function leafGeo(len,wid,bend){const s=new T.Shape();s.moveTo(0,0);s.bezierCurveTo(wid,len*.2,wid*.9,len*.7,0,len);s.bezierCurveTo(-wid*.9,len*.7,-wid,len*.2,0,0);const g=new T.ShapeGeometry(s,16),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);uv.setXY(i,(x/wid+1)/2,y/len);p.setZ(i,bend*(x*x)*6+Math.sin(y/len*Math.PI)*bend*.6-Math.abs(x)*bend*.4);p.setY(i,y-len/2)}g.computeVertexNormals();return g}
class Helix extends T.Curve{constructor(turns,r0,r1,h){super();this.k=[turns,r0,r1,h]}getPoint(t,o=new T.Vector3()){const[n,r0,r1,h]=this.k,a=t*n*Math.PI*2,r=lerp(r0,r1,Math.pow(t,.85));return o.set(Math.cos(a)*r,t*h,Math.sin(a)*r)}}
function taperTube(curve,seg,rad,rs,taper,ridge=0,nr=8){const g=new T.TubeGeometry(curve,seg,rad,rs,false),p=g.attributes.position,v=new T.Vector3(),c=new T.Vector3();for(let i=0;i<p.count;i++){const j=Math.floor(i/(rs+1)),k=i%(rs+1),t=j/seg;curve.getPoint(t,c);v.fromBufferAttribute(p,i).sub(c).multiplyScalar(taper(t)*(1+ridge*Math.cos(k/rs*Math.PI*2*nr+t*30))).add(c);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();return g}
const phys=(o)=>new T.MeshPhysicalMaterial(o);

function make(t,f){
 const g=new T.Group();
 if(t==='straw'){
  g.add(new T.Mesh(gc('sb',()=>{const geo=new T.LatheGeometry(SPRO.map(a=>new T.Vector2(a[0],a[1])),48),p=geo.attributes.position,cl=[],a=C('#B80C26'),b=C('#E81B36'),w=C('#F6A890'),tc=new T.Color();for(let i=0;i<p.count;i++){const y=p.getY(i);tc.copy(a).lerp(b,sm(-.5,.0,y)).lerp(w,sm(.26,.42,y)*.8);cl.push(tc.r,tc.g,tc.b)}geo.setAttribute('color',new T.Float32BufferAttribute(cl,3));return geo}),mc('sb',()=>phys({vertexColors:true,roughness:.3,clearcoat:1,clearcoatRoughness:.18,bumpMap:noiseTex(21,6,4),bumpScale:.012,sheen:C('#ff8a8a')}))));
  const seeds=new T.InstancedMesh(gc('seed',()=>new T.SphereGeometry(.018,6,4).scale(1,1.7,.7)),mc('seed',()=>new T.MeshStandardMaterial({color:C('#F2C24A'),roughness:.45})),52);
  const r=mulberry(7),m=new T.Matrix4(),q=new T.Quaternion(),sv=new T.Vector3(1,1,1),pv=new T.Vector3();
  for(let i=0;i<52;i++){const y=lerp(-.44,.3,r()),a=r()*Math.PI*2,rr=sprR(y)-.002;pv.set(Math.cos(a)*rr,y,Math.sin(a)*rr);q.setFromUnitVectors(new T.Vector3(0,1,0),pv.clone().setY(0).normalize().add(new T.Vector3(0,.3,0)).normalize());m.compose(pv,q,sv);seeds.setMatrixAt(i,m)}
  g.add(seeds);
  const lm=mc('cal',()=>new T.MeshStandardMaterial({map:leafTex('#2E8F3A','#7FCB6A','#1D5E26'),roughness:.55,side:T.DoubleSide})),lg=gc('cal',()=>leafGeo(.26,.09,.18));
  for(let i=0;i<7;i++){const l=new T.Mesh(lg,lm),c=new T.Group();c.rotation.y=i/7*Math.PI*2;l.rotation.set(-1.25,0,0);l.position.set(0,.42,.1);c.add(l);g.add(c)}
  const stem=new T.Mesh(gc('stem',()=>new T.CylinderGeometry(.018,.026,.16,8)),mc('stemm',()=>new T.MeshStandardMaterial({color:C('#3C8A36'),roughness:.6})));stem.position.y=.5;g.add(stem);
 }else if(t==='mango'){
  g.add(new T.Mesh(gc(t,()=>rbox(.42,.42,.42,.09)),mc(t,()=>phys({color:C('#FFA012'),roughness:.32,clearcoat:1,clearcoatRoughness:.12,bumpMap:fiberTex(1,1),bumpScale:.02,roughnessMap:fiberTex(1,1),emissive:C('#FF5A00'),emissiveIntensity:.08,sheen:C('#ffcf6e')}))));
 }else if(t==='pine'){
  // pineapple wedge: juicy flesh with a pale core edge and a textured rind
  const w=gc('pinew',()=>{const sh=new T.Shape();sh.moveTo(0,.26);sh.lineTo(-.24,-.16);sh.quadraticCurveTo(0,-.2,.24,-.16);sh.closePath();const g2=new T.ExtrudeGeometry(sh,{depth:.26,bevelEnabled:true,bevelThickness:.035,bevelSize:.03,bevelSegments:4,curveSegments:10});g2.translate(0,0,-.13);g2.computeVertexNormals();return g2});
  g.add(new T.Mesh(w,mc('pine',()=>phys({color:C('#FFD43B'),roughness:.3,clearcoat:1,clearcoatRoughness:.1,bumpMap:fiberTex(2,2),bumpScale:.025,emissive:C('#FFB300'),emissiveIntensity:.1,sheen:C('#fff4b0')}))));
  const core=new T.Mesh(gc('pinec',()=>new T.CylinderGeometry(.03,.03,.34,10)),mc('pinec',()=>phys({color:C('#FFF1A6'),roughness:.5})));core.rotation.x=Math.PI/2;core.position.y=.22;g.add(core);
  const rt=mc('rindt',()=>{const c=cv(128,64),x=c.getContext('2d');x.fillStyle='#7A5A1E';x.fillRect(0,0,128,64);for(let i=0;i<8;i++)for(let j=0;j<4;j++){const px=i*16+(j%2)*8,py=j*16+8;x.fillStyle='#A8822E';x.beginPath();x.moveTo(px,py-7);x.lineTo(px+7,py);x.lineTo(px,py+7);x.lineTo(px-7,py);x.fill();x.fillStyle='#4E6A22';x.fillRect(px-1.5,py-1.5,3,3)}return ctex(c,true)});
  const rind=new T.Mesh(gc('rind',()=>{const b=rbox(.56,.07,.34,.03,4),p=b.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+p.getX(i)**2*.25);b.computeVertexNormals();return b}),mc('rind',()=>new T.MeshStandardMaterial({map:rt,roughness:.8,bumpMap:rt,bumpScale:.04})));rind.position.y=-.21;g.add(rind);
 }else if(t==='mint'||t==='tea'){
  const mint=t==='mint';
  g.add(new T.Mesh(gc('lf'+t,()=>leafGeo(mint?.62:.78,mint?.3:.24,.12)),mc('lf'+t,()=>phys({map:mint?leafTex('#2BA34C','#8EDC97','#16692E'):leafTex('#3E8C32','#A6D47A','#22561C'),roughness:.42,clearcoat:.35,side:T.DoubleSide,bumpMap:noiseTex(4,3,3),bumpScale:.004}))));
 }else if(t==='ice'){
  g.add(new T.Mesh(gc('ice',()=>rbox(.5,.5,.5,.08,4)),mc('ice',()=>phys({color:C('#EAF7FF'),roughness:.06,metalness:0,clearcoat:1,clearcoatRoughness:.05,transparent:true,opacity:.38,envMapIntensity:3,depthWrite:false,bumpMap:noiseTex(8,2,2),bumpScale:.03}))));
  const ed=new T.Mesh(GC.ice,mc('iceb',()=>new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.12,side:T.BackSide,depthWrite:false})));ed.scale.setScalar(.98);g.add(ed);
  const core=new T.Mesh(gc('icec',()=>rbox(.3,.3,.3,.1,3)),mc('icec',()=>new T.MeshStandardMaterial({color:0xffffff,map:radTex(),transparent:true,opacity:.55,depthWrite:false,roughness:1})));core.rotation.set(.5,.3,.2);g.add(core);
 }else if(t==='drop'||t==='caramel'){
  const pts=[];for(let i=0;i<=20;i++){const a=i/20*Math.PI;const k=a>Math.PI/2?(a-Math.PI/2)/(Math.PI/2):0;pts.push(new T.Vector2(Math.sin(a)*.11*(1-k*.25),-Math.cos(a)*.11+k*k*.14))}
  const col=t==='caramel'?'#C9761F':(f?f.liq[1]:'#ffffff');
  g.add(new T.Mesh(gc('drop',()=>new T.LatheGeometry(pts,28)),mc('drop'+col,()=>phys({color:C(col),roughness:.02,clearcoat:1,transparent:true,opacity:t==='caramel'?.96:.78,envMapIntensity:2.4}))));
 }else if(t==='bean'){
  g.add(new T.Mesh(gc('bean',()=>{const s=new T.SphereGeometry(.2,32,24),p=s.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);x*=.78;y*=1.15;z*=.6;if(z>0){z*=.55;z-=.05*Math.exp(-((x-.012*Math.sin(y*20))**2)/.0011)*(1-Math.pow(Math.abs(y)/.23,4))}p.setXYZ(i,x,y,z)}s.computeVertexNormals();return s}),mc('bean',()=>phys({color:C('#3F1E0E'),roughness:.38,clearcoat:.8,clearcoatRoughness:.35,bumpMap:noiseTex(12,2,2),bumpScale:.01,sheen:C('#7a4a2a')}))));
 }else if(t==='choc'){
  g.add(new T.Mesh(gc('choc',()=>{const b=rbox(.46,.28,.38,.05,4),p=b.attributes.position,r=mulberry(2);for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+(p.getY(i)>0?Math.sin(p.getX(i)*18)*.012:0));b.computeVertexNormals();return b}),mc('choc',()=>phys({color:C('#341709'),roughness:.32,clearcoat:.5,bumpMap:noiseTex(14,2,2),bumpScale:.008,sheen:C('#6b3a1e')}))));
 }else if(t==='puff'){
  const sp=new T.Sprite(mc('puff',()=>new T.SpriteMaterial({map:radTex(),color:C('#7CC24F'),transparent:true,opacity:.9,depthWrite:false})));sp.scale.set(1.2,1.2,1);g.add(sp);
  const sp2=new T.Sprite(MC.puff);sp2.scale.set(.7,.7,1);sp2.position.set(.3,.2,.1);g.add(sp2);
 }else if(t==='cream'){
  g.add(new T.Mesh(gc('cd',()=>taperTube(new Helix(2.4,.32,.03,.42),90,.1,20,t=>1-.6*t,.12)),mc('cd'+(f?f.id:''),()=>phys({color:C(f?f.cream:'#fff'),roughness:.48,clearcoat:.15,bumpMap:noiseTex(31,8,2),bumpScale:.006}))));
  g.children[0].position.y=-.2;
 }else if(t==='blue'){
  g.add(new T.Mesh(gc('blue',()=>{const s=new T.SphereGeometry(.17,32,24),p=s.attributes.position;for(let i=0;i<p.count;i++){let y=p.getY(i);const rr=Math.hypot(p.getX(i),p.getZ(i));if(y>0&&rr<.07)y-=.04*(1-rr/.07);p.setY(i,y*.84)}s.computeVertexNormals();return s}),mc('blue',()=>phys({color:C('#2B2C73'),roughness:.62,sheen:C('#9aa2d8'),clearcoat:.1,bumpMap:noiseTex(17,2,2),bumpScale:.004}))));
  const cm=mc('bluec',()=>new T.MeshStandardMaterial({color:C('#1B1640'),roughness:.8}));
  for(let i=0;i<5;i++){const c=new T.Mesh(gc('bcone',()=>new T.ConeGeometry(.022,.05,4)),cm),a=i/5*Math.PI*2;c.position.set(Math.cos(a)*.045,.1,Math.sin(a)*.045);c.rotation.set(Math.sin(a)*.6,0,-Math.cos(a)*.6);g.add(c)}
 }else if(t==='lav'){
  const stem=new T.Mesh(gc('lavs',()=>new T.CylinderGeometry(.012,.016,.9,6)),mc('lavsm',()=>new T.MeshStandardMaterial({color:C('#6E8F55'),roughness:.7})));g.add(stem);
  const buds=new T.InstancedMesh(gc('lavb',()=>new T.SphereGeometry(.03,8,6).scale(1,1.5,1)),mc('lavb',()=>phys({color:C('#8F6AD6'),roughness:.55,sheen:C('#d6c2ff')})),34);
  const r=mulberry(4),m=new T.Matrix4(),q=new T.Quaternion(),pv=new T.Vector3(),sv=new T.Vector3(1,1,1);
  for(let i=0;i<34;i++){const y=lerp(.05,.45,i/34),a=i*2.4;pv.set(Math.cos(a)*.035,y,Math.sin(a)*.035);q.setFromEuler(new T.Euler(Math.sin(a)*.5,0,Math.cos(a)*.5));sv.setScalar(lerp(1,.6,i/34));m.compose(pv,q,sv);buds.setMatrixAt(i,m)}
  g.add(buds);
 }else if(t==='coco'){
  // curved coconut chunk: white flesh on a fibrous brown shell
  const bend=b=>{const p=b.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-p.getX(i)**2*.9);b.computeVertexNormals();return b};
  g.add(new T.Mesh(gc('coco',()=>bend(rbox(.56,.18,.34,.07,6))),mc('coco',()=>phys({color:C('#F7F3EA'),roughness:.6,bumpMap:noiseTex(19,3,3),bumpScale:.012,sheen:C('#ffffff')}))));
  const sh=new T.Mesh(gc('cocos',()=>bend(rbox(.6,.06,.37,.025,6))),mc('cocos',()=>new T.MeshStandardMaterial({color:C('#5A3319'),roughness:.95,bumpMap:fiberTex(4,1),bumpScale:.05})));sh.position.y=-.11;g.add(sh);
  const tn=new T.Mesh(gc('cocot',()=>bend(rbox(.585,.02,.36,.01,6))),mc('cocot',()=>new T.MeshStandardMaterial({color:C('#C9A57A'),roughness:.8})));tn.position.y=-.085;g.add(tn);
 }
 return g;
}
const BASE={straw:1,mango:1,pine:1,mint:1,tea:1,ice:1,drop:1.3,caramel:1.4,bean:1.1,choc:1,puff:1,cream:1.25,blue:1.3,lav:1,coco:1};

/* liquid, glass glint and frost textures */
const LQ={};
function liquidCanvas(f){
 if(LQ[f.id])return LQ[f.id];
 const c=cv(512,512),x=c.getContext('2d'),r=mulberry(11),L=f.liq;
 const g=x.createLinearGradient(0,512,0,0);g.addColorStop(0,L[0]);g.addColorStop(.45,L[1]);g.addColorStop(.86,L[1]);g.addColorStop(1,L[2]);x.fillStyle=g;x.fillRect(0,0,512,512);
 for(let i=0;i<80;i++){const px=r()*512,py=60+r()*452,rr=20+r()*80,cc=i%3?L[2]:L[0],gg=x.createRadialGradient(px,py,0,px,py,rr);const a=i%3?.08:.2;gg.addColorStop(0,hexA(cc,a));gg.addColorStop(1,hexA(cc,0));x.fillStyle=gg;for(const o of[-512,0,512])x.fillRect(px-rr+o,py-rr,rr*2,rr*2)}
 x.filter='blur(9px)';x.globalAlpha=.16;
 for(let k=0;k<7;k++){x.strokeStyle=k%2?L[2]:'#ffffff';x.lineWidth=8+r()*26;x.beginPath();const y0=110+r()*360,ph=r()*6,amp=8+r()*26;for(let u=-20;u<=532;u+=8){const y=y0+Math.sin(u/512*Math.PI*2*(1+(k%3))+ph)*amp;u>-20?x.lineTo(u,y):x.moveTo(u,y)}x.stroke()}
 x.globalAlpha=1;x.filter='blur(2px)';
 for(let i=0;i<9;i++){const px=r()*512,py=12+r()*120,s=40+r()*44;x.save();x.translate(px,py);x.rotate(r()*1.5);x.fillStyle='rgba(255,255,255,.16)';x.strokeStyle='rgba(255,255,255,.4)';x.lineWidth=2;rrect(x,-s/2,-s/2,s,s,10);x.fill();x.stroke();x.restore()}
 x.filter='blur(1.2px)';
 for(let i=0;i<12;i++){const cx=i*512/12+r()*22,w=9+r()*20,len=80+r()*320,path=new Path2D();path.moveTo(cx-w,0);for(let y=0;y<=len;y+=8)path.lineTo(cx-w*(1-y/len*.4)+Math.sin(y*.045+i)*5,y);path.arc(cx,len,w*.72,Math.PI,0,true);for(let y=len;y>=0;y-=8)path.lineTo(cx+w*(1-y/len*.4)+Math.sin(y*.045+i)*5,y);path.closePath();
  const gg=x.createLinearGradient(cx-w,0,cx+w,0);const dc=mixc(L[3],L[1],.3);gg.addColorStop(0,hexA(L[3],.55));gg.addColorStop(.45,dc);gg.addColorStop(1,hexA(L[3],.45));x.fillStyle=gg;x.fill(path);
  x.strokeStyle='rgba(255,255,255,.45)';x.lineWidth=2.5;x.beginPath();for(let y=6;y<len;y+=8){const xx=cx-w*.45*(1-y/len*.4)+Math.sin(y*.045+i)*5;y>6?x.lineTo(xx,y):x.moveTo(xx,y)}x.stroke();
  const hg=x.createRadialGradient(cx-w*.25,len-w*.1,0,cx-w*.25,len-w*.1,w*.4);hg.addColorStop(0,'rgba(255,255,255,.7)');hg.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=hg;x.fillRect(cx-w,len-w,w*2,w*2)}
 x.filter='none';x.fillStyle=L[3];x.fillRect(0,0,512,20);
 x.globalCompositeOperation='overlay';x.globalAlpha=.18;x.drawImage(noiseCanvas(41),0,0,512,512);x.globalCompositeOperation='source-over';x.globalAlpha=1;
 return LQ[f.id]=c;
}
function rrect(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
function hexA(h,a){const v=hx(h);return`rgba(${v[0]},${v[1]},${v[2]},${a})`}
function shade(h,k){const v=hx(h).map(c=>Math.round(clamp(k<0?c*(1+k):c+(255-c)*k,0,255)));return`rgb(${v.join(',')})`}
function glintTex(){return mc('glint',()=>{const c=cv(1024,256),x=c.getContext('2d');
 [[.935,.045,.9],[.975,.012,.7],[.06,.014,.85],[.085,.006,.5],[.235,.03,.35],[.765,.03,.35]].forEach(([u,w,a])=>{const cx=u*1024,ww=w*1024,g=x.createLinearGradient(cx-ww,0,cx+ww,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,`rgba(255,255,255,${a})`);g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(cx-ww,0,ww*2,256)});
 x.globalCompositeOperation='destination-in';const v=x.createLinearGradient(0,0,0,256);v.addColorStop(0,'rgba(0,0,0,.2)');v.addColorStop(.12,'rgba(0,0,0,1)');v.addColorStop(.7,'rgba(0,0,0,.85)');v.addColorStop(1,'rgba(0,0,0,.1)');x.fillStyle=v;x.fillRect(0,0,1024,256);
 return ctex(c,true)})}
function frostTex(){return mc('frost',()=>{const c=cv(1024,512),x=c.getContext('2d'),r=mulberry(77);
 const v=x.createLinearGradient(0,0,0,512);v.addColorStop(0,'rgba(255,255,255,0)');v.addColorStop(1,'rgba(255,255,255,.04)');x.fillStyle=v;x.fillRect(0,0,1024,512);
 for(let i=0;i<3200;i++){const px=r()*1024,py=r()*512,s=.5+Math.pow(r(),3)*2.2;x.fillStyle=`rgba(255,255,255,${.1+r()*.35})`;x.beginPath();x.arc(px,py,s,0,6.283);x.fill()}
 for(let i=0;i<260;i++){const px=r()*1024,py=40+r()*472,s=2+Math.pow(r(),2)*5,g=x.createRadialGradient(px-s*.3,py-s*.3,0,px,py,s);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.5,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,.08)');x.fillStyle=g;x.beginPath();x.arc(px,py,s,0,6.283);x.fill()}
 for(let i=0;i<22;i++){const px=r()*1024,py=60+r()*300,len=40+r()*150;x.strokeStyle='rgba(255,255,255,.28)';x.lineWidth=2+r()*2;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+r()*6-3,py+len/2,px+r()*4-2,py+len);x.stroke();x.fillStyle='rgba(255,255,255,.75)';x.beginPath();x.arc(px,py+len,3+r()*2,0,6.283);x.fill()}
 return ctex(c,true)})}

/* ---------- cup ---------- */
function makeCup(full){
 const pivot=new T.Group(),spin=new T.Group();pivot.add(spin);
 const R=y=>.74+((y+1.5)/2.8)*.32;
 const glass=(o)=>phys({color:0xffffff,roughness:.04,metalness:0,clearcoat:1,clearcoatRoughness:.03,transparent:true,opacity:o,envMapIntensity:2,side:T.DoubleSide,depthWrite:false});
 const prof=(f0,f1,dr,n=22)=>{const a=[];for(let i=0;i<=n;i++){const y=lerp(f0,f1,i/n);a.push(new T.Vector2(R(y)+dr,y))}return a};
 const wall=new T.Mesh(new T.LatheGeometry(prof(-1.5,1.3,0),80),glass(.08));wall.renderOrder=3;spin.add(wall);
 const bot=new T.Mesh(new T.CircleGeometry(R(-1.5),48),glass(.3));bot.rotation.x=Math.PI/2;bot.position.y=-1.5;spin.add(bot);
 const rimM=glass(.6);
 const rim=new T.Mesh(new T.TorusGeometry(R(1.3)+.01,.035,12,96),rimM);rim.rotation.x=Math.PI/2;rim.position.y=1.3;spin.add(rim);
 const base=new T.Mesh(new T.TorusGeometry(R(-1.42)+.005,.03,10,90),rimM);base.rotation.x=Math.PI/2;base.position.y=-1.42;spin.add(base);
 for(const y of[-1.1,-.95]){const ri=new T.Mesh(new T.TorusGeometry(R(y)+.004,.012,6,90),glass(.35));ri.rotation.x=Math.PI/2;ri.position.y=y;spin.add(ri)}
 // frost + condensation (sits on the cup, turns with it)
 const frost=new T.Mesh(new T.LatheGeometry(prof(-1.46,1.24,.006),80),new T.MeshStandardMaterial({map:frostTex(),transparent:true,depthWrite:false,roughness:.15,envMapIntensity:1.6}));frost.renderOrder=4;spin.add(frost);
 // studio glints (fixed toward camera, so they stay put while the cup turns)
 const glintM=new T.MeshBasicMaterial({map:glintTex(),transparent:true,depthWrite:false,opacity:.55});
 const glint=new T.Mesh(new T.LatheGeometry(prof(-1.46,1.28,.018),80),glintM);glint.renderOrder=6;pivot.add(glint);
 // liquid
 const lc=cv(512,512),lx=lc.getContext('2d');
 const ltex=ctex(lc,true);ltex.wrapT=T.ClampToEdgeWrapping;
 const clipL=new T.Plane(new T.Vector3(0,-1,0),1.02),clip=new T.Plane();
 const liqM=phys({map:ltex,roughness:.3,clearcoat:.5,clippingPlanes:[clip],side:T.DoubleSide,envMapIntensity:.8});
 const lp=[];for(let i=0;i<=22;i++){const y=-1.45+i/22*2.47;lp.push(new T.Vector2(R(y)*.955,y))}
 const liquid=new T.Mesh(new T.LatheGeometry(lp,80),liqM);spin.add(liquid);
 const topM=phys({roughness:.15,clearcoat:.8,bumpMap:noiseTex(51,3,3),bumpScale:.01});
 const top=new T.Mesh(new T.CircleGeometry(1,56),topM);top.rotation.x=-Math.PI/2;spin.add(top);
 // cream, piped with a star tip
 const cream=new T.Group();cream.position.y=1.02;spin.add(cream);
 const creamM=phys({roughness:.46,clearcoat:.12,bumpMap:noiseTex(31,10,2),bumpScale:.008});
 const hel=new Helix(3.1,.86,.04,.9);
 cream.add(new T.Mesh(taperTube(hel,full?300:200,.2,full?24:18,t=>1-.62*t,.13,8),creamM));
 const dome=new T.Mesh(new T.SphereGeometry(.94,48,16,0,Math.PI*2,0,Math.PI/2),creamM);dome.scale.y=.32;cream.add(dome);
 const tip=new T.Mesh(new T.ConeGeometry(.11,.28,16),creamM);tip.position.y=.98;cream.add(tip);
 const drzM=phys({roughness:.08,clearcoat:1,clearcoatRoughness:.05});
 const hel2=new Helix(2.6,.98,.2,.78);
 const drz=new T.Mesh(taperTube(hel2,220,.045,10,t=>(1-.4*t)*(.75+.35*Math.sin(t*40)**2)),drzM);drz.position.y=.12;cream.add(drz);
 const tops=new T.Group();tops.position.y=1.0;cream.add(tops);
 // lid
 const dp=[];for(let i=0;i<=20;i++){const a=i/20*Math.PI/2;dp.push(new T.Vector2(Math.max(.001,(R(1.3)+.03)*Math.cos(a)),1.32+1.02*Math.sin(a)))}
 const lidM=glass(.1);const lid=new T.Group();
 const ld=new T.Mesh(new T.LatheGeometry(dp,80),lidM);ld.renderOrder=4;lid.add(ld);
 const lr=new T.Mesh(new T.TorusGeometry(R(1.3)+.04,.05,10,96),glass(.55));lr.rotation.x=Math.PI/2;lr.position.y=1.32;lid.add(lr);
 const ldg=new T.Mesh(new T.LatheGeometry(dp.map(v=>new T.Vector2(v.x+.012,v.y)),80),glintM);ldg.renderOrder=6;
 spin.add(lid);pivot.add(ldg);
 // straw
 const sc=cv(64,512),sx=sc.getContext('2d');
 const stex=ctex(sc,true);
 const straw=new T.Mesh(new T.CylinderGeometry(.075,.075,3.6,24,1,true),phys({map:stex,roughness:.28,clearcoat:.8,side:T.DoubleSide}));
 const strawG=new T.Group();straw.position.set(.28,1.25,-.1);straw.rotation.z=-.16;strawG.add(straw);spin.add(strawG);
 // badge
 const bc=cv(512,512),bx=bc.getContext('2d');
 const btex=ctex(bc,true);btex.wrapS=btex.wrapT=T.ClampToEdgeWrapping;
 const by0=-.62,by1=.33;
 const badge=new T.Mesh(new T.CylinderGeometry(R(by1)+.012,R(by0)+.012,by1-by0,48,1,true,-.56,1.12),phys({map:btex,transparent:true,roughness:.35,clearcoat:.6,alphaTest:.05}));
 badge.position.y=(by0+by1)/2;spin.add(badge);
 // 3D droplets
 if(full){
  const n=innerWidth<820?50:100,dm=new T.InstancedMesh(new T.SphereGeometry(1,12,8),phys({color:0xffffff,roughness:0,clearcoat:1,transparent:true,opacity:.5,envMapIntensity:3.5,depthWrite:false}),n);
  const r=mulberry(3),m=new T.Matrix4(),q=new T.Quaternion(),pv=new T.Vector3(),s=new T.Vector3();let k=0;
  while(k<n){const y=lerp(-1.4,1.2,r()),a=r()*Math.PI*2;if(Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))<.6&&y>by0-.05&&y<by1+.05)continue;const rr=R(y)+.01;pv.set(Math.sin(a)*rr,y,Math.cos(a)*rr);q.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(Math.sin(a),0,Math.cos(a)));const z=.008+Math.pow(r(),2.2)*.04;s.set(z,z*1.35,z*.45);m.compose(pv,q,s);dm.setMatrixAt(k++,m)}
  dm.renderOrder=5;spin.add(dm);
 }
 // contact shadow
 const shc=cv(128,128),shx=shc.getContext('2d'),sg=shx.createRadialGradient(64,64,0,64,64,64);sg.addColorStop(0,'rgba(0,0,0,.7)');sg.addColorStop(.35,'rgba(0,0,0,.3)');sg.addColorStop(1,'rgba(0,0,0,0)');shx.fillStyle=sg;shx.fillRect(0,0,128,128);
 const shadow=new T.Mesh(new T.PlaneGeometry(3.4,1.3),new T.MeshBasicMaterial({map:new T.CanvasTexture(shc),transparent:true,depthWrite:false,opacity:.5,toneMapped:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.62;pivot.add(shadow);
 // pour stream
 const stream=new T.Mesh(new T.CylinderGeometry(.09,.07,1,20,1,true).translate(0,-.5,0),phys({roughness:.1,clearcoat:1}));stream.visible=false;spin.add(stream);

 function paintLiquid(fa,fb,t){lx.globalAlpha=1;lx.drawImage(liquidCanvas(fa),0,0);if(t>0&&fa!==fb){lx.globalAlpha=t;lx.drawImage(liquidCanvas(fb),0,0);lx.globalAlpha=1}ltex.needsUpdate=true}
 function paintStraw(f){const g=sx.createLinearGradient(0,0,64,0);g.addColorStop(0,shade(f.acc,-.2));g.addColorStop(.5,f.acc);g.addColorStop(1,shade(f.acc,-.25));sx.fillStyle=g;sx.fillRect(0,0,64,512);sx.fillStyle='rgba(255,255,255,.88)';for(let y=-64;y<512;y+=48){sx.beginPath();sx.moveTo(0,y);sx.lineTo(64,y+40);sx.lineTo(64,y+56);sx.lineTo(0,y+16);sx.fill()}stex.needsUpdate=true}
 function paintBadge(f){
  const x=bx;x.clearRect(0,0,512,512);x.save();x.translate(256,256);
  const g=x.createRadialGradient(-60,-80,20,0,0,240);g.addColorStop(0,shade(f.dark,.12));g.addColorStop(1,f.dark);x.fillStyle=g;x.beginPath();x.arc(0,0,228,0,Math.PI*2);x.fill();
  x.strokeStyle=f.soft;x.lineWidth=5;x.beginPath();x.arc(0,0,206,0,Math.PI*2);x.stroke();x.lineWidth=2;x.beginPath();x.arc(0,0,150,0,Math.PI*2);x.stroke();
  x.fillStyle=f.soft;x.font='400 34px Anton, Impact, sans-serif';x.textAlign='center';x.textBaseline='middle';
  const txt='SIP & SHINE  ✦  FRESHLY BLENDED  ✦  ';const n=txt.length;
  for(let i=0;i<n;i++){x.save();x.rotate(i/n*Math.PI*2);x.translate(0,-178);x.fillText(txt[i],0,0);x.restore()}
  x.beginPath();const s=46;x.moveTo(0,-s-28);x.quadraticCurveTo(6,-34,s,-28);x.quadraticCurveTo(6,-22,0,s-28);x.quadraticCurveTo(-6,-22,-s,-28);x.quadraticCurveTo(-6,-34,0,-s-28);x.fill();
  x.font='italic 700 64px Fraunces, Georgia, serif';x.fillText('Sip',0,44);
  x.font='400 28px Anton, Impact, sans-serif';x.fillText(f.short.toUpperCase(),0,100);
  x.restore();btex.needsUpdate=true;
 }
 let half=null;
 const api={pivot,spin,cream,lid,strawG,liquid,top,stream,shadow,lidM,glint,ldg,
  fill:1,creamS:1,lidV:1,
  setBlend(fa,fb,t){paintLiquid(fa,fb,t);creamM.color.copy(C(fa.cream).lerp(C(fb.cream),t)).multiplyScalar(.84);drzM.color.copy(C(fa.liq[3]).lerp(C(fb.liq[3]),t));topM.color.copy(C(fa.liq[1]).lerp(C(fa.liq[2]),.5).lerp(C(fb.liq[1]).lerp(C(fb.liq[2]),.5),t));stream.material.color.copy(C(fa.liq[1]).lerp(C(fb.liq[1]),t));const h=t<.5?fa:fb;if(half!==h){half=h;paintStraw(h);paintBadge(h)}},
  setTops(f){tops.clear();const add=(t,x,y,z,s,rx,ry,rz)=>{const o=make(t,f);o.position.set(x,y,z);o.scale.setScalar(s);o.rotation.set(rx,ry,rz);tops.add(o)};
   if(f.top==='straw'){add('straw',0,.12,0,.62,.3,0,.35);add('straw',.55,-.35,.35,.42,1,0,-.6)}
   else if(f.top==='mango'){add('mango',0,-.02,0,.55,.4,.5,.2);add('mango',.4,-.35,.3,.45,.8,.2,.5);add('mint',-.25,.02,.1,.55,-.6,.4,.6)}
   else if(f.top==='pine'){add('pine',0,0,0,.55,.3,.6,.1);add('coco',.38,-.36,.3,.5,.5,.3,.4);add('mint',-.28,.02,.1,.5,-.6,.4,.6)}
   else if(f.top==='blue'){add('blue',0,.05,0,.75,0,0,0);add('blue',.32,-.3,.3,.7,.4,0,.2);add('blue',-.3,-.32,.28,.7,-.2,0,-.3);add('lav',.1,-.1,-.2,.6,0,0,-.5)}
   else if(f.top==='tea'){add('tea',0,.1,0,.7,-.9,0,.4);add('tea',.2,-.1,.2,.5,-1.2,1.4,-.3);const d=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([...Array(320)].flatMap((_,i)=>{const r=mulberry(i+1),a=r()*6.28,q=Math.sqrt(r())*.8;return[Math.cos(a)*q,-.6+(.8-q)*.7,Math.sin(a)*q]}),3)),new T.PointsMaterial({color:C('#4C9A35'),size:.03}));tops.add(d)}
   else{add('bean',0,.02,0,.75,-.8,0,.3);add('bean',.3,-.32,.32,.6,-.4,1,-.5);add('bean',-.34,-.3,.26,.6,-.6,-.8,.6);add('choc',-.05,-.48,-.4,.5,.2,.3,.4)}},
  update(){
   const lvl=-1.45+this.fill*2.47;
   liquid.visible=top.visible=this.fill>.01;
   clipL.constant=lvl;
   top.position.y=lvl;top.scale.setScalar(R(lvl)*.955);
   cream.scale.setScalar(Math.max(.0001,this.creamS));cream.visible=this.creamS>.01;
   lidM.opacity=.1*this.lidV;lid.visible=ldg.visible=this.lidV>.01;lid.position.y=ldg.position.y=(1-this.lidV)*1.4;lid.scale.setScalar(lerp(.85,1,this.lidV));ldg.scale.copy(lid.scale);
   strawG.visible=this.lidV>.01;strawG.position.y=(1-this.lidV)*3;
  },
  clip(){spin.updateMatrixWorld(true);clip.copy(clipL).applyMatrix4(spin.matrixWorld)}
 };
 return api;
}

function initGL(){
 if(!T)return false;
 try{renderer=new T.WebGLRenderer({canvas:$('#gl'),antialias:true,alpha:true,powerPreference:'high-performance'})}catch(e){return false}
 if(!renderer.getContext())return false;
 renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<820?1.5:1.75));
 setTone(renderer);
 scene=new T.Scene();scene.environment=makeEnv(renderer);
 camera=new T.PerspectiveCamera(32,1,.1,100);camera.position.set(0,.5,10);
 lights=addLights(scene);
 cupA=makeCup(true);scene.add(cupA.pivot);
 cupA.setBlend(F[cur],F[cur],1);cupA.setTops(F[cur]);tintLights(lights,F[cur],F[cur],1);
 spawn(cur,0,true);
 resize();
 return true;
}
function resize(){
 if(!renderer)return;
 renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 VH=camera.position.z*Math.tan(camera.fov*Math.PI/360);VW=VH*camera.aspect;
}

/* ---------- floating ingredients ---------- */
const SLOTS=[[-.82,.6,-1],[-.52,.8,.6],[-.28,.42,-2.6],[.3,.72,-2],[.58,.82,.4],[.86,.48,-1.2],[-.9,-.08,1.1],[-.62,-.58,-.4],[-.32,-.86,1.7],[.36,-.8,1.3],[.66,-.42,-.4],[.92,-.04,.9],[-.18,.08,-3.6],[.2,-.3,-3.2]];
function spawn(fi,dir,instant){
 const f=F[fi],mob=innerWidth<820,n=mob?10:14,ring={};
 f.inside.forEach((x,k)=>ring[x[0]]=k);
 f.float.slice(0,n).forEach((t,k)=>{
  const o=make(t,f);scene.add(o);
  let ri=-1;if(ring[t]!=null){ri=ring[t];delete ring[t]}
  const r=mulberry(k*31+fi);
  const it={o,t,f:fi,slot:SLOTS[k],ri,vis:instant?1:0,burst:new T.Vector3(instant?0:dir*(VW*1.4+2),instant?0:(r()-.5)*4,0),pos:null,sc:0,ph:r()*6.28,spin:new T.Vector3((r()-.5)*.8,(r()-.5)*1.2,(r()-.5)*.6),alive:true};
  o.rotation.set(r()*6,r()*6,r()*6);
  items.push(it);
  if(!instant&&window.gsap){gsap.to(it,{vis:1,duration:.9*D,delay:(.05+k*.035)*D,ease:'back.out(1.6)'});gsap.to(it.burst,{x:0,y:0,duration:1.2*D,delay:k*.035*D,ease:'power3.out'})}
 });
}
function exitItems(dir){
 items.filter(i=>i.alive).forEach((it,k)=>{it.alive=false;
  gsap.to(it.burst,{x:-dir*(VW*1.3+2),y:(Math.random()-.5)*3,z:2,duration:.8*D,delay:k*.02*D,ease:'power3.in'});
  gsap.to(it,{vis:0,duration:.7*D,delay:(.1+k*.02)*D,ease:'power2.in',onComplete:()=>{scene.remove(it.o);items.splice(items.indexOf(it),1)}});
 });
}

/* ---------- mode + pose ---------- */
const secIds=['hero','meet','inside','pour','flavours','shop','finale'];
const secs=secIds.map(id=>[id,document.getElementById(id)]);
function getMode(){const c=innerHeight/2;for(const[id,el]of secs){const r=el.getBoundingClientRect();if(r.top<=c&&r.bottom>=c)return id}return 'finale'}
const cp={x:0,y:-.35,s:.85,ry:0,rz:0,fill:1,cream:1,lid:1};
const meetText=$('#meet .st-text'),finTop=$('.fin-top'),finShine=$('.fin-bot .shine');
function target(m){
 const mob=innerWidth<820;let x=0,y=mob?-.45:-.4,s=mob?.58:.82,ry=0,rz=0,fill=1,cream=1,lid=1;
 if(m==='meet'){const p=P.meet;if(mob){const sr=secs.find(e=>e[0]==='meet')[1].getBoundingClientRect(),tb=clamp((meetText.getBoundingClientRect().bottom-sr.top+10)/innerHeight,0,.8),cy=(tb+1)/2;s=clamp((1-tb)*.88*2*VH/4.7,.2,.5);y=(1-2*cy)*VH-.72*s}else{x=VW*.42*sm(0,.45,p);y=-.3;s=lerp(.82,.98,sm(0,1,p))}ry=p*Math.PI*1.5;rz=-.22*Math.sin(p*Math.PI)}
 else if(m==='inside'){s=mob?.38:(innerWidth<1060?.5:.62);y=mob?-.15:-.5;ry=Math.PI*1.5+P.inside*Math.PI}
 else if(m==='pour'){const p=P.pour;if(mob){y=.5;s=.48}else{x=VW*.38;y=-.5;s=.78}ry=Math.PI*2.5+p*Math.PI*.7;fill=p<.1?1-p/.1:sm(.32,.7,p);cream=p<.1?1-p/.1:sm(.72,.84,p);lid=p<.08?1-p/.08:sm(.86,.96,p)}
 else if(m==='flavours'||m==='shop'){s=.0001;ry=Math.PI*3.2}
 else if(m==='finale'){const r=secs[6][1].getBoundingClientRect(),pf=clamp((innerHeight-r.top)/(r.height+innerHeight)),px=2*VH/innerHeight;const tb=finTop.getBoundingClientRect().bottom,sb=finShine.getBoundingClientRect().top,gap=Math.max(140,sb-tb),cy=(tb+sb)/2,s0=clamp(gap*.88*2*VH/(4.7*innerHeight),.28,.6);y=.05+(1-2*cy/innerHeight)*VH-.72*s0;s=s0*sm(.6,.15,r.top/innerHeight);ry=Math.PI*3.2+pf*Math.PI*2}
 return{x,y,s,ry,rz,fill,cream,lid};
}
function itemTarget(it,m,i,now,cupPos,cupS,out){
 const b=BASE[it.t]||1;let x,y,z,s;
 const sl=it.slot;x=sl[0]*VW*.96;y=sl[1]*VH*.88;z=sl[2];s=b*(1+z*.06)*(innerWidth<820?.75:1);
 y+=Math.sin(now*.8+it.ph)*.12;x+=Math.cos(now*.6+it.ph)*.06;
 if(m==='inside'){
  if(it.ri>=0){const mob=innerWidth<820,a=it.ri/4*Math.PI*2+Math.PI/4,rx=mob?VW*.58:Math.min(2.9,VW*.55),ry=mob?Math.min(1.3,VH*.3):Math.min(1.9,VH*.5);x=Math.cos(a)*rx;y=(mob?.1:-.15)+Math.sin(a)*ry;z=.8;s=b*(mob?.8:Math.min(1.35,VW*.32))*sm(it.ri+.3,it.ri+.9,P.inside*4.6+.2)}else s=0;
 }else if(m==='pour'){
  if(it.ri>=0){const p=P.pour,w=sm(.12+it.ri*.045,.26+it.ri*.045,p);const ax=cupPos.x+(it.ri-1.5)*.75*cupS,ay=cupPos.y+3.1*cupS+(it.ri%2)*.35;x=lerp(ax,cupPos.x+(it.ri-1.5)*.15,w*w);y=lerp(ay,cupPos.y+.9*cupS,w*w);z=.6;s=b*.8*cupS*(1-w*.6)*(w>=.999?0:1)*(p<.02?0:sm(.02,.1,p))}else s=0;
 }else if(m==='flavours'||m==='shop')s=0;
 else if(m==='finale'){s*=.9}
 out.set(x,y,z);return s;
}

/* ---------- loop ---------- */
let last=performance.now(),mode='hero',labelEls=[];
const tv=T?new T.Vector3():null,pv2=T?new T.Vector3():null;
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.05,(now-last)/1000);last=now;const tsec=now/1000;
 mode=getMode();
 if(!glOK)return;
 const k=RM?1:1-Math.exp(-dt*5.5),k2=RM?1:1-Math.exp(-dt*7);
 const tg=target(mode);
 for(const key in tg)cp[key]=lerp(cp[key],tg[key],k);
 if(mode==='hero')S.idle+=dt*(RM?0:.32);
 ptr.x=lerp(ptr.x,ptr.tx,k);ptr.y=lerp(ptr.y,ptr.ty,k);
 const bob=RM?0:Math.sin(tsec*1.3)*.06;
 const sc=cp.s*(1-S.dip*.12)*lerp(.55,1,S.intro);
 cupA.pivot.position.set(cp.x,cp.y+bob-S.dip*.3,0);
 cupA.pivot.scale.setScalar(Math.max(.0001,sc));
 cupA.pivot.rotation.set(.1+ptr.y*.06,0,cp.rz-ptr.x*.04);
 cupA.spin.rotation.y=S.idle+S.switchRot+S.drag+cp.ry+(1-S.intro)*-2.4;
 cupA.fill=cp.fill;cupA.creamS=cp.cream;cupA.lidV=cp.lid;cupA.update();
 // stream
 const p=P.pour,sw=mode==='pour'?sm(.28,.33,p)*(1-sm(.68,.74,p)):0;
 cupA.stream.visible=sw>.01;if(sw>.01){const lvl=-1.45+cp.fill*2.47;cupA.stream.position.set(0,5.5,0);cupA.stream.scale.set(sw*(1+Math.sin(tsec*20)*.05),5.5-lvl,sw)}
 cupA.shadow.material.opacity=.45-bob*1.5;
 camera.position.x=lerp(camera.position.x,ptr.x*.35,k);camera.position.y=lerp(camera.position.y,.5+ptr.y*.2,k);camera.lookAt(0,.05,0);
 // items
 const cpos=cupA.pivot.position;
 for(let i=0;i<items.length;i++){const it=items[i];const s=itemTarget(it,mode,i,tsec,cpos,sc,tv);
  if(!it.pos){it.pos=tv.clone();it.sc=s}
  it.pos.lerp(tv,k2);it.sc=lerp(it.sc,s,k2);
  it.o.position.copy(it.pos).add(it.burst);
  const ss=Math.max(.0001,it.sc*it.vis*S.intro);it.o.scale.setScalar(ss);it.o.visible=ss>.002;
  if(!RM){it.o.rotation.x+=it.spin.x*dt;it.o.rotation.y+=it.spin.y*dt;it.o.rotation.z+=it.spin.z*dt}
 }
 labels(mode);
 cupA.clip();
 // skip render when fully covered by opaque sections
 const fr=secs[4][1].getBoundingClientRect(),sr=secs[5][1].getBoundingClientRect();
 if(fr.top<=0&&sr.bottom>=innerHeight)return;
 renderer.render(scene,camera);
}
function labels(m){
 const box=$('#labels'),on=m==='inside',mob=innerWidth<820;
 if(!labelEls.length||labelEls.f!==cur){box.innerHTML=F[cur].inside.map(x=>`<div class="lbl"><b>${x[1]}</b><small>${x[2]}</small></div>`).join('');labelEls=[...box.children];labelEls.f=cur}
 const sec=secs[2][1].getBoundingClientRect(),grid=$$('#insideList li');
 labelEls.forEach((el,i)=>{const it=items.find(x=>x.alive&&x.ri===i);const vis=on&&it?clamp(it.sc*it.vis/((BASE[it.t]||1)*.4)):0;
  if(grid[i])grid[i].classList.toggle('on',vis>.5);
  if(mob||!vis){el.style.opacity=0;return}
  pv2.copy(it.o.position).project(camera);const sx=(pv2.x*.5+.5)*innerWidth,sy=(-pv2.y*.5+.5)*innerHeight-sec.top;
  const w=el.offsetWidth,h=el.offsetHeight,right=pv2.x>0,gap=Math.min(40,innerWidth*.03);
  const lx=right?Math.min(sx+gap,innerWidth-w-12):Math.max(sx-gap-w,12),ly=clamp(sy-h/2,150,innerHeight-h-16);
  el.style.opacity=vis;el.style.transform=`translate(${lx}px,${ly}px)`});
}

/* ---------- flavour switching ---------- */
const blend={t:1,a:F[0],b:F[0]};
function go(i,dir){
 i=(i+F.length)%F.length;if(i===cur)return;
 if(busy){pending=[i,dir];return}
 busy=true;const fa=F[cur],fb=F[i];dir=dir||(i>cur?1:-1);
 cur=i;$('#live').textContent=fb.name+' selected';
 if(!window.gsap){bindText(fb,i);setVars(fb,true);busy=false;return}
 const tl=gsap.timeline({onComplete:()=>{busy=false;if(pending){const q=pending;pending=null;go(q[0],q[1])}}});
 // 3D
 if(glOK){
  S.switchRot+=S.drag;S.drag=0;
  exitItems(dir);
  tl.to(S,{switchRot:S.switchRot-dir*Math.PI*2,duration:1.5*D,ease:'power3.inOut'},0)
   .to(S,{dip:1,duration:.55*D,ease:'power2.in'},0).to(S,{dip:0,duration:.9*D,ease:'power3.out'},.55*D)
   .fromTo(blend,{t:0},{t:1,duration:.85*D,ease:'power1.inOut',onStart:()=>{blend.a=fa;blend.b=fb},onUpdate:()=>{cupA.setBlend(blend.a,blend.b,blend.t);tintLights(lights,blend.a,blend.b,blend.t)}},.2*D)
   .add(()=>{cupA.setTops(fb);spawn(i,dir,false)},.5*D);
 }
 // background wipe from the cup
 let ox='50%',oy='50%';
 if(glOK){const v=cupA.pivot.position.clone();v.y+=.4;v.project(camera);ox=((v.x*.5+.5)*100).toFixed(1)+'%';oy=((-v.y*.5+.5)*100).toFixed(1)+'%'}
 const w=$('#wipe');w.style.background=fb.bg;
 setVars(fb);
 tl.fromTo(w,{clipPath:`circle(0% at ${ox} ${oy})`},{clipPath:`circle(150% at ${ox} ${oy})`,duration:1.05*D,ease:'power3.inOut',onComplete:()=>{root.style.setProperty('--base',fb.bg);gsap.set(w,{clipPath:`circle(0% at ${ox} ${oy})`})}},.08*D);
 // big word
 tl.to('#bigword',{xPercent:dir*-25,opacity:0,duration:.45*D,ease:'power2.in'},0)
  .add(()=>{$('#bigword').textContent=fb.word},.45*D)
  .fromTo('#bigword',{xPercent:dir*25,opacity:0},{xPercent:0,opacity:1,duration:.9*D,ease:'power3.out'},.5*D);
 // text
 const outEls=['#hKick','#hTag','#hDesc','#hChips','#hPrice','#hInside','#hStats','#hIdx'];
 tl.to('#hName .c',{yPercent:-110,duration:.35*D,stagger:.012*D,ease:'power2.in'},0)
  .to(outEls,{y:-14,opacity:0,duration:.3*D,stagger:.03*D,ease:'power2.in'},0)
  .add(()=>bindText(fb,i),.5*D)
  .from('#hName .c',{yPercent:110,rotate:6,duration:.7*D,stagger:.022*D,ease:'power3.out'},.52*D)
  .fromTo(outEls,{y:18,opacity:0},{y:0,opacity:1,duration:.6*D,stagger:.05*D,ease:'power3.out'},.6*D);
}

/* ---------- interactions ---------- */
$('#sel').addEventListener('click',e=>{const b=e.target.closest('.sw');if(b)go(+b.dataset.i)});
$('#prev').onclick=()=>go(cur-1,-1);$('#next').onclick=()=>go(cur+1,1);
$('#fpick').addEventListener('click',e=>{const b=e.target.closest('button');if(b)go(+b.dataset.i)});
addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!$('#modal').hidden){closeModal();return}if(!$('#pmenu').hidden){closeMenu();$('#profBtn').focus();return}closeCart()}
 if(!$('#spop').hidden){if(e.key==='Escape')closeSizePop();return}
 if(!$('#modal').hidden)return;
 if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||$('#cart').classList.contains('open'))return;
 if(scrollY>innerHeight*.6)return;
 if(e.key==='ArrowRight'){e.preventDefault();go(cur+1,1)}if(e.key==='ArrowLeft'){e.preventDefault();go(cur-1,-1)}
});
const hero=$('#hero');let drag=null;
hero.addEventListener('pointerdown',e=>{if(e.target.closest('button,a')||e.button>0)return;drag={x:e.clientX,y:e.clientY,dx:0,lock:null,id:e.pointerId}});
addEventListener('pointermove',e=>{
 ptr.tx=e.clientX/innerWidth*2-1;ptr.ty=-(e.clientY/innerHeight*2-1);
 if(!drag||e.pointerId!==drag.id)return;
 drag.dx=e.clientX-drag.x;const dy=e.clientY-drag.y;
 if(!drag.lock&&(Math.abs(drag.dx)>8||Math.abs(dy)>8)){drag.lock=Math.abs(drag.dx)>Math.abs(dy)?'x':'y';if(drag.lock==='x')try{hero.setPointerCapture(e.pointerId)}catch(_){}}
 if(drag.lock==='x'&&!busy)S.drag=drag.dx/innerWidth*Math.PI*1.6;
});
const endDrag=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;
 if(d.lock==='x'&&Math.abs(d.dx)>50&&!busy){d.dx<0?go(cur+1,1):go(cur-1,-1)}
 else if(window.gsap)gsap.to(S,{drag:0,duration:.8*D,ease:'elastic.out(1,.5)'});else S.drag=0};
addEventListener('pointerup',endDrag);addEventListener('pointercancel',endDrag);
let wheelLock=0;
hero.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)&&Math.abs(e.deltaX)>25&&performance.now()>wheelLock){wheelLock=performance.now()+1200;e.deltaX>0?go(cur+1,1):go(cur-1,-1)}},{passive:true});

/* cards */
$('#cards').addEventListener('click',e=>{const ad=e.target.closest('[data-add]');if(ad){openSizePop(+ad.dataset.add,ad);return}const c=e.target.closest('.card');if(!c)return;const i=+c.dataset.i;scrollToEl('#hero',()=>go(i))});

if(FINE)$$('.card').forEach(c=>{
 const reset=()=>c.style.removeProperty('--card-tilt');
 c.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')c.classList.add('has-hovered')});
 c.addEventListener('pointermove',e=>{
  if(RM||e.pointerType!=='mouse'||!c.matches(':hover'))return;
  const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
  c.style.setProperty('--card-tilt',`perspective(1000px) rotateY(${x*7}deg) rotateX(${-y*7}deg) translateY(-8px)`);
 });
 c.addEventListener('pointerleave',reset);
 c.addEventListener('pointercancel',reset);
 addEventListener('blur',reset);
});

/* shop + cart */
const unit=()=>F[cur].price+SIZES[st.size].add;
function updTotal(){$('#sTot').textContent=money(unit()*st.qty);$('#qv').textContent=st.qty}
$('#sizes').addEventListener('change',e=>{st.size=+e.target.value;updTotal();setShopSize()});
const sp={f:0,s:0,q:1,from:null};
function spRender(anim){const f=F[sp.f],z=SIZES[sp.s];
 $('#spSizes').innerHTML=SIZES.map((x,i)=>`<button role="radio" aria-checked="${i===sp.s}" data-s="${i}">${x.n}<small>${x.ml} ml${x.add?' · +'+money(x.add):''}</small></button>`).join('');
 $('#spMl').textContent=z.ml+' ml';$('#spQ').textContent=sp.q;$('#spAdd').textContent=`Add to cart · ${money((f.price+z.add)*sp.q)}`;
 if(anim&&window.gsap&&!RM){gsap.to('#spImg',{scale:z.k,duration:.9,ease:'elastic.out(1,.55)'});gsap.fromTo('#spMl',{scale:.6,rotationX:-80,transformPerspective:500},{scale:1,rotationX:0,duration:.55,ease:'back.out(2)'})}else $('#spImg').style.transform=`scale(${z.k})`}
function spOffset(){const b=sp.from?.getBoundingClientRect(),c=$('#spCard').getBoundingClientRect();if(!b)return{x:0,y:0};return{x:b.left+b.width/2-(c.left+c.width/2),y:b.top+b.height/2-(c.top+c.height/2)}}
function openSizePop(i,from){const f=F[i];Object.assign(sp,{f:i,s:0,q:1,from});
 const card=$('#spCard');card.style.cssText=`--c:${f.bg};--k:${f.ink};--a:${f.acc};--ai:${lum(f.acc)>.55?f.dark:'#fff'}`;
 $('#spW').textContent=f.word;$('#spK').textContent=f.kick;$('#spT').textContent=f.name;$('#spImg').src=snapsCup[i]||'';$('#spImg').alt=f.name;
 spRender(false);$('#spop').hidden=false;lenis?.stop();root.style.overflow='hidden';
 if(window.gsap&&!RM){const o=spOffset();gsap.fromTo('#spop',{backgroundColor:'rgba(20,10,8,0)'},{backgroundColor:'rgba(20,10,8,.42)',duration:.4});
  card.classList.add('anim');gsap.fromTo(card,{x:o.x,y:o.y,scale:.06,rotationX:-55,rotationY:12,opacity:0,transformPerspective:1000,borderRadius:99},{x:0,y:0,scale:1,rotationX:0,rotationY:0,opacity:1,borderRadius:32,duration:.75,ease:'back.out(1.35)',onComplete:()=>setTimeout(()=>card.classList.remove('anim'),500)});
  gsap.from(['#spImg','.sp-b > *'],{y:30,opacity:0,stagger:.05,duration:.5,delay:.25,ease:'power3.out'})}
 setTimeout(()=>$('#spSizes [aria-checked=true]').focus(),80)}
function closeSizePop(added){const done=()=>{$('#spop').hidden=true;if(!$('#cart').classList.contains('open')&&$('#modal').hidden){lenis?.start();root.style.overflow=''}if(!added)sp.from?.focus?.()};
 if(window.gsap&&!RM){const o=spOffset();$('#spCard').classList.add('anim');gsap.to('#spCard',{x:o.x,y:o.y,scale:.06,rotationX:40,opacity:0,duration:.45,ease:'power3.in',onComplete:()=>{gsap.set('#spCard',{clearProps:'transform,opacity'});done()}})}else done()}
$('#spX').onclick=()=>closeSizePop();$('#spop').addEventListener('click',e=>{if(e.target.id==='spop')closeSizePop()});
$('#spSizes').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(!b)return;sp.s=+b.dataset.s;spRender(true);$('#spSizes [aria-checked=true]').focus()});
$('#spSizes').addEventListener('keydown',e=>{if(!/Arrow(Left|Right)/.test(e.key))return;e.preventDefault();sp.s=(sp.s+(e.key==='ArrowRight'?1:2))%3;spRender(true);$('#spSizes [aria-checked=true]').focus()});
$('#spQm').onclick=()=>{sp.q=Math.max(1,sp.q-1);spRender(false)};
$('#spQp').onclick=()=>{sp.q=Math.min(20,sp.q+1);spRender(false)};
$('#spAdd').onclick=e=>{const b=e.currentTarget;addCart(sp.f,sp.s,sp.q,b);closeSizePop(true)};
function setShopSize(instant){const z=SIZES[st.size];$('#sMl').textContent=z.ml+' ml';
 if(window.gsap&&!RM&&!instant){gsap.to('#sImg',{scale:z.k,duration:.9,ease:'elastic.out(1,.55)'});gsap.fromTo('#sMl',{scale:.7,rotationX:-80,transformPerspective:500},{scale:1,rotationX:0,duration:.6,ease:'back.out(2)'})}
 else $('#sImg').style.transform=`scale(${z.k})`}
$('#qm').onclick=()=>{st.qty=Math.max(1,st.qty-1);updTotal()};$('#qp').onclick=()=>{st.qty=Math.min(20,st.qty+1);updTotal()};
function addCart(f,s,q,from){const ex=st.cart.find(x=>x.f===f&&x.s===s);ex?ex.q=Math.min(99,ex.q+q):st.cart.push({f,s,q:Math.min(99,q)});st.last=f;renderCart(true);fly(f,from)}
$('#hAdd').onclick=e=>openSizePop(cur,e.currentTarget);
$('#sAdd').onclick=e=>addCart(cur,st.size,st.qty,e.currentTarget);
function fly(f,from){
 const toBar=barOn&&!$('#cbar').classList.contains('inhero');
 const tgt=()=>toBar?($('#cbAv i:first-child')||$('#cbAv')):$('#openCart');
 const land=()=>{if(!window.gsap||RM){const t=tgt();if(t)t.style.opacity='';return}
  if(toBar){gsap.fromTo(tgt(),{opacity:1,scale:.55},{scale:1,duration:.75,ease:'elastic.out(1,.45)'});gsap.fromTo('#cbarBtn',{rotationX:20,scale:.97},{rotationX:0,scale:1,duration:.9,ease:'elastic.out(1,.45)'})}
  else gsap.fromTo('#openCart',{scale:1.25,rotation:-10},{scale:1,rotation:0,duration:.7,ease:'elastic.out(1,.4)'})};
 if(!window.gsap||RM||!from||!snapsCup[f]){land();return}
 let sx,sy,sw,r;
 const cimg=from.closest('.card')?.querySelector('.card-m img');
 if(cimg&&!cimg.hidden){r=cimg.getBoundingClientRect();sx=r.left+r.width/2;sy=r.top+r.height/2;sw=r.width}
 else if(from.id==='sAdd'&&$('#sImg').src){r=$('#sImg').getBoundingClientRect();sx=r.left+r.width/2;sy=r.top+r.height/2;sw=Math.min(r.width,r.height*.8)*1.05}
 else if(from.id==='spAdd'){r=$('#spImg').getBoundingClientRect();sx=r.left+r.width/2;sy=r.top+r.height/2;sw=r.width}
 else if(from.id==='hAdd'&&glOK){const v=cupA.pivot.position.clone();v.y+=.45;v.project(camera);sx=(v.x*.5+.5)*innerWidth;sy=(-v.y*.5+.5)*innerHeight;sw=Math.min(innerHeight*.95,innerWidth*.8,700)*cp.s}
 else{r=from.getBoundingClientRect();sx=r.left+r.width/2;sy=r.top+r.height/2;sw=140}
 if(!(sy>-200&&sy<innerHeight+200)){r=from.getBoundingClientRect();sx=r.left+r.width/2;sy=r.top+r.height/2;sw=140}
 const el=new Image();el.src=snapsCup[f];el.alt='';el.className='flyimg';document.body.appendChild(el);
 if(toBar)gsap.set(tgt(),{opacity:0});
 const endW=toBar?48*1.75:46*1.5,o={p:0},put=()=>{const t=tgt().getBoundingClientRect(),ex=t.left+t.width/2,ey=t.top+t.height/2,p=o.p,
   cx=lerp(sx,ex,.35),cy=Math.min(sy,ey)-Math.min(240,innerHeight*.28),x=(1-p)**2*sx+2*(1-p)*p*cx+p*p*ex,y=(1-p)**2*sy+2*(1-p)*p*cy+p*p*ey,w=lerp(sw,endW,1-(1-p)**2);
   el.style.width=w+'px';el.style.transform=`translate(${x-w/2}px,${y-w*.52}px) rotate(${Math.sin(p*Math.PI)*-16}deg)`;el.style.opacity=p>.9?String(1-(p-.9)*6):'1'};
 put();
 gsap.to(o,{p:1,duration:toBar?1:.85,delay:toBar&&$('#cbAv i').length===1?.25:0,ease:'power2.inOut',onUpdate:put,onComplete:()=>{el.remove();land()}});
}
let barOn=false,barHidden=false;
function hideBar(){const bar=$('#cbar'),inn=$('#cbarBtn');if(!barOn)return;barOn=false;document.body.classList.remove('has-bar');const done=()=>{bar.hidden=true;bar.classList.add('off')};if(window.gsap&&!RM)gsap.to([inn,'#cbX'],{rotationX:-90,y:50,opacity:0,duration:.45,ease:'power2.in',onComplete:()=>{done();gsap.set('#cbX',{clearProps:'all'})}});else done()}
$('#cbX').onclick=()=>{barHidden=true;hideBar()};
function renderBar(added){
 const bar=$('#cbar'),inn=$('#cbarBtn'),n=st.cart.reduce((a,x)=>a+x.q,0);
 if(added)barHidden=false;
 const fl=[];[...st.cart].reverse().forEach(x=>{if(!fl.includes(x.f))fl.push(x.f)});
 if(st.last!=null&&fl.includes(st.last)){fl.splice(fl.indexOf(st.last),1);fl.unshift(st.last)}
 if(!n||barHidden){hideBar();return}
 const shown=fl.slice(0,innerWidth<520?2:3),extra=fl.length-shown.length;
 $('#cbAv').innerHTML=shown.map(i=>`<i style="--c:${F[i].bg}">${snapsCup[i]?`<img src="${snapsCup[i]}" alt="">`:''}</i>`).join('')+(extra>0?`<i class="more">+${extra}</i>`:'');
 const nm=innerWidth<520?F[fl[0]].short:F[fl[0]].name;$('#cbName').textContent=fl.length>1?`${nm} + ${fl.length-1} more`:F[fl[0]].name;
 const sub=cartSubtotal(st.cart);
 $('#cbMeta').textContent=`${n} item${n>1?'s':''} · ${money(sub)}`;
 inn.setAttribute('aria-label',`View cart, ${n} item${n>1?'s':''}, ${money(sub)}`);
 if(!barOn){barOn=true;bar.hidden=false;document.body.classList.add('has-bar');if(!$('#cart').classList.contains('open'))bar.classList.remove('off');
  if(window.gsap&&!RM){gsap.fromTo(inn,{rotationX:-100,y:70,z:-120,opacity:0},{rotationX:0,y:0,z:0,opacity:1,duration:1,ease:'back.out(1.5)'});gsap.fromTo('#cbX',{scale:0,opacity:0},{scale:1,opacity:1,duration:.5,delay:.6,ease:'back.out(2.5)'});gsap.from(added?'#cbAv i:not(:first-child)':'#cbAv i',{scale:.4,opacity:0,stagger:.07,duration:.6,delay:.35,ease:'back.out(2)'})}}
}
$('#cbarBtn').onclick=()=>openCart();
function renderCart(added){
 const n=st.cart.reduce((a,x)=>a+x.q,0);$('#cartN').textContent=n;$('#cartN').dataset.n=n;$('#openCart').setAttribute('aria-label',`Open cart, ${n} item${n===1?'':'s'}`);
 const sub=cartSubtotal(st.cart),del=deliveryFee(sub);
 $('#cSub').textContent=money(sub);$('#cDel').textContent=sub===0?'—':del?money(del):'Free';$('#cTot').textContent=money(sub+del);
 $('#cItems').innerHTML=st.cart.length?st.cart.map((x,k)=>{const f=F[x.f];return`<li><span class="ci-img" style="--c:${f.bg}">${snapsCup[x.f]?`<img src="${snapsCup[x.f]}" alt="">`:''}</span><span><span class="ci-n">${f.name}</span><br><span class="ci-s">${SIZES[x.s].n} · ${SIZES[x.s].ml} ml</span><span class="ci-q"><button data-k="${k}" data-d="-1" aria-label="One fewer">−</button><span>${x.q}</span><button data-k="${k}" data-d="1" aria-label="One more">+</button></span></span><span class="ci-r"><b>${money((f.price+SIZES[x.s].add)*x.q)}</b><button data-rm="${k}">Remove</button></span></li>`}).join(''):'<li class="c-empty" style="display:block">Your cart is empty. Find a flavour you like.</li>';
 $('#cNote').textContent='';
 renderBar(added);
}
$('#cItems').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.rm!=null)st.cart.splice(+b.dataset.rm,1);else{const x=st.cart[+b.dataset.k];x.q=Math.min(99,x.q+ +b.dataset.d);if(x.q<1)st.cart.splice(+b.dataset.k,1)}renderCart()});
let lastFocus=null;
function openCart(){lastFocus=document.activeElement;lenis?.stop();root.style.overflow='hidden';$('#cbar').classList.add('off');$('#cart').classList.add('open');$('#scrim').classList.add('open');$('#cart').setAttribute('aria-hidden','false');$('#closeCart').focus()}
function closeCart(){if(!$('#cart').classList.contains('open'))return;lenis?.start();root.style.overflow='';if(barOn)$('#cbar').classList.remove('off');$('#cart').classList.remove('open');$('#scrim').classList.remove('open');$('#cart').setAttribute('aria-hidden','true');lastFocus?.focus?.()}
$('#openCart').onclick=openCart;$('#closeCart').onclick=closeCart;$('#scrim').onclick=closeCart;
$('#checkout').onclick=()=>{
 if(!st.cart.length){$('#cNote').textContent='Add a drink first.';return}
 if(!acct.user){closeCart();openModal('auth','login','Log in to place your order.');acct.after='checkout';return}
 closeCart();openModal('checkout');
};

/* ---------- private Cloud accounts and demo orders ---------- */
const acct={user:null,orders:[],after:null};
let savedAddress=null;
let accountRevision=0;
async function refreshAccount(){
 const revision=++accountRevision;
 try {const data=await loadAccount();if(revision!==accountRevision)return;
 acct.user=data?.user||null;acct.orders=data?.orders||[];savedAddress=data?.address||null;renderProfile();
 }catch(e){toast('Your account could not load. Please try again.');throw e}
}
supabase.auth.onAuthStateChange((event)=>{
 if(!['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))return;
 if(event==='SIGNED_OUT'){accountRevision++;acct.user=null;acct.orders=[];savedAddress=null;co={step:0,addr:null,pay:null};closeMenu();if(!$('#modal').hidden)closeModal();renderProfile();return}
 setTimeout(()=>refreshAccount().catch(()=>{}),0);
});
refreshAccount().catch(()=>{});
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials=n=>n.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?';
function renderProfile(){
 const b=$('#profBtn'),u=acct.user;b.classList.toggle('in',!!u);
 b.setAttribute('aria-label',u?`Account menu for ${u.name}`:'Log in or sign up');b.setAttribute('aria-haspopup',u?'menu':'dialog');
 $('#profIni').textContent=u?initials(u.name):'';
 if(u){$('#pmIni').textContent=initials(u.name);$('#pmName').textContent=u.name;$('#pmMail').textContent=u.email;$('#pmCount').textContent=acct.orders.length||''}
}
function openMenu(){const m=$('#pmenu');m.hidden=false;$('#profBtn').setAttribute('aria-expanded','true');if(window.gsap&&!RM)gsap.fromTo(m,{opacity:0,y:-10,rotationX:-25,scale:.95,transformPerspective:700},{opacity:1,y:0,rotationX:0,scale:1,duration:.45,ease:'back.out(1.8)'});m.querySelector('button').focus()}
function closeMenu(){$('#pmenu').hidden=true;$('#profBtn').setAttribute('aria-expanded','false')}
$('#profBtn').onclick=e=>{e.stopPropagation();if(!acct.user){openModal('auth','login');return}$('#pmenu').hidden?openMenu():closeMenu()};
document.addEventListener('click',e=>{if(!$('#pmenu').hidden&&!e.target.closest('.pwrap'))closeMenu()});
$('#pmenu').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b){closeMenu();openModal(b.dataset.view)}});
$('#pmenu').addEventListener('keydown',e=>{if(!/ArrowDown|ArrowUp/.test(e.key))return;e.preventDefault();const it=$$('#pmenu button'),i=it.indexOf(document.activeElement);it[(i+(e.key==='ArrowDown'?1:-1)+it.length)%it.length].focus()});
$('#logout').onclick=async()=>{try{await signOut();accountRevision++;acct.user=null;acct.orders=[];savedAddress=null;closeMenu();renderProfile();toast("You're logged out.")}catch(e){toast('Could not log out. Please try again.')}};
let modalFocus=null;
function openModal(view,tab,note){
 modalFocus=document.activeElement;const m=$('#modal');m.hidden=false;lenis?.stop();root.style.overflow='hidden';
 renderView(view,tab,note);
 if(window.gsap&&!RM){$('#mCard').classList.add('anim');gsap.fromTo('#mCard',{opacity:0,y:40,rotationX:-12,scale:.96,transformPerspective:900},{opacity:1,y:0,rotationX:0,scale:1,duration:.6,ease:'power3.out',onComplete:()=>$('#mCard').classList.remove('anim')})}
}
function closeModal(){$('#modal').hidden=true;if(!$('#cart').classList.contains('open')){lenis?.start();root.style.overflow=''}acct.after=null;modalFocus?.focus?.()}
$('#mClose').onclick=closeModal;$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
function renderView(view,tab='login',note=''){
 const body=$('#mBody'),card=$('#mCard');card.classList.toggle('wide',view==='orders'||view==='checkout');card.classList.remove('okv');
 if(view==='auth'){
  const su=tab==='signup';
  body.innerHTML=`<h2 id="mTitle">${su?'Join the club':'Welcome back'}</h2><p class="sub">${note?esc(note):su?'Create an account to save your orders.':'Log in to see your orders and check out faster.'}</p>
  <div class="tabs" role="tablist"><button role="tab" aria-selected="${!su}" data-tab="login">Log in</button><button role="tab" aria-selected="${su}" data-tab="signup">Sign up</button></div>
  <form id="authForm" novalidate>${su?'<label class="fld"><span>Full name</span><input id="aName" autocomplete="name" required></label>':''}
  <label class="fld"><span>Email</span><input id="aMail" type="email" autocomplete="email" required></label>
  <label class="fld"><span>Password</span><input id="aPass" type="password" autocomplete="${su?'new-password':'current-password'}" minlength="6" required></label>
  <p class="err" id="aErr" role="alert"></p><button class="btn" type="submit">${su?'Create account':'Log in'}</button>
  <p class="fine">Your account is saved securely with Lovable Cloud. Verify your email after signing up. Existing members should use Sign up to verify their email and choose a new password.</p></form>`;
  body.querySelectorAll('[data-tab]').forEach(t=>t.onclick=()=>renderView('auth',t.dataset.tab,note));
  $('#authForm').onsubmit=async e=>{e.preventDefault();
   const mail=$('#aMail').value.trim(),pass=$('#aPass').value,name=su?$('#aName').value.trim():'';
   const err=m=>{$('#aErr').textContent=m;if(window.gsap&&!RM)gsap.fromTo('#mCard',{x:-8},{x:0,duration:.5,ease:'elastic.out(1,.3)'})};
   if(su&&name.length<2)return err('Please enter your name.');
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))return err('Please enter a valid email address.');
   if(pass.length<6)return err('Password needs at least 6 characters.');
   const btn=$('#authForm button[type="submit"]');btn.disabled=true;
   try {
    const ready=await authenticate(mail,pass,su?name:undefined);
    if(!ready){err('Check your email to verify your account, then log in.');return}
    await refreshAccount();
    if(!acct.user){err('Please verify your email before continuing.');return}
    const after=acct.after;closeModal();toast(`Welcome, ${acct.user.name.split(' ')[0]}!`);
    if(after==='checkout')openModal('checkout');
   }catch(e){err(e.message||'Unable to sign in. Please try again.')}
   finally{if(btn.isConnected)btn.disabled=false}

  };
  setTimeout(()=>body.querySelector('input')?.focus(),60);
 }else if(view==='account'){
  const u=acct.user,spent=acct.orders.reduce((a,o)=>a+o.total,0),fav={};acct.orders.forEach(o=>o.items.forEach(x=>fav[x.f]=(fav[x.f]||0)+x.q));
  const top=Object.entries(fav).sort((a,b)=>b[1]-a[1])[0];
  body.innerHTML=`<h2 id="mTitle">My Account</h2><p class="sub">Update your details.</p>
  <div class="acc-stats"><div><b>${acct.orders.length}</b><span>Orders</span></div><div><b>${money(spent)}</b><span>Spent</span></div><div><b>${top?esc(F[top[0]].short):'—'}</b><span>Favourite</span></div></div>
  <form id="accForm" novalidate><label class="fld"><span>Full name</span><input id="uName" autocomplete="name" value="${esc(u.name)}"></label>
  <label class="fld"><span>Email</span><input id="uMail" type="email" autocomplete="email" value="${esc(u.email)}"></label>
  <p class="err" id="uErr" role="alert"></p><button class="btn" type="submit">Save changes</button></form>`;
  $('#accForm').onsubmit=async e=>{e.preventDefault();const n=$('#uName').value.trim(),m=$('#uMail').value.trim();
   if(n.length<2)return $('#uErr').textContent='Please enter your name.';
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m))return $('#uErr').textContent='Please enter a valid email address.';
   try{await saveAccount(acct.user.id,n,m,acct.user.email);const changed=m!==acct.user.email;await refreshAccount();closeModal();toast(changed?'Check your email to confirm your new email address.':'Your details are saved.')}catch(e){$('#uErr').textContent=e.message||'Could not save changes.'}};
 }else if(view==='checkout'){
  const sub=cartSubtotal(st.cart),del=deliveryFee(sub),tot=sub+del,n=st.cart.reduce((a,x)=>a+x.q,0);
  const step=co.step,steps=['Address','Payment','Done'];
  const bar=`<ol class="co-steps">${steps.map((t,i)=>`<li class="${i<step?'done':i===step?'on':''}"><i>${i<step?'✓':i+1}</i>${t}</li>`).join('')}</ol>`;
  const sum=`<div class="co-sum"><span class="co-av">${[...new Set(st.cart.map(x=>x.f))].slice(0,4).map(f=>`<i style="--c:${F[f].bg}">${snapsCup[f]?`<img src="${snapsCup[f]}" alt="">`:''}</i>`).join('')}</span><span>${n} item${n===1?'':'s'}${del?' + delivery':' · free delivery'}</span><b>${money(tot)}</b></div>`;
  if(!st.cart.length&&step<2){body.innerHTML=`<h2 id="mTitle">Checkout</h2><div class="empty"><p>Your cart is empty.</p><button class="btn" id="goMenu">Browse the menu</button></div>`;$('#goMenu').onclick=()=>{closeModal();scrollToEl('#flavours')};return}
  if(step===0){
   const a=co.addr||savedAddress||{name:acct.user?.name||'',phone:'',line:'',city:'',pin:''};
   body.innerHTML=`<h2 id="mTitle">Checkout</h2>${bar}${sum}<form id="coForm" novalidate>
   <div class="co-g"><label class="fld"><span>Full name</span><input id="cName" autocomplete="name" value="${esc(a.name)}"></label>
   <label class="fld"><span>Phone number</span><input id="cPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="98765 43210" value="${esc(a.phone)}"></label></div>
   <label class="fld"><span>Address</span><input id="cLine" autocomplete="street-address" placeholder="House no., street, area" value="${esc(a.line)}"></label>
   <div class="co-g"><label class="fld"><span>City</span><input id="cCity" autocomplete="address-level2" value="${esc(a.city)}"></label>
   <label class="fld"><span>PIN code</span><input id="cPin" inputmode="numeric" autocomplete="postal-code" value="${esc(a.pin)}"></label></div>
   <p class="err" id="cErr" role="alert"></p><button class="btn" type="submit">Continue to payment →</button></form>`;
   $('#coForm').onsubmit=async e=>{e.preventDefault();const v=id=>$(id).value.trim(),A={name:v('#cName'),phone:v('#cPhone'),line:v('#cLine'),city:v('#cCity'),pin:v('#cPin')};
    const err=(m,id)=>{$('#cErr').textContent=m;$(id).focus();if(window.gsap&&!RM)gsap.fromTo('#mCard',{x:-8},{x:0,duration:.5,ease:'elastic.out(1,.3)'})};
    if(A.name.length<2)return err('Please enter your name.','#cName');
    const digits=A.phone.replace(/\D/g,'');if(digits.length<10||digits.length>13)return err('Please enter a valid phone number (10 digits).','#cPhone');
    if(A.line.length<6)return err('Please enter your full address.','#cLine');
    if(A.city.length<2)return err('Please enter your city.','#cCity');
    if(!/^\d{6}$/.test(A.pin.replace(/\s/g,'')))return err('Please enter a 6-digit PIN code.','#cPin');
    try{await saveAddress(acct.user.id,A);savedAddress=A;co.addr=A;co.step=1;stepAnim(()=>renderView('checkout'))}catch(e){$('#cErr').textContent='Could not save your address. Please try again.'}};
   setTimeout(()=>body.querySelector('input:not([value]),input[value=""]')?.focus(),60);
  }else if(step===1){
   const P=[['upi','UPI','Pay with any UPI app','M7 4h10l-4 8h5l-9 8 2-6H6z'],['card','Credit / debit card','Visa, Mastercard, RuPay','M3 6h18v12H3zM3 10h18'],['wallet','Wallet','Paytm, PhonePe, Amazon Pay','M4 7h15v11H4zM16 12h3'],['cod','Cash on delivery','Pay when it arrives','M4 8h16v9H4zM12 12.5m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0']];
   body.innerHTML=`<h2 id="mTitle">Payment</h2>${bar}${sum}<p class="co-to">Delivering to <b>${esc(co.addr.name)}</b>, ${esc(co.addr.line)}, ${esc(co.addr.city)} · <button class="lnk" id="cEdit">Change</button></p>
   <div class="pays" role="radiogroup" aria-label="Payment method">${P.map(p=>`<button role="radio" aria-checked="${co.pay===p[0]}" data-p="${p[0]}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="${p[3]}"/></svg><span><b>${p[1]}</b><small>${p[2]}</small></span><i></i></button>`).join('')}</div>
   <p class="err" id="pErr" role="alert"></p><button class="btn" id="payBtn">${co.pay==='cod'?'Place order':'Make payment'} · ${money(tot)}</button>
   <p class="fine">Concept store: this is a demo checkout, so no payment details are asked for and nothing is charged.</p>`;
   $('#cEdit').onclick=()=>{co.step=0;stepAnim(()=>renderView('checkout'),-1)};
   body.querySelector('.pays').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;co.pay=b.dataset.p;body.querySelectorAll('.pays button').forEach(x=>x.setAttribute('aria-checked',x===b));$('#payBtn').textContent=`${co.pay==='cod'?'Place order':'Make payment'} · ${money(tot)}`;$('#pErr').textContent='';if(window.gsap&&!RM)gsap.fromTo(b,{scale:.96},{scale:1,duration:.5,ease:'elastic.out(1,.4)'})});
   $('#payBtn').onclick=async()=>{if(!co.pay){$('#pErr').textContent='Choose a payment method.';return}
    const btn=$('#payBtn');btn.disabled=true;btn.textContent=co.pay==='cod'?'Placing your order…':'Processing payment…';
    setTimeout(()=>{const names={upi:'UPI',card:'Card',wallet:'Wallet',cod:'Cash on delivery'};co.order=placeOrder({addr:co.addr,pay:names[co.pay]});co.step=2;stepAnim(()=>renderView('checkout'))},RM?50:1100)};
  }else{
   const o=co.order,fl=[...new Set(o.items.map(x=>x.f))];
   card.classList.add('okv');body.innerHTML=`<div class="ok-fx" id="okFx" aria-hidden="true"></div><div class="ok-stage" id="okStage" aria-hidden="true">${fl.slice(0,3).map((f,i)=>`<img class="ok-cup" style="--i:${i-((Math.min(fl.length,3)-1)/2)}" src="${snapsCup[f]||''}" alt="">`).join('')}<div class="ok-check"><svg viewBox="0 0 52 52" width="64" height="64"><path d="M14 27l8 8 16-17" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>
   <h2 id="mTitle" class="ok-h">Thank you!</h2><p class="sub ok-p">Your demo order <b>#${esc(o.id)}</b> is saved. No payment was collected and no drinks will be delivered.</p>
   <div class="ok-btns"><button class="btn" id="okHome">Go to home</button><button class="btn ghost" id="okOrders">View in My Orders</button></div>`;
   $('#okHome').onclick=()=>{closeModal();scrollToEl('#hero')};$('#okOrders').onclick=()=>renderView('orders');
   celebrate(fl);co={step:0,addr:co.addr,pay:null};
  }
 }else if(view==='orders'){
  body.innerHTML=`<h2 id="mTitle">My Orders</h2><p class="sub">${acct.orders.length?'Your recent drinks, newest first.':'Nothing here yet.'}</p>`+(acct.orders.length?`<ul class="orders">${acct.orders.map(o=>{const d=new Date(o.at);return`<li class="order"><div class="o-top"><span><b>Order #${esc(o.id)}</b><br><small>${d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})} · ${d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</small></span><span class="o-st">Demo order</span></div><div class="o-items">${o.items.map(x=>`<span><i style="--c:${F[x.f].bg}">${snapsCup[x.f]?`<img src="${snapsCup[x.f]}" alt="">`:''}</i>${x.q} × ${esc(F[x.f].short)} · ${SIZES[x.s].n}</span>`).join('')}</div>${o.addr?`<p class="o-ad">${esc(o.addr.name)} · ${esc(o.addr.phone)}<br>${esc(o.addr.line)}, ${esc(o.addr.city)} ${esc(o.addr.pin)}<br>Demo method: ${esc(o.pay)}</p>`:''}<div class="o-bot"><span>${(c=>c+' item'+(c===1?'':'s'))(o.items.reduce((a,x)=>a+x.q,0))}</span><span>${money(o.total)}</span></div></li>`}).join('')}</ul>`:`<div class="empty"><p>Your first order will show up here.</p><button class="btn" id="goMenu">Browse the menu</button></div>`);
  $('#goMenu')&&($('#goMenu').onclick=()=>{closeModal();scrollToEl('#flavours')});
 }
}
let co={step:0,addr:null,pay:null};
function stepAnim(fn,dir=1){if(!window.gsap||RM){fn();return}const mc2=$('#mCard');mc2.classList.add('anim');gsap.to('#mBody',{x:-40*dir,opacity:0,rotationY:-12*dir,transformPerspective:900,duration:.25,ease:'power2.in',onComplete:()=>{fn();gsap.fromTo('#mBody',{x:40*dir,opacity:0,rotationY:12*dir},{x:0,opacity:1,rotationY:0,duration:.45,ease:'power3.out',onComplete:()=>mc2.classList.remove('anim')})}})}
function celebrate(fl){
 const st2=$('#okFx');if(!st2)return;
 const cols=fl.flatMap(f=>[F[f].bg,F[f].acc,F[f].soft]).concat(['#FFD45E','#ffffff']);
 for(let i=0;i<46;i++){const c=document.createElement('i');c.className='conf';c.style.background=cols[i%cols.length];if(i%3===0)c.style.borderRadius='99px';st2.appendChild(c)}
 if(!window.gsap||RM)return;
 gsap.fromTo('.ok-check',{scale:0,rotationY:-180,rotationX:30,transformPerspective:600},{scale:1,rotationY:0,rotationX:0,duration:.9,ease:'back.out(1.8)',delay:.1});
 gsap.fromTo('.ok-check path',{strokeDasharray:60,strokeDashoffset:60},{strokeDashoffset:0,duration:.6,delay:.55,ease:'power2.out'});
 gsap.fromTo('.ok-cup',{y:140,z:-300,rotationY:-200,opacity:0,transformPerspective:800},{y:0,z:0,rotationY:0,opacity:1,duration:1.1,stagger:.12,ease:'back.out(1.3)',delay:.2});
 gsap.to('.ok-cup',{y:-10,rotationZ:i=>[-6,0,6][i%3],duration:1.6,ease:'sine.inOut',yoyo:true,repeat:-1,delay:1.4,stagger:.2});
 gsap.utils.toArray('.conf').forEach((c,i)=>{const a=Math.random()*Math.PI*2,d=120+Math.random()*220;
  gsap.fromTo(c,{x:0,y:20,z:0,scale:.4,opacity:1,rotationX:0,rotationY:0,transformPerspective:600},{x:Math.cos(a)*d*1.3,y:Math.sin(a)*d*.7-90,z:(Math.random()-.5)*300,scale:1,rotationX:Math.random()*720,rotationY:Math.random()*720,duration:1.1,delay:.15+i*.008,ease:'power3.out'});
  gsap.to(c,{y:'+=260',opacity:0,rotationZ:Math.random()*360,duration:1.8,delay:1.25+i*.008,ease:'power1.in'})});
 gsap.from(['.ok-h','.ok-p','.ok-btns'],{y:24,opacity:0,stagger:.1,duration:.6,delay:.6,ease:'power3.out'});
}
async function placeOrder(extra={}){
 const o=await submitDemoOrder(st.cart,extra.addr,extra.pay);
 acct.orders.unshift(o);
 st.cart=[];renderCart();renderProfile();
 $('#cNote').textContent=`Demo order #${o.id} saved. You can find it in My Orders.`;
 return o;
}

function toast(msg){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','status');t.style.cssText='position:fixed;left:50%;top:84px;z-index:90;transform:translateX(-50%);padding:12px 20px;border-radius:99px;background:#1d1511;color:#fff;font-weight:700;font-size:15px;box-shadow:0 20px 40px -14px rgba(0,0,0,.5);pointer-events:none;max-width:calc(100% - 32px);text-align:center';document.body.appendChild(t)}
 t.textContent=msg;if(window.gsap&&!RM)gsap.fromTo(t,{opacity:0,y:-16,rotationX:-60,transformPerspective:600},{opacity:1,y:0,rotationX:0,duration:.5,ease:'back.out(2)',onComplete:()=>gsap.to(t,{opacity:0,y:-10,delay:2.2,duration:.4})});else{t.style.opacity=1;setTimeout(()=>t.style.opacity=0,2600)}}
renderProfile();
$('#menuBtn').onclick=()=>{const o=$('#links').classList.toggle('open');$('#menuBtn').setAttribute('aria-expanded',o)};

/* smooth scroll + anchors */
let lenis=null;
function scrollToEl(sel,cb){const el=$(sel);if(lenis){lenis.scrollTo(el,{duration:1.4,onComplete:cb})}else{el.scrollIntoView({behavior:RM?'auto':'smooth'});if(cb)setTimeout(cb,RM?0:800)}}
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const h=a.getAttribute('href');if(h.length<2)return;e.preventDefault();$('#links').classList.remove('open');scrollToEl(h)});

/* cursor + magnetic */
if(FINE&&!RM&&window.gsap){
 const c=$('#cur'),xs=gsap.quickTo(c,'x',{duration:.35,ease:'power3'}),ys=gsap.quickTo(c,'y',{duration:.35,ease:'power3'});
 addEventListener('pointermove',e=>{xs(e.clientX);ys(e.clientY);c.style.opacity=1;const t=e.target;const inHero=t.closest&&t.closest('#hero')&&!t.closest('button,a,aside');c.classList.toggle('drag',!!inHero&&scrollY<innerHeight*.5);c.classList.toggle('link',!!(t.closest&&t.closest('button,a,label')))});
 document.addEventListener('pointerleave',()=>c.style.opacity=0);
 $$('.mag').forEach(b=>{b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();gsap.to(b,{x:(e.clientX-r.left-r.width/2)*.25,y:(e.clientY-r.top-r.height/2)*.35,duration:.4,ease:'power3'})});b.addEventListener('pointerleave',()=>gsap.to(b,{x:0,y:0,duration:.8,ease:'elastic.out(1,.4)'}))});
}

/* nav hide on scroll down */
const heroBar=()=>$('#cbar').classList.toggle('inhero',scrollY<innerHeight*.55);heroBar();
let lastY=0;addEventListener('scroll',()=>{const y=scrollY;heroBar();$('#nav').classList.toggle('solid',y>10);$('#nav').classList.toggle('hide',y>lastY&&y>innerHeight*.8&&!$('#links').classList.contains('open'));lastY=y},{passive:true});

/* ---------- scroll story ---------- */
function setupScroll(){
 if(!window.gsap||!window.ScrollTrigger)return;
 gsap.registerPlugin(ScrollTrigger);
 ScrollTrigger.clearScrollMemory('manual');
 if(!RM&&window.Lenis){lenis=new Lenis({lerp:.1,smoothWheel:true});lenis.on('scroll',ScrollTrigger.update);gsap.ticker.add(t=>lenis.raf(t*1000));gsap.ticker.lagSmoothing(0)}
 const meetTl=gsap.timeline().from('#meet .sec-k,#meet .sec-h,#meet .lead',{y:50,opacity:0,stagger:.08,duration:.3}).from('#meet .fact',{x:-50,opacity:0,stagger:.2,duration:.3},'+=.05').to({},{duration:.4});
 ScrollTrigger.create({trigger:'#meet',start:'top top',end:()=>'+='+innerHeight*1.4,pin:true,scrub:.5,animation:meetTl,onUpdate:s=>P.meet=s.progress});
 const insTl=gsap.timeline().from('#inside .st-head > *',{y:40,opacity:0,stagger:.08,duration:.15}).to({},{duration:.85});
 ScrollTrigger.create({trigger:'#inside',start:'top top',end:()=>'+='+innerHeight*1.6,pin:true,scrub:.5,animation:insTl,onUpdate:s=>P.inside=s.progress});
 const steps=$$('#steps li');
 const pourTl=gsap.timeline().from('#pour .sec-k,#pour .sec-h',{y:50,opacity:0,stagger:.08,duration:.08}).fromTo('#pbar',{scaleX:0},{scaleX:1,duration:.92,ease:'none'},0.04);
 ScrollTrigger.create({trigger:'#pour',start:'top top',end:()=>'+='+innerHeight*2.2,pin:true,scrub:.5,animation:pourTl,onUpdate:s=>{P.pour=s.progress;const p=s.progress,a=p<.12?0:p<.3?1:p<.72?2:3;steps.forEach((l,k)=>l.classList.toggle('on',k===a))}});
 gsap.to('#bwrap',{opacity:0,y:-80,ease:'none',scrollTrigger:{trigger:'#hero',start:'top top',end:'bottom top',scrub:true}});
 gsap.to('#hero .h-left > *,#hero .h-right,#hero .h-bot,#hero .count,#hero .hint',{opacity:0,y:-60,ease:'none',scrollTrigger:{trigger:'#hero',start:'20% top',end:'90% top',scrub:true}});
 if(!RM){
  if(innerWidth>1060)$$('.card').forEach((card,i)=>{
   gsap.fromTo(card,{'--card-entry-y':'48px','--card-entry-angle':`${[-2,1.5,-1,2,-1.5,1][i%6]}deg`,opacity:0},{
    '--card-entry-y':'0px','--card-entry-angle':'0deg',opacity:1,delay:(i%3)*.1,duration:.8,ease:'power3.out',
    clearProps:'--card-entry-y,--card-entry-angle,opacity',scrollTrigger:{trigger:card,start:'top 95%',once:true}
   });
  });
  gsap.from('.shop-m',{scale:.94,opacity:0,duration:1.2,ease:'power3.out',scrollTrigger:{trigger:'#shop',start:'top 75%'}});
  gsap.from('.shop-head > *, .shop-body > *',{y:40,opacity:0,stagger:.06,duration:.9,ease:'power3.out',scrollTrigger:{trigger:'#shop',start:'top 70%'}});
  gsap.from('.fin-top span',{yPercent:100,opacity:0,stagger:.15,duration:1.1,ease:'power4.out',scrollTrigger:{trigger:'#finale',start:'top 70%'}});
  gsap.from('.fin-bot > *',{y:60,opacity:0,stagger:.1,duration:1,ease:'power3.out',scrollTrigger:{trigger:'#finale',start:'top 40%'}});
  gsap.fromTo('.marq div',{x:0},{x:-300,ease:'none',scrollTrigger:{trigger:'.marq',start:'top bottom',end:'bottom top',scrub:true}});
 }
}

/* ---------- snapshots of the 3D cup for cards / shop / cart ---------- */
function makeSnaps(){
 let r2;try{const c=document.createElement('canvas');r2=new T.WebGLRenderer({canvas:c,antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){return}
 const W=780,H=800;r2.setPixelRatio(1);r2.setSize(W,H,false);setTone(r2);
 const s2=new T.Scene();s2.environment=makeEnv(r2);const L2=addLights(s2);
 const cam=new T.PerspectiveCamera(30,W/H,.1,50);cam.position.set(0,.9,10.2);cam.lookAt(0,.68,0);
 const c2=makeCup(false);s2.add(c2.pivot);c2.pivot.rotation.x=.12;c2.spin.rotation.y=-.25;c2.pivot.scale.setScalar(1.05);c2.shadow.material.opacity=.35;
 const extra=new T.Group();s2.add(extra);
 F.forEach((f,i)=>{
  c2.setBlend(f,f,1);c2.setTops(f);tintLights(L2,f,f,1);c2.update();c2.clip();
  extra.clear();r2.render(s2,cam);snapsCup[i]=r2.domElement.toDataURL('image/png');
  const put=(t,x,y,z,sc,rx,ry,rz)=>{const o=make(t,f);o.position.set(x,y,z);o.scale.setScalar(sc*(BASE[t]||1));o.rotation.set(rx,ry,rz);extra.add(o)};
  const a=f.inside[0][0],b=f.inside.find(q=>q[0]==='ice')?'ice':f.inside[2][0],c0=f.inside[1][0],c=/cream|puff|drop/.test(c0)?a:c0;
  put(a,-1.6,1.65,.3,1.3,.4,.6,.3);put(b,1.65,.25,.4,1.1,.5,.7,.2);put(c,-1.55,-.85,.5,.95,-.4,.3,.8);put('drop',1.4,1.95,.2,1.05,0,0,-.3);
  r2.render(s2,cam);snaps[i]=r2.domElement.toDataURL('image/png');
 });

 const SW=720,SH=900;r2.setSize(SW,SH,false);const cam2=new T.PerspectiveCamera(30,SW/SH,.1,50);cam2.position.set(0,.9,9.7);cam2.lookAt(0,.78,0);
 F.forEach((f,i)=>{
  c2.setBlend(f,f,1);c2.setTops(f);tintLights(L2,f,f,1);c2.update();c2.clip();extra.clear();
  const put=(t,x,y,z,sc,rx,ry,rz)=>{const o=make(t,f);o.position.set(x,y,z);o.scale.setScalar(sc*(BASE[t]||1));o.rotation.set(rx,ry,rz);extra.add(o)};
  const a=f.inside[0][0],b=f.inside.find(q=>q[0]==='ice')?'ice':f.inside[2][0],c0=f.inside[1][0],c=/cream|puff|drop/.test(c0)?a:c0;
  put(a,-1.32,1.55,.3,1.05,.4,.6,.3);put(b,1.36,.15,.4,.95,.5,.7,.2);put(c,-1.3,-.9,.5,.8,-.4,.3,.8);put('drop',1.22,1.85,.2,.9,0,0,-.3);
  const ex=[...extra.children];extra.clear();r2.render(s2,cam2);snapsShop[i]=r2.domElement.toDataURL('image/png');
  ex.forEach(o=>extra.add(o));c2.pivot.visible=false;r2.render(s2,cam2);snapsShopIng[i]=r2.domElement.toDataURL('image/png');c2.pivot.visible=true;
 });
 r2.dispose();try{r2.forceContextLoss()}catch(_){}
 $$('img[data-snap]').forEach(im=>{im.src=snaps[+im.dataset.snap];im.hidden=false});
 $$('img[data-snapc]').forEach(im=>{im.src=snapsCup[+im.dataset.snapc];im.hidden=false});
 $$('[data-ph]').forEach(p=>p.remove());
 $('#sImg').src=snapsShop[cur];$('#sIng').src=snapsShopIng[cur];setShopSize(true);renderCart();
}

/* ---------- boot ---------- */
function start(d){
 if(d&&typeof d.cur==='number'&&F[d.cur])cur=d.cur;
 if(d&&Array.isArray(d.cart))st.cart=d.cart.filter(x=>F[x.f]&&SIZES[x.s]&&x.q>0);
 if(d&&SIZES[d.size]){st.size=d.size;const r=$('#size'+d.size);if(r)r.checked=true}
 if(d&&d.qty>0)st.qty=d.qty;
 bindText(F[cur],cur);setVars(F[cur],true);renderCart();
 setupScroll();
 toTop();
 const go3d=()=>{
  glOK=initGL();
  $('#pour-load').remove();
  if(glOK){
   addEventListener('resize',()=>{resize();if(window.ScrollTrigger)ScrollTrigger.refresh()});
   if(window.gsap&&!RM){gsap.to(S,{intro:1,duration:1.8,ease:'power3.out'});gsap.from('#hero .h-left > *, #hero .h-right, #hero .h-bot',{y:30,opacity:0,stagger:.07,duration:1,ease:'power3.out'})}else S.intro=1;
   setTimeout(makeSnaps,250);
  }else{$('#gl').style.display='none'}
  $('#hero').dataset.sceneReady=glOK?'true':'fallback';
  requestAnimationFrame(frame);
  if(window.ScrollTrigger)ScrollTrigger.refresh();
  toTop();
 };
 Promise.race([document.fonts?document.fonts.ready:Promise.resolve(),new Promise(r=>setTimeout(r,1500))]).then(go3d);
}
start({});
}
