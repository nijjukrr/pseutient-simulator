// Adapted from Hashem Al-Ghaili's X-Ray Mirror. See index.html for licenses.
import META from './geometry.json';
import geometryUrl from './anatomy.bin?url';
import handCode from './hands.worker.txt?raw';
const $=id=>document.getElementById(id),stage=$("stage"),video=$("video");
let meshBytes;
const BASE={skull:true,brain:true,muscles:true,eyes:true,outline:true,hands:true,body:true,style:'xray',bright:.59,real:.7,feather:.17,
 reveal:'whole',cut:.5,showdata:false,fs:1,fw:1,fh:1,fd:1,fx:0,fy:0,fz:0,labels:false};
let S={...BASE},soft=false,source='demo',paused=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let manual=null, lastMove=0, lensPos=null, reflow=true, userCam='',loaded=false;
const layerNames=['skull','brain','muscles','eyes','outline','hands','body'],LAYERS=layerNames;
const sliders=[
 ['bright','Brightness',.3,2.2,.01],['real','Real image',0,1,.01],['feather','Soft edges',0,1,.01],
 ['fs','Overall size',.7,1.4,.005],['fw','Width',.8,1.25,.005],['fh','Height',.8,1.25,.005],
 ['fd','Depth',.8,1.25,.005],['fx','Left / right',-3,3,.1],['fy','Up / down',-4,4,.1],['fz','Depth shift',-4,4,.1]];
function notify(msg,error=false){$('status').textContent=msg;$('status').className=error?'bad':''}
function warn(msg=''){$('warning').hidden=!msg;$('warning').textContent=msg}
function hint(){
 if(source==='demo')notify(S.reveal==='lens'?'Demo · Drag the lens to explore. Start the camera to use your finger.':'Demo · Start the camera for live tracking, or open a video.');
 else if(loaded)notify(S.reveal==='lens'?'Raise one index finger or drag inside the mirror to move the lens.':'Face the camera in even light. Use Fit to my face to adjust alignment.');
}
for(const [key,title,min,max,step] of sliders){
 const row=document.createElement('div');row.className='row';
 row.innerHTML='<label for="'+key+'">'+title+'</label><input type="range" id="'+key+'" min="'+min+'" max="'+max+'" step="'+step+'"><output id="'+key+'v" for="'+key+'"></output>';
 $(['bright','real','feather'].includes(key)?'appearance':'calibrate').appendChild(row);
 $(key).oninput=()=>{S[key]=Number($(key).value);syncUI()};
}
function syncUI(){
 for(const k of [...layerNames,'labels','showdata'])$(layerNames.includes(k)?'L_'+k:k).checked=S[k];
 for(const [k,,,,step] of sliders){$(k).value=S[k];$(k+'v').textContent=step===.1?S[k].toFixed(1)+' cm':Math.round(S[k]*100)+'%'}
 for(const type of ['style','view'])for(const b of $(type==='style'?'style':'views').children){
   const on=b.dataset[type]===S[type==='style'?'style':'reveal'];b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
 }
 $('cutrow').hidden=S.reveal==='whole';$('cutlabel').textContent=S.reveal==='lens'?'Lens size':'Cut position';$('cut').value=S.cut;
 $('data').hidden=!S.showdata;
 $('pause').textContent=paused?'Resume':'Pause';
 stage.classList.toggle('lens',S.reveal==='lens');
 reflow=true;
}
for(const name of layerNames)$('L_'+name).onchange=e=>{S[name]=e.target.checked;syncUI()};
for(const k of ['labels','showdata'])$(k).onchange=e=>{S[k]=e.target.checked;syncUI()};
$('all').onclick=()=>{for(const k of layerNames)S[k]=true;syncUI()};
for(const b of $('style').children)b.onclick=()=>{S.style=b.dataset.style;syncUI();applyStyle()};
function reveal(name){manual=null;lensPos=null;S.reveal=name;S.cut=name==='lens'?.28:.5;syncUI();hint()}
for(const b of $('views').children)b.onclick=()=>reveal(b.dataset.view);
$('cut').oninput=()=>{S.cut=Number($('cut').value);reflow=true};
function fit(size){Object.assign(S,{fs:size,fw:1,fh:1,fd:1,fx:0,fy:0,fz:0});syncUI()}
$('fitreset').onclick=()=>fit(1);$('refsize').onclick=()=>fit(1.17);
$('ref').onclick=()=>{S={...BASE};applyStyle();reveal('lens')};
$('align').onclick=()=>{fit(1);head.found=false;headSplit=0;reveal('whole')};
function moveLens(e){
 if(S.reveal!=='lens')return;
 const r=stage.getBoundingClientRect();
 manual={x:1-(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};lastMove=performance.now();reflow=true
}
stage.addEventListener('pointerdown',e=>{if(S.reveal==='lens'){stage.setPointerCapture?.(e.pointerId);moveLens(e)}});
stage.addEventListener('pointermove',e=>{if(source==='demo'||e.buttons||!handCount)moveLens(e)});
stage.addEventListener('pointerleave',()=>{if(source!=='demo')manual=null});
syncUI();

let fastMode=true;
function quality(fast){
 fastMode=fast;
 for(const [id,on] of [['fast',fast],['detail',!fast]]){
  $(id).classList.toggle('on',on);$(id).setAttribute('aria-pressed',String(on))
 }
 if(loaded)notify(fast?'Fast mode reduces tracking and rendering resolution.':'High detail uses more graphics power. Switch to Fast if motion slows.');
 resize()
}
$('fast').onclick=()=>quality(true);$('detail').onclick=()=>quality(false);
$('expand').hidden=!document.fullscreenEnabled;
$('expand').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.body.requestFullscreen()}
 catch{notify('Full screen is unavailable in this window.',true)}
};
document.addEventListener?.('fullscreenchange',()=>{$('expand').textContent=document.fullscreenElement?'Exit full screen':'Full screen'});

// For machines without WebGL, draw the same transformed triangle meshes into a 2D pixel buffer.
class SoftwareRenderer{
 constructor(){
  const c=$('cpu');c.hidden=false;$('gl').hidden=true;this.g=c.getContext('2d');this.c=c;soft=true;
  this.mv=new THREE.Matrix4();this.mvp=new THREE.Matrix4();this.norm=new THREE.Matrix3();this.buffers=new WeakMap();
 }
 setClearColor(){} setPixelRatio(){}
 setSize(w,h){
  let s=Math.min(1,820/w,620/h);w=this.w=this.c.width=Math.round(w*s);h=this.h=this.c.height=Math.round(h*s);
  this.im=this.g.createImageData(w,h);this.pix=new Float32Array(w*h*4);this.depth=new Float32Array(w*h)
 }
 clear(){this.pix.fill(0);this.clearDepth()}
 clearDepth(){this.depth.fill(Infinity)}
 render(scene,camera){
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const draw=[];scene.traverseVisible(obj=>{if(obj.isMesh)draw.push(obj)});
  draw.sort((a,b)=>a.renderOrder-b.renderOrder);
  for(const obj of draw)this.draw(obj,camera);
  if(scene===headScene && S.reveal==='lens'){
   const {x,y,z:r,w:edge}=meshes.cranium.mesh.material.uniforms.uLens.value;
   const p=this.pix;
   for(let py=0;py<this.h;py++){
    const dy=this.h-py-.5-y;
    for(let px=0,i=4*py*this.w;px<this.w;px++,i+=4){
     if(!p[i+3])continue;
     const d=Math.sqrt((px+.5-x)**2+dy*dy),a=Math.max(0,Math.min(1,(r-d)/edge));
     p[i]*=a;p[i+1]*=a;p[i+2]*=a;p[i+3]*=a
    }
   }
  }
  if(scene===handScene || scene===headScene){
   let p=this.pix,b=this.im.data;
   for(let i=0;i<p.length;i+=4){let a=Math.min(1,p[i+3]);if(a<=0){b[i+3]=0;continue}
    let q=255/a;b[i]=p[i]*q;b[i+1]=p[i+1]*q;b[i+2]=p[i+2]*q;b[i+3]=a*255}
   this.g.putImageData(this.im,0,0)
  }
 }
 draw(obj,cam){
  let geo=obj.geometry,u=obj.material.uniforms,idx=geo.index.array,pos=geo.attributes.position.array,n=geo.attributes.normal.array,
      w=this.w,h=this.h,cl=u.uClip.value,clip=u.uClipOn.value,mode=u.uMode.value,solid=mode===1,veil=mode===2,fade=u.uFade.value,
      col=solid?u.uSolidColor.value:u.uColor.value,gain=u.uGain.value,alpha=u.uOpacity.value,feather=u.uFeather.value,cs=u.uCutSoft.value;
  const mv=this.mv.multiplyMatrices(cam.matrixWorldInverse,obj.matrixWorld),m=this.mvp.multiplyMatrices(cam.projectionMatrix,mv).elements,
    b=this.norm.getNormalMatrix(mv).elements,loc=u.uToHead.value.elements;
  let v=this.buffers.get(obj);if(!v){v=new Float32Array(pos.length/3*5);this.buffers.set(obj,v)}
  for(let i=0,j=0;i<pos.length;i+=3,j+=5){
   let x=pos[i],y=pos[i+1],z=pos[i+2],r=1/(m[3]*x+m[7]*y+m[11]*z+m[15]);
   v[j]=(1+(m[0]*x+m[4]*y+m[8]*z+m[12])*r)*.5*w;
   v[j+1]=(1-(m[1]*x+m[5]*y+m[9]*z+m[13])*r)*.5*h;
   v[j+2]=(m[2]*x+m[6]*y+m[10]*z+m[14])*r;
   let nx=b[0]*n[i]+b[3]*n[i+1]+b[6]*n[i+2],ny=b[1]*n[i]+b[4]*n[i+1]+b[7]*n[i+2],nz=b[2]*n[i]+b[5]*n[i+1]+b[8]*n[i+2];
   let inv=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1),f=Math.min(1,Math.abs(nz)*inv);
   let ly=loc[1]*x+loc[5]*y+loc[9]*z+loc[13],a=alpha;
   if(clip)a*=Math.max(0,Math.min(1,((loc[0]*x+loc[4]*y+loc[8]*z+loc[12])*cl.x+ly*cl.y-cl.w)/(cs||.001)));
   if(fade)a*=Math.max(0,Math.min(1,(ly+12.4)/3.2));
   if(feather>0)a*=Math.min(1,f/feather);
   v[j+3]=solid||veil?a:Math.min(1,a*gain*(.035+.95*(1-f)*(1-f)));
   v[j+4]=solid?(.28+.78*Math.abs(.35*nx+.55*ny+.76*nz)*inv)*gain:1
  }
  let pix=this.pix,depth=this.depth;
  for(let i=0;i<idx.length;i+=3){
   let A=idx[i]*5,B=idx[i+1]*5,C=idx[i+2]*5;
   if(v[A+3]+v[B+3]+v[C+3]===0)continue;
   const x=v[A],y=v[A+1],x1=v[B],y1=v[B+1],x2=v[C],y2=v[C+1],dx1=x1-x,dy1=y1-y,dx2=x2-x,dy2=y2-y,det=dx1*dy2-dy1*dx2;
   if(Math.abs(det)<.001)continue;
   const l=Math.max(0,Math.ceil(Math.min(x,x1,x2)-.5)),t=Math.max(0,Math.ceil(Math.min(y,y1,y2)-.5)),
    right=Math.min(w-1,Math.floor(Math.max(x,x1,x2)-.5)),bottom=Math.min(h-1,Math.floor(Math.max(y,y1,y2)-.5));
   for(let py=t;py<=bottom;py++)for(let px=l;px<=right;px++){
    let dx=px+.5-x,dy=py+.5-y,beta=(dx*dy2-dy*dx2)/det,gamma=(dy*dx1-dx*dy1)/det,al=1-beta-gamma;
    if(beta<0||gamma<0||al<0)continue;
    let p=px+w*py,q=p*4,a=v[A+3]*al+v[B+3]*beta+v[C+3]*gamma;
    if(a<=.001)continue;
    let light=1;
    if(solid){
     let z=v[A+2]*al+v[B+2]*beta+v[C+2]*gamma;
     if(z>depth[p])continue;
     depth[p]=z;light=v[A+4]*al+v[B+4]*beta+v[C+4]*gamma
    }
    let keep=solid?1-a:1;
    if(veil&&pix[q+3]>0)continue;
    pix[q]=pix[q]*keep+col.r*light*a;pix[q+1]=pix[q+1]*keep+col.g*light*a;pix[q+2]=pix[q+2]*keep+col.b*light*a;pix[q+3]=pix[q+3]*keep+a;
   }
  }
 }
}
function makeRenderer(){
 try{
  const canvas=$('gl'),context=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(context)return new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true,preserveDrawingBuffer:true})
 }catch(e){console.warn('Using software rendering',e)}
 return new SoftwareRenderer()
}

const handSettings={numHands:2,minHandDetectionConfidence:.37,minHandPresenceConfidence:.40,minTrackingConfidence:.40};

function handWorker(bytes,id){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob([handCode],{type:'text/javascript'}));
  let w;
  try{w=new Worker(url)}finally{URL.revokeObjectURL(url)}
  const signal=session.signal;
  let slow=0,closed=false,ready=false,busy=false,timer;
  function close(){
   if(closed)return;
   closed=true;clearTimeout(timer);w.terminate();signal.removeEventListener('abort',fail)
  }
  function fail(){
   if(closed)return;
   close();
   if(!ready)reject(Error('Switching hand tracker'));
   else if(id===nonce&&handTracker===client)retryHands(id)
  }
  const client={close,background:true,submit(canvas,stamp){
   if(busy||closed)return;
   busy=true;timer=setTimeout(fail,2600);
   createImageBitmap(canvas).then(bitmap=>{
    if(closed||id!==nonce){bitmap.close();return}
    w.postMessage({bitmap,stamp},[bitmap])
   }).catch(fail)
  }};
  w.onerror=fail;w.onmessageerror=fail;
  w.onmessage=({data})=>{
   if(closed||id!==nonce)return;
   clearTimeout(timer);busy=false;
   if(data.failed)return fail();
   if(data.ready){ready=true;resolve(client);return}
   if(performance.now()-data.stamp>115){if(++slow>=4)fail();return}slow=0;
   if((S.hands||S.reveal==='lens'||S.showdata))acceptHands(data,data.stamp)
  };
  signal.addEventListener('abort',fail,{once:true});
  timer=setTimeout(fail,16000);
  const copy=bytes.slice();
  w.postMessage({base:roots[0],bytes:copy,options:handSettings},[copy.buffer])
 })
}
async function retryHands(id){
 closeTask(handTracker);handTracker=null;retained=[];sides=[];handCount=0;
 try{
  const h=await tracker('hand',id,true);
  if(id!==nonce){closeTask(h);return}
  handTracker=h;handIssue=''
 }catch{
  if(id===nonce)handIssue='Hand tracking is unavailable. Drag the lens or restart the camera.'
 }
}
let handStamp=-Infinity,previousHands=[];
function acceptHands(h,stamp){
 if(stamp<=handStamp)return;
 const classes=h.handedness||h.handednesses||[];
 const samples=(h.landmarks||[]).map((pts,i)=>({pts,right:classes[i]?.[0]?.categoryName==='Left',score:classes[i]?.[0]?.score??1}))
   .filter(x=>x.pts?.length===21&&x.pts.every(p=>Number.isFinite(p.x+p.y+p.z)));
 if(!samples.length)return;
 const dist=(a,b)=>Math.hypot(a[0].x-b[0].x,a[0].y-b[0].y);
 if(samples.length===2&&retained.length){
  const cost=(a,b)=>dist(retained[0],a.pts)+(retained[1]?dist(retained[1],b.pts):0);
  if(cost(samples[1],samples[0])<cost(...samples))samples.reverse()
 }
 const delta=stamp-handStamp;
 previousHands=samples.map(({pts,right,score},i)=>{
  const old=retained[i],same=old&&delta>0&&delta<=125&&dist(old,pts)<.22;
  if(!same)handRigs[i].group.visible=false;
  if(same&&score<.78)right=sides[i];
  return {pts,old:same?old:null,delta,right}
 });
 handStamp=stamp;retained=previousHands.map(x=>x.pts);sides=previousHands.map(x=>x.right)
}
// Predict only small, consistent wrist/palm translations. Never extrapolate a finger joint by itself.
function handsAt(now){
 if(now-handStamp>115){retained=[];sides=[];previousHands=[];return []}
 if(!handTracker?.background)return retained;
 return previousHands.map(({pts,old,delta})=>{
  if(!old)return pts;
  const f=Math.max(0,Math.min(.78,(now-handStamp)/delta));
  let dx=0,dy=0;
  for(const i of [0,5,9,13,17]){dx+=(pts[i].x-old[i].x)/5;dy+=(pts[i].y-old[i].y)/5}
  const gain=Math.min(f,.033/(Math.hypot(dx,dy)||1));
  return pts.map(p=>({x:p.x+gain*dx,y:p.y+gain*dy,z:p.z}))
 })
}
function sampleHands(now){
 if(!handTracker||!(S.hands||S.reveal==='lens'||S.showdata)){
  retained=[];sides=[];previousHands=[];return []
 }
 try{
  if(handTracker.background){handTracker.submit(inference,now)}
  else if(now-lastHands>=(soft?56:31)){
   lastHands=now;acceptHands(handTracker.detectForVideo(inference,now),now)
  }
 }catch{closeTask(handTracker);handTracker=null;retained=[];previousHands=[];handIssue='Hand tracking stopped. Restart the camera to retry.'}
 return handsAt(now)
}

const sockets=[
 {iris:468,sign:-1,rim:[33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7]},
 {iris:473,sign:1,rim:[362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382]}
];
function eyePoint(p){return {x:W*(1-p.x),y:H*p.y}}
function span(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function drawEyes(g,lms,lens){
 if(!S.eyes||source==='demo'||!head.found||!lms?.[477])return;
 for(const {iris,sign,rim} of sockets){
  if(clipState.on&&clipState.x*sign*3.05<clipState.w)continue;
  const pts=rim.map(i=>eyePoint(lms[i])),anchor=eyePoint(lms[iris]),wide=span(pts[0],pts[8]);
  if(!Number.isFinite(wide+anchor.x+anchor.y)||wide<6||wide>W*.36)continue;
  const gap=span(pts[4],pts[12]),r=Math.min(wide*.27,Math.max(wide*.12,span(eyePoint(lms[iris+1]),eyePoint(lms[iris+3]))/2));
  const center={x:(pts[0].x+pts[8].x)/2,y:(pts[0].y+pts[8].y)/2};
  if(span(anchor,center)>wide*.56)continue;
  const roll=Math.atan2(pts[0].y-pts[8].y,pts[0].x-pts[8].x);
  g.save();
  if(lens){g.beginPath();g.arc(lens.x,lens.y,lens.r*(1-.3*S.feather),0,Math.PI*2);g.clip()}
  // Keep the real lid and eyelashes visible even when the underlying eye mesh is opaque.
  g.beginPath();g.ellipse(center.x,center.y,.56*wide,.32*wide,roll,0,Math.PI*2);g.clip();
  g.save();g.translate(W,0);g.scale(-1,1);g.globalAlpha=S.style==='solid'?.81:.94;
  g.drawImage(screenFrame,0,0,W,H);g.restore();
  g.beginPath();pts.forEach(({x,y},i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
  g.lineWidth=Math.max(1,wide*.026);g.strokeStyle=S.style==='solid'?'#391d20':'rgba(146,235,241,.65)';g.stroke();
  g.clip();
  if(gap>wide*.095){
   g.fillStyle=S.style==='solid'?'rgba(238,232,209,.93)':'rgba(187,223,241,.31)';g.fillRect(0,0,W,H);
   const {x,y}=anchor;const grad=g.createRadialGradient(x,y,0,x,y,r);
   grad.addColorStop(0,'#071322');grad.addColorStop(.39,'#071322');grad.addColorStop(.44,'#547783');
   grad.addColorStop(.84,'#345865');grad.addColorStop(1,'#12253a');
   g.fillStyle=grad;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
   g.fillStyle='#f3ffff';g.beginPath();g.arc(x-r*.34,y-r*.36,r*.14,0,Math.PI*2);g.fill()
  }
  g.restore()
 }
}
function shapeFit(lms,fresh){
 if(source==='demo'){head.width=head.height=1;return}
 // Do not use an open jaw to resize the cranium. Project the template in
 // its current pose before computing residual proportions in image space.
 function predicted(i){
  tmpV.fromArray(META.fit[i]).applyMatrix4(tmpM);
  return toScreen(tmpV)
 }
 function ratio(i,j){
  const len=span(predicted(i),predicted(j));
  return len>12?span(eyePoint(lms[i]),eyePoint(lms[j]))/len:1
 }
 const width=.72*ratio(234,454)+.28*ratio(33,263);
 const height=.65*ratio(168,2)+.35*ratio(10,2);
 const smooth=(last,n)=>!Number.isFinite(n)?1:(last||1)+(Math.min(1.115,Math.max(.89,n))-(last||1))*(fresh?1:.32);
 head.width=smooth(head.width,width);head.height=smooth(head.height,height);
}

let THREE, renderer, headScene, handScene, cam, ortho, headGroup, jawPivot, baseProj;
let W = 640, H = 480;
const meshes = {};                 // name -> { mesh, layer, xray color, solid color }
const handRigs = [];               // two hands, each: { group, palm, bones[] }
const BONES = [[1,2],[2,3],[3,4],[5,6],[6,7],[7,8],[9,10],[10,11],[11,12],[13,14],[14,15],[15,16],[17,18],[18,19],[19,20]];

const VERT = `
uniform mat4 uToHead; uniform float uOrtho;
varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main() {
  vL = (uToHead * vec4(position, 1.0)).xyz;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = uOrtho > 0.5 ? vec3(0.0, 0.0, 1.0) : normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
uniform vec3 uColor; uniform vec3 uSolidColor;
uniform float uOpacity, uGain, uMode, uClipOn, uFade, uFeather, uCutSoft; uniform vec4 uClip; uniform vec4 uLens;
varying vec3 vN; varying vec3 vV; varying vec3 vL;
void main() {
  float soft = 1.0;
  if(uLens.z > 0.0){
    float d=distance(gl_FragCoord.xy,uLens.xy);
    if(d>=uLens.z) discard;
    soft *= 1.0-smoothstep(uLens.z-uLens.w,uLens.z,d);
  }                                    // edge feather: 1 = fully drawn, 0 = faded out
  if (uClipOn > 0.5) {
    float dcut = dot(uClip.xyz, vL) - uClip.w;         // distance (cm) inside the cut
    if (dcut < 0.0) discard;
    if (uCutSoft > 0.001) soft *= smoothstep(0.0, uCutSoft, dcut);
  }
  vec3 n = normalize(vN);
  float ndv = abs(dot(n, normalize(vV)));
  if (uFeather > 0.001) soft *= smoothstep(0.0, uFeather, ndv);   // surfaces turning away at the outline fade out
  float fade = uFade > 0.5 ? smoothstep(-12.4, -9.2, vL.y) : 1.0;   // the neck fades out instead of ending in a hard edge
  if (uMode > 1.5) {                                   // flat veil that hides the real face
    gl_FragColor = vec4(uColor, uOpacity * fade * soft);
  } else if (uMode > 0.5) {                            // solid, lit
    vec3 fn = gl_FrontFacing ? n : -n;
    float d = max(dot(fn, normalize(vec3(0.35, 0.55, 0.76))), 0.0);
    float rim = pow(1.0 - ndv, 2.5);
    gl_FragColor = vec4(uSolidColor * (0.28 + 0.78 * d) * uGain + vec3(0.25) * rim, uOpacity * soft);
  } else {                                             // x-ray: edges glow, flat areas stay see-through
    float rim = pow(1.0 - ndv, 2.1);
    float a = clamp((0.035 + 0.95 * rim) * uGain * uOpacity * fade, 0.0, 1.0);
    gl_FragColor = vec4(uColor, a * soft);
  }
}`;

function makeMat(xray, solid, mode) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(xray) }, uSolidColor: { value: new THREE.Color(solid) },
                uOpacity: { value: 1 }, uGain: { value: 1 }, uMode: { value: mode || 0 }, uOrtho: { value: 0 }, uFade: { value: 0 }, uFeather: { value: 0 }, uCutSoft: { value: 0 },
                uLens: {value: new THREE.Vector4(0,0,0,0)}, uClipOn: { value: 0 }, uClip: { value: new THREE.Vector4(1, 0, 0, 0) }, uToHead: { value: new THREE.Matrix4() } },
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, transparent: true,
    depthTest: false, depthWrite: false, blending: mode === 2 ? THREE.NormalBlending : THREE.AdditiveBlending
  });
}

function decodeMeshes() {
  const u8 = meshBytes;
  const out = {};
  for (const m of META.meshes) {
    const q = new Uint16Array(u8.buffer, m.offV, m.nv * 3), pos = new Float32Array(m.nv * 3);
    for (let i = 0; i < q.length; i++) pos[i] = m.min[i % 3] + q[i] / 65535 * m.size[i % 3];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(u8.buffer, m.offI, m.ni).slice(), 1));
    geo.computeVertexNormals();
    out[m.name] = geo;
  }
  return out;
}

function buildScene() {
  renderer = makeRenderer();
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  headScene = new THREE.Scene(); handScene = new THREE.Scene();
  // MediaPipe places the face for a camera with a 63 degree vertical field of view.
  cam = new THREE.PerspectiveCamera(63, W / H, 1, 10000);
  ortho = new THREE.OrthographicCamera(0, W, H, 0, -5000, 5000);
  const geos = decodeMeshes();

  headGroup = new THREE.Group(); headGroup.matrixAutoUpdate = false; headGroup.visible = false;
  headScene.add(headGroup);
  jawPivot = new THREE.Group(); jawPivot.position.fromArray(META.jawPivot); headGroup.add(jawPivot);
  const add = (name, geo, layer, xray, solid, order, parent, mode) => {
    const mesh = new THREE.Mesh(geo, makeMat(xray, solid, mode));mesh.material.forceSinglePass=true;
    mesh.renderOrder = order; mesh.frustumCulled = false;
    (parent || headGroup).add(mesh);
    meshes[name] = { mesh, layer, fixedMode: mode };
    return mesh;
  };
  add("veil", geos.skin, "veil", 0x04070d, 0x04070d, -10, null, 2).material.uniforms.uFade.value = 1;
  add("outline", geos.skin, "outline", 0x6fb6ff, 0x6fb6ff, 1, null, 0).material.uniforms.uFade.value = 1;
  add("muscles", geos.muscles, "muscles", 0xff6b5e, 0xb5453c, 2);
  add("cranium", geos.cranium, "skull", 0xbfe3ff, 0xe9e2cf, 3);
  const jaw = add("jaw", geos.jaw, "skull", 0xbfe3ff, 0xe9e2cf, 3, jawPivot);
  jaw.position.fromArray(META.jawPivot).multiplyScalar(-1);
  add("eyes", geos.eyes, "eyes", 0xfff3a8, 0xf4f4ee, 4);
  add("cerebrum", geos.cerebrum, "brain", 0xff9fc0, 0xe2a39d, 5);
  add("hindbrain", geos.hindbrain, "brain", 0xffc37a, 0xd6ad84, 5);

  for (let h = 0; h < 2; h++) {
    const group = new THREE.Group(); group.visible = false; handScene.add(group);
    const mk = geo => { const m = new THREE.Mesh(geo, makeMat(0xd9f0ff, 0xe9e2cf)); m.material.uniforms.uOrtho.value = 1;
                        m.matrixAutoUpdate = false; m.frustumCulled = false; group.add(m); return m; };
    handRigs.push({ group, palm: mk(geos.hand_palm), bones: BONES.map(([a, b]) => mk(geos["hand_b_" + a + "_" + b])),
                    pts: null, seen: 0 });
  }
  applyStyle(); resize();
}

function eachMat(fn) {
  for (const k in meshes) fn(meshes[k].mesh.material, meshes[k]);
  for (const r of handRigs) { fn(r.palm.material, { layer: "hands" }); for (const b of r.bones) fn(b.material, { layer: "hands" }); }
}
function applyStyle() {
  if (!renderer) return;
  const solid = S.style === "solid";
  eachMat((m, info) => {
    if (info.fixedMode !== undefined) return;            // veil and outline keep their own look
    m.uniforms.uMode.value = solid ? 1 : 0;
    m.blending = solid ? THREE.NormalBlending : THREE.AdditiveBlending;
    m.forceSinglePass = !solid; m.depthTest = solid; m.depthWrite = solid; m.needsUpdate = true;
  });
}

function resize() {
  reflow=true;
  const r = stage.getBoundingClientRect();
  headSplit=0;for(const k in labelState)delete labelState[k];
  W = Math.max(2, Math.round(r.width)); H = Math.max(2, Math.round(r.height));
  if (renderer) {
    renderer.setPixelRatio(fastMode?Math.min(1,1050/W,850/H):Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); baseProj = cam.projectionMatrix.clone();
    ortho.right = W; ortho.top = H; ortho.updateProjectionMatrix();
  }
  for (const id of ["shade", "headLayer", "hud"]) { const c = $(id); c.width = W; c.height = H; }
}
new ResizeObserver(resize).observe(stage);

// ------------------------------ head tracking ------------------------------
const head = { found: false, pos: null, quat: null, scl: null, fitS: 1, fitX: 0, fitY: 0, jaw: 0, lms: null };
let tmpM, tmpP, tmpQ, tmpS, tmpV, fitM, corr;
function initMath() {
  tmpM = new THREE.Matrix4(); tmpP = new THREE.Vector3(); tmpQ = new THREE.Quaternion(); tmpS = new THREE.Vector3();
  tmpV = new THREE.Vector3(); fitM = new THREE.Matrix4(); corr = new THREE.Matrix4(); jawM = new THREE.Matrix4();
  head.pos = new THREE.Vector3(); head.quat = new THREE.Quaternion(); head.scl = new THREE.Vector3(1, 1, 1);
}
const FIT_IDS = Object.keys(META.fit).map(Number);

function updateHead(matrixData, lms, jawOpen) {
  tmpM.fromArray(matrixData);
  const e = tmpM.elements;                               // accept either memory layout
  if (Math.abs(e[12]) + Math.abs(e[13]) + Math.abs(e[14]) < 1e-6 && Math.abs(e[3]) + Math.abs(e[7]) + Math.abs(e[11]) > 1e-3) tmpM.transpose();
  tmpM.decompose(tmpP, tmpQ, tmpS);
  const freshHead=!head.found;
  if (!head.found) { head.pos.copy(tmpP); head.quat.copy(tmpQ); head.scl.copy(tmpS); head.fitS = 1; head.fitX = head.fitY = 0; }
  else { const follow=Math.min(1,.73+head.pos.distanceTo(tmpP)*.23); head.pos.lerp(tmpP, follow); head.quat.slerp(tmpQ, Math.min(1,.70+head.quat.angleTo(tmpQ)*3.2)); head.scl.lerp(tmpS, 0.5); }
  head.found = true; head.lms = lms;
  head.jaw += (jawOpen - head.jaw) * (freshHead?1:.81);
  tmpM.compose(head.pos, head.quat, head.scl);           // smoothed pose

  // Pin the model to the face on screen: compare where key face points land with where the tracker saw them.
  let pmx = 0, pmy = 0, qmx = 0, qmy = 0; const P = [], Q = [];
  for (const id of FIT_IDS) {
    tmpV.fromArray(META.fit[id]).applyMatrix4(tmpM).applyMatrix4(baseProj);
    const q = lms[id]; if (!q) continue;
    P.push([tmpV.x, tmpV.y]); Q.push([q.x * 2 - 1, 1 - q.y * 2]);
  }
  for (let i = 0; i < P.length; i++) { pmx += P[i][0]; pmy += P[i][1]; qmx += Q[i][0]; qmy += Q[i][1]; }
  if(P.length<3){head.found=false;return;}
  pmx /= P.length; pmy /= P.length; qmx /= P.length; qmy /= P.length;
  let num = 0, den = 0;
  for (let i = 0; i < P.length; i++) {
    const ax = P[i][0] - pmx, ay = P[i][1] - pmy;
    num += ax * (Q[i][0] - qmx) + ay * (Q[i][1] - qmy); den += ax * ax + ay * ay;
  }
  const s = Math.max(0.6, Math.min(1.6, den > 1e-9 ? num / den : 1));
  head.fitS += (s - head.fitS) * (freshHead?1:.52);
  head.fitX += (qmx - head.fitS * pmx - head.fitX) * (freshHead?1:.83);
  head.fitY += (qmy - head.fitS * pmy - head.fitY) * (freshHead?1:.83);
  corr.set(head.fitS, 0, 0, head.fitX,  0, head.fitS, 0, head.fitY,  0, 0, 1, 0,  0, 0, 0, 1);
// Pin to the outer and inner eye corners in this exact frame. Keep the 3D
  // pose for perspective, but correct residual translation, scale and roll
  // in pixel space so a widescreen camera cannot distort a rotation.
  const eyes=[[33,133],[362,263]].map(pair=>{
   let x=0,y=0,tx=0,ty=0;
   for(const i of pair){
    if(!lms[i])return null;
    tmpV.fromArray(META.fit[i]).applyMatrix4(tmpM).applyMatrix4(baseProj);
    x+=tmpV.x*W/4;y+=tmpV.y*H/4;
    tx+=(lms[i].x-.5)*W/2;ty+=(.5-lms[i].y)*H/2
   }
   return {x,y,tx,ty}
  });
  if(eyes[0]&&eyes[1]){
   const [a,b]=eyes,dx=b.x-a.x,dy=b.y-a.y,rx=b.tx-a.tx,ry=b.ty-a.ty;
   const span=Math.hypot(dx,dy),ratio=Math.hypot(rx,ry)/span;
   if(span>6&&ratio>.5&&ratio<1.75&&dx*rx+dy*ry>0){
    const roll=Math.min(.13,Math.max(-.13,Math.atan2(dx*ry-dy*rx,dx*rx+dy*ry)));
    const zoom=head.fitS+Math.max(-.07,Math.min(.07,(ratio-head.fitS)*.58));
    const c=Math.cos(roll)*zoom,r=Math.sin(roll)*zoom;
    const tx=(a.tx+b.tx-c*(a.x+b.x)+r*(a.y+b.y))/W,ty=(a.ty+b.ty-r*(a.x+b.x)-c*(a.y+b.y))/H;
    if(Number.isFinite(tx+ty)){
     head.fitX=tx;head.fitY=ty;
     corr.set(c,-r*H/W,0,tx,r*W/H,c,0,ty,0,0,1,0,0,0,0,1)
    }
   }
  }

  cam.projectionMatrix.copy(baseProj).premultiply(corr);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

  // the user's manual fit: overall size, per-axis stretch and position (local +x is your left, so the mirror view flips it)
  shapeFit(lms,freshHead);
  const sx=S.fs*S.fw*head.width,sy=S.fs*S.fh*head.height;
  fitM.makeScale(sx,sy,S.fs*S.fd).setPosition(-S.fx,S.fy+2.62*(1-sy),S.fz+3.55*(1-S.fs*S.fd));
  headGroup.matrix.copy(tmpM).multiply(fitM);
  headGroup.matrixWorldNeedsUpdate = true;          // we set the matrix by hand, so tell three.js it changed
  headGroup.visible = true;
  jawPivot.rotation.x = Math.min(1, Math.max(0, head.jaw)) * 0.36;
}

const clipState = { on: 0, x: 1, y: 0, w: 0 };
let jawM = null;
const XRAY_GAIN = { outline: 0.55, muscles: 0.5, cerebrum: 0.36, hindbrain: 0.6, eyes: 0.9 };
function applyLayers() {
  const reveal = S.reveal;
  let clipOn = 0, cx = 1, cy = 0, cz = 0, cw = 0;
  if (reveal === "left")   { clipOn = 1; cx = 1;  cy = 0; cw = (S.cut - 0.5) * 16; }      // your left = +x
  if (reveal === "right")  { clipOn = 1; cx = -1; cy = 0; cw = (S.cut - 0.5) * 16; }
  if (reveal === "top")    { clipOn = 1; cx = 0; cy = 1;  cw = -9 + (1 - S.cut) * 22; }
  if (reveal === "bottom") { clipOn = 1; cx = 0; cy = -1; cw = -(-9 + S.cut * 22); }
  clipState.on = clipOn; clipState.x = cx; clipState.y = cy; clipState.w = cw;
  jawPivot.updateMatrix(); meshes.jaw.mesh.updateMatrix();
  jawM.copy(jawPivot.matrix).multiply(meshes.jaw.mesh.matrix);
  const heavy = (S.skull ? 1 : 0) + (S.brain ? 1 : 0) + (S.muscles ? 1 : 0);
  const share = (source==="demo"?1.29:.89) / (0.4 + 0.6 * Math.max(1, heavy));        // several glowing layers at once would wash out to white
  for (const k in meshes) {
    const { mesh, layer } = meshes[k], u = mesh.material.uniforms;
    mesh.visible = layer === "veil" ? (S.skull||S.brain||S.muscles||S.eyes) : layer === "outline" ? (source === "demo" && S.outline) : !!S[layer];
    // x-ray light adds up, so layers with many overlapping surfaces get a lower share
    u.uGain.value = (S.style === "solid" && k !== "outline") ? Math.min(1.25, 0.6 + 0.4 * S.bright) : S.bright * (XRAY_GAIN[k] || 1) * (layer === "outline" ? 1 : share);
    u.uOpacity.value = layer === "veil" ? 1 - Math.sqrt(S.real) : 1;
    u.uClipOn.value = clipOn; u.uClip.value.set(cx, cy, cz, cw);
    u.uFeather.value = S.feather * 0.75; u.uCutSoft.value = S.feather * 5;   // outline softness, and up to 5 cm of fade at a cut
    if (k === "jaw") u.uToHead.value.copy(jawPivot.matrix).multiply(mesh.matrix); else u.uToHead.value.identity();
  }
}

// ------------------------------ hands ------------------------------
let vA, vB, vC, e1, e2, e3, hm;
function initHandMath() {
  lp = new THREE.Vector3(); ln = new THREE.Vector3(); lc = new THREE.Vector3();
  vA = new THREE.Vector3(); vB = new THREE.Vector3(); vC = new THREE.Vector3();
  e1 = new THREE.Vector3(); e2 = new THREE.Vector3(); e3 = new THREE.Vector3(); hm = new THREE.Matrix4();
}
function updateHand(rig, lms, isRight) {
  // tracker coordinates -> stage pixels, with depth scaled like x (closer to the camera = larger z)
  if (!rig.pts) rig.pts = lms.map(() => new THREE.Vector3());
  const fresh = !rig.group.visible;
  lms.forEach((p, i) => { tmpV.set(p.x * W, (1 - p.y) * H, -p.z * W); if (fresh) rig.pts[i].copy(tmpV); else rig.pts[i].lerp(tmpV, Math.min(1,.82+rig.pts[i].distanceTo(tmpV)/95)); });
  const P = rig.pts, sign = isRight ? 1 : -1;
  // palm block (wrist bones + the four finger metacarpals) follows wrist, index knuckle and little-finger knuckle
  e1.subVectors(P[5], P[0]); e2.subVectors(P[17], P[0]);
  e3.crossVectors(e1, e2).normalize().multiplyScalar(sign * Math.sqrt(e1.length() * e2.length()));
  rig.palm.matrix.makeBasis(e1, e2, e3).setPosition(P[0]);
  rig.palm.matrixWorldNeedsUpdate = true;
  // every finger bone spans two tracked joints; its roll comes from the line across the knuckles
  vC.subVectors(P[17], P[5]).normalize();
  BONES.forEach(([a, b], i) => {
    vA.subVectors(P[b], P[a]);
    let len = vA.length(); if (len < 1e-6) len = 1e-6;
    vA.divideScalar(len);
    vB.copy(vC).addScaledVector(vA, -vC.dot(vA));
    if (vB.lengthSq() < 1e-6) vB.set(1, 0, 0); vB.normalize();
    e3.crossVectors(vA, vB).multiplyScalar(sign);
    const L = len * (b % 4 === 0 ? 0.8 : 1);              // fingertip points sit past the end of the bone
    hm.makeBasis(e1.copy(vA).multiplyScalar(L), e2.copy(vB).multiplyScalar(L), e3.multiplyScalar(L)).setPosition(P[a]);
    rig.bones[i].matrix.copy(hm);
    rig.bones[i].matrixWorldNeedsUpdate = true;
  });
  rig.group.visible = true;
}

// the dark "veil" that hides the real hand so the bones read clearly (drawn on the 2D layer under the 3D one)
function drawHandVeil(g, lms, alpha) {
  const px = i => lms[i].x * W, py = i => lms[i].y * H;
  const d = Math.hypot(px(5) - px(17), py(5) - py(17)) || 1;
  g.fillStyle = g.strokeStyle = "rgba(4,7,13," + alpha.toFixed(3) + ")";
  g.lineJoin = g.lineCap = "round";
  const path = new Path2D();
  [0, 1, 2, 5, 9, 13, 17].forEach((i, k) => k ? path.lineTo(px(i), py(i)) : path.moveTo(px(i), py(i)));
  path.closePath();
  const fingers = new Path2D();
  for (const c of [[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20]])
    c.forEach((i, k) => k ? fingers.lineTo(px(i), py(i)) : fingers.moveTo(px(i), py(i)));
  // draw opaque on a scratch canvas first so overlapping strokes do not darken twice
  const sc = drawHandVeil.sc || (drawHandVeil.sc = document.createElement("canvas"));
  if (sc.width !== W || sc.height !== H) { sc.width = W; sc.height = H; }
  const s = sc.getContext("2d");
  s.clearRect(0, 0, W, H); s.fillStyle = s.strokeStyle = "#04070d"; s.lineJoin = s.lineCap = "round";
  s.lineWidth = d * 0.34; s.fill(path); s.stroke(path); s.lineWidth = d * 0.36; s.stroke(fingers);
  const blur = fastMode?0:S.feather * d * 0.22;                     // soften the hand's dark outline by the same setting
  g.filter = blur > 0.5 ? "blur(" + blur.toFixed(1) + "px)" : "none";
  g.globalAlpha = alpha; g.drawImage(sc, 0, 0); g.globalAlpha = 1; g.filter = "none";
}

// ------------------------------ labels ------------------------------
const LABEL_COLOR = { skull: "#d9f0ff", brain: "#ffc2d6", muscles: "#ffb3aa", eyes: "#fff3a8", hands: "#d9f0ff" };
const HEAD_C = [0, 3.2, -4.8];                    // rough centre of the head, in head coordinates (cm)
const labelState = {};                            // text -> { side, y } so labels glide instead of jumping
let lp, ln, lc;
function toScreen(v) {                            // head/view-space point -> heads-up layer pixels (mirrored like the picture)
  lc.copy(v).applyMatrix4(cam.projectionMatrix);
  return { x: W - (lc.x + 1) / 2 * W, y: (1 - lc.y) / 2 * H };
}
function collectHeadLabels(lens) {
  const out = [], solid = S.style === "solid", M = headGroup.matrix;
  for (const L of META.labels) {
    if (!S[L.layer]) continue;
    if (solid && S.muscles && (L.layer === "skull" || L.layer === "brain")) continue;   // hidden under the muscles
    if (solid && S.skull && L.layer === "brain") continue;                               // hidden inside the skull
    let best = null;
    for (const p of L.pts) {
      lp.fromArray(p); if (L.jaw) lp.applyMatrix4(jawM);
      if (clipState.on && clipState.x * lp.x + clipState.y * lp.y < clipState.w) continue;   // cut away
      ln.set(lp.x - HEAD_C[0], lp.y - HEAD_C[1], lp.z - HEAD_C[2]).transformDirection(M);
      lp.applyMatrix4(M);
      const facing = -(ln.x * lp.x + ln.y * lp.y + ln.z * lp.z) / (lp.length() || 1);
      if (solid && facing < 0.12) continue;                                                // on the far side
      const s = toScreen(lp);
      if (lens && Math.hypot(s.x - lens.x, s.y - lens.y) > lens.r) continue;
      if (!best || facing > best.facing) best = { text: L.t, color: LABEL_COLOR[L.layer], ax: s.x, ay: s.y, facing };
    }
    if (best) out.push(best);
  }
  return out;
}
function drawLabels(g,lens){
 ++frameNo;
 const thin=W<610,sz=thin?Math.max(9,Math.min(11,W/39)):Math.min(13,W/81+1),gap=Math.ceil(sz*1.6);
 let hX=W/2,items=[];
 if(head.found&&headGroup.visible){
  lp.fromArray(HEAD_C).applyMatrix4(headGroup.matrix);hX=toScreen(lp).x;
  items=collectHeadLabels(lens).filter(it=>it.ax>0&&it.ay>0&&it.ax<W&&it.ay<H);
  let mid=items.map(it=>it.ax).sort((a,b)=>a-b);
  const split=mid.length?(hX+mid[mid.length>>1])*.5:hX;
  headSplit=headSplit?headSplit*.7+split*.3:split;
 }
 if(S.hands)handRigs.forEach((r,i)=>{
  if(!r.group.visible||!r.pts)return;
  const P=r.pts;
  for(const [text,a,b,k] of [['Distal phalanx',11,12,.5],['Middle phalanx',10,11,.5],['Proximal phalanx',9,10,.5],['Metacarpal',0,9,.62],['Carpals',0,9,.1]]){
   const ax=W-P[a].x-(P[b].x-P[a].x)*k,ay=H-P[a].y-(P[b].y-P[a].y)*k;
   items.push({text,ax,ay,color:'#b5f4e5',hand:i+1})
  }
 });
 const groups=[[],[],[],[]];
 const separate=!thin && head.found;
 const handSide=[0,1].map(s=>items.some(it=>it.hand&&(it.ax<W/2?0:1)===s));
 for(const it of items){
  if(it.ax<0||it.ax>W||it.ay<0||it.ay>H)continue;
  it.text=it.text.split(' (')[0];const st=labelState[(it.hand||0)+it.text]??={};
  const split=it.hand?W/2:(headSplit||W/2);
  if(st.side==null||Math.abs(it.ax-split)>W*.04)st.side=it.ax<split?0:1;
  st.y=st.seen===frameNo-1?st.y*.55+it.ay*.45:it.ay;st.seen=frameNo;it.y=st.y;
  if(thin&&!['Carpals','Metacarpal','Distal phalanx','Frontal lobe','Eyeball','Frontal bone','Parietal bone','Cerebellum','Occipital lobe','Mandible','Masseter','Maxilla','Nasalis','Temporal lobe'].includes(it.text))continue;
  groups[st.side+(it.hand&&separate?2:0)].push(it);
 }
 g.save();g.font='500 '+sz+'px "Segoe UI",sans-serif';g.textBaseline='middle';g.lineJoin='round';
 for(const group of [0,1,2,3]){
  const side=group%2,inner=group<2&&handSide[side]&&separate&&((!side&&hX>.47*W)||(side&&hX<.53*W));
  const cap=Math.max(1,Math.floor((H-22)/gap)),arr=groups[group].sort((a,b)=>a.y-b.y);
  const n=Math.min(cap,arr.length),list=Array.from({length:n},(_,i)=>arr[Math.floor(i*arr.length/n)]);
  const shift=list.reduce((sum,it,i)=>sum+it.y-i*gap,0)/Math.max(1,n);
  let last=9-gap;for(const [i,it] of list.entries()){it.ty=Math.max(.45*it.y+.55*(shift+i*gap),last+gap);last=it.ty}
  last=H-10+gap;for(let i=n-1;i>=0;i--){const it=list[i];it.ty=Math.min(last-gap,it.ty);last=it.ty}
  for(const it of list){
   const maxWidth=W*(thin?.20:inner?.128:.154),tw=Math.min(maxWidth,g.measureText(it.text).width),
     tx=inner?(side?hX+.156*W+tw:hX-.156*W-tw):side?W-9:9,
     end=side?tx-tw-5:tx+tw+5;
   g.strokeStyle=it.color;g.lineWidth=.85;g.globalAlpha=.52;g.beginPath();g.moveTo(it.ax,it.ay);g.lineTo(end+(it.ax-end)*.27,it.ty);g.lineTo(end,it.ty);g.stroke();
   g.globalAlpha=.98;g.fillStyle=it.color;g.beginPath();g.arc(it.ax,it.ay,1.75,0,6.29);g.fill();
   g.textAlign=side?'right':'left';g.strokeStyle='rgba(4,10,15,.85)';g.lineWidth=3;g.strokeText(it.text,tx,it.ty,maxWidth);g.fillText(it.text,tx,it.ty,maxWidth)
  }
 }
 g.restore()
}
let frameNo=0,headSplit=0;
let frames=0,fps=0,fpsAt=0,dataAt=0;

const FACE_OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
const BODY_BONES=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[28,30],[30,32]];
function faceContourPath(g,lms,mirrored=false,scale=1){
 const pts=FACE_OVAL.map(i=>lms?.[i]).filter(p=>p&&Number.isFinite(p.x+p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1);
 if(pts.length<32)return false;
 const mx=pts.reduce((s,p)=>s+p.x,0)/pts.length,my=pts.reduce((s,p)=>s+p.y,0)/pts.length;
 g.beginPath();pts.forEach((p,i)=>{const x=(mirrored?1-(mx+(p.x-mx)*scale):mx+(p.x-mx)*scale)*W,y=(my+(p.y-my)*scale)*H;i?g.lineTo(x,y):g.moveTo(x,y)});g.closePath();return true
}
function drawBodyGuide(g,pose){
 if(!S.body||source==='demo'||!pose)return;
 const usable=p=>p&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&(p.visibility??1)>.55;
 const xy=p=>({x:(1-p.x)*W,y:p.y*H});
 function bones(color,width){
  g.beginPath();for(const [a,b] of BODY_BONES){if(!usable(pose[a])||!usable(pose[b]))continue;const p=xy(pose[a]),q=xy(pose[b]);g.moveTo(p.x,p.y);g.lineTo(q.x,q.y)}
  g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.stroke()
 }
 bones('rgba(6,29,42,.88)',12);bones('rgba(230,249,244,.83)',7);bones('rgba(77,205,221,.75)',1.2);
 if([11,12,23,24].every(i=>usable(pose[i]))){
  const s=[xy(pose[11]),xy(pose[12])],h=[xy(pose[23]),xy(pose[24])],cx=(s[0].x+s[1].x)/2,top=(s[0].y+s[1].y)/2,bottom=(h[0].y+h[1].y)/2,reach=Math.abs(s[0].x-s[1].x)*.46;
  if(bottom>top&&reach>8){
   for(const [color,width] of [['rgba(6,29,42,.88)',7],['rgba(230,249,244,.88)',3.5]]){
    g.beginPath();g.moveTo(cx,top+5);g.lineTo(cx,top+(bottom-top)*.64);
    for(let i=0;i<5;i++){const y=top+(bottom-top)*(.18+i*.1),r=reach*(.9-i*.055);for(const side of [-1,1]){g.moveTo(cx,y);g.bezierCurveTo(cx+side*r*.3,y+8,cx+side*r*.8,y+12,cx+side*r,y-3)}}
    g.moveTo(h[0].x,h[0].y);g.quadraticCurveTo(cx,bottom+(bottom-top)*.15,h[1].x,h[1].y);g.strokeStyle=color;g.lineWidth=width;g.stroke()
   }
  }
 }
}
function renderFrame(now, faceLms, hands, sides) {
  // hands
  const sg = $("shade").getContext("2d"); sg.clearRect(0, 0, W, H);
  handRigs.forEach((rig, i) => {
    const lms = hands[i];
    if (lms && S.hands) {
      updateHand(rig, lms, sides[i]);
      if(source!=="demo"&&S.real<.99)drawHandVeil(sg,lms,(1-S.real)*.8);
      for (const m of [rig.palm, ...rig.bones]) { m.material.uniforms.uGain.value = S.style === "solid" ? Math.min(1.25, 0.6 + 0.4 * S.bright) : S.bright * (source==="demo"?1.8:1.53);
                                                 m.material.uniforms.uFeather.value = S.feather * 0.75; }
    } else rig.group.visible = false;
  });
  if (!head.found) headGroup.visible = false;
  applyLayers();

  // x-ray lens: a round window; outside it you see the plain camera picture
  let lens = null;
  if (S.reveal === "lens") {
    const rad = (0.07 + 0.38 * S.cut) * W;
    let cx, cy;                                              // in the canvas's own (unmirrored) pixel space

    const aim=manual&&(source==="demo"||now-lastMove<1400||!hands[0])?manual:
      source==="demo"?{x:.42+.095*Math.sin(simTime*.75),y:.46}:hands[0]?.[8]||faceLms?.[1]||{x:.5,y:.5};
    if(!lensPos||manual===aim)lensPos={x:aim.x,y:aim.y};
    else{lensPos.x+=(aim.x-lensPos.x)*.92;lensPos.y+=(aim.y-lensPos.y)*.92}
    cx=lensPos.x*W;cy=lensPos.y*H;
    lens = { x: W - cx, y: cy, r: rad };
  }

  // Clip only the cranium pass. Finger bones and their shadows must remain
  // visible beyond the circle, including the hand that steers it.
  const surface=soft?$("cpu"):$("gl");
  const ratio=surface.width/W;
  for(const info of Object.values(meshes)){
    const target=info.mesh.material.uniforms.uLens.value;
    if(lens)target.set((W-lens.x)*ratio,(H-lens.y)*ratio,lens.r*ratio,Math.max(1,lens.r*ratio*S.feather*.65));
    else target.set(0,0,0,0)
  }
  renderer.clear();
  renderer.render(headScene, cam);
  const headCanvas=$('headLayer'),hg=headCanvas.getContext('2d');
  hg.clearRect(0,0,W,H);
  if(source==='demo'||faceLms?.length>=455){
   hg.save();
   const outlined=source==='demo'||faceContourPath(hg,faceLms,false,1.025);
   if(source!=='demo'&&outlined)hg.clip();
   if(outlined)hg.drawImage(surface,0,0,W,H);
   hg.restore()
  }
  renderer.clear();
  renderer.render(handScene, ortho);

  // heads-up layer: lens ring, and the tracking points when switched on
  const g = $("hud").getContext("2d"); g.clearRect(0, 0, W, H);
  if (lens) { g.strokeStyle = "rgba(127,209,255,.8)"; g.lineWidth = 1; g.beginPath(); g.arc(lens.x, lens.y, lens.r, 0, 6.3); g.stroke(); }
  drawBodyGuide(g,bodyPoints);
  if(source!=='demo'&&S.outline&&S.reveal==='whole'&&faceContourPath(g,faceLms,true)){
   g.strokeStyle='rgba(133,231,255,.88)';g.lineWidth=2;g.shadowColor='#6ed5ff';g.shadowBlur=8;g.stroke();g.shadowBlur=0
  }
  drawEyes(g,faceLms,lens);
  if (S.labels) drawLabels(g, lens);
  if (S.showdata) {
    if (faceLms) { g.fillStyle = "rgba(127,255,170,.85)"; for (const p of faceLms) g.fillRect((1 - p.x) * W - 1, p.y * H - 1, 2, 2); }
    g.strokeStyle = "rgba(255,183,3,.9)"; g.fillStyle = "#ffb703"; g.lineWidth = 1.5;
    for (const lms of hands) {
      for (const c of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]) {
        g.beginPath(); c.forEach((i, k) => { const x = (1 - lms[i].x) * W, y = lms[i].y * H; if(k)g.lineTo(x, y);else g.moveTo(x, y); }); g.stroke();
      }
      for (const p of lms) { g.beginPath(); g.arc((1 - p.x) * W, p.y * H, 3, 0, 6.3); g.fill(); }
    }
    if (now - dataAt > 120) {
      dataAt = now;
      const pad = k => (k + "                  ").slice(0, 18), rows = [];
      if (head.found) {
        const eu = new THREE.Euler().setFromQuaternion(head.quat, "YXZ"), deg = r => (r * 57.2958).toFixed(0) + "°";
        rows.push(["face", (source==="demo"?"simulated, ":"tracked, ") + (faceLms ? faceLms.length : 0) + " points"],

                  ["turn / nod / tilt", deg(eu.y) + " / " + deg(eu.x) + " / " + deg(eu.z)],
                  ["jaw open", head.jaw.toFixed(2)],
                  ["screen fit", "scale " + head.fitS.toFixed(3) + ", shift " + head.fitX.toFixed(3) + ", " + head.fitY.toFixed(3)]);
      } else rows.push(["face", "not found"]);
      rows.push(["hand engine", handTracker?.background?"worker":handTracker?"local":"off"],["hands", hands.length ? hands.map((h, i) => sides[i] ? "right" : "left").join(" + ") : "none"]);
      if (hands[0]) rows.push(["index fingertip", (1 - hands[0][8].x).toFixed(2) + ", " + hands[0][8].y.toFixed(2)]);
      rows.push(["layers", LAYERS.filter(k => S[k]).join(", ") || "none"], ["speed", fps + " frames/s"]);
      $("data").textContent = rows.map(r => pad(r[0]) + r[1]).join("\n");
    }
  }
  frames++;
  if (now - fpsAt >= 1000) { fps = Math.round(frames * 1000 / (now - fpsAt)); frames = 0; fpsAt = now; }
}


let lastStatus=-Infinity;
let nonce=0,faceTracker=null,handTracker=null,poseTracker=null,bodyPoints=null,stream=null,objectURL=null,handCount=0,missingAt=0;
let lastTime=-1,lastDraw=-Infinity,lastHands=-Infinity,lastFace=-Infinity,retained=[],sides=[],points=null,simTime=0,prior=0;
let handIssue='',bodyIssue='',lastBody=-Infinity,tracking=false,session,firstVideo=0,firstTick=0;
let frameTicket=null,decoded=false;
function scheduleFrame(id){
 if(id!==nonce||!video.requestVideoFrameCallback)return;
 frameTicket=video.requestVideoFrameCallback(()=>{
  if(id!==nonce)return;
  decoded=true;
  scheduleFrame(id)
 })
}
const api=navigator.mediaDevices;
const screenFrame=$('frame'),paint=screenFrame.getContext('2d',{alpha:false});
const inference=document.createElement('canvas'),small=inference.getContext('2d',{alpha:false});
function snap(){
 const w=video.videoWidth,h=video.videoHeight;
 if(!w||!h)return false;
 const q=Math.min(1,(fastMode?1024:1440)/Math.max(w,h)),p=Math.min(1,(fastMode?640:896)/Math.max(w,h));
 if(inference.width!==Math.round(w*p)||screenFrame.width!==Math.round(w*q)||screenFrame.height!==Math.round(h*q)){
  screenFrame.width=Math.round(w*q);screenFrame.height=Math.round(h*q);
  inference.width=Math.round(w*p);inference.height=Math.round(h*p);
  adjust()
 }
 paint.drawImage(video,0,0,screenFrame.width,screenFrame.height);
 small.drawImage(video,0,0,inference.width,inference.height);
 screenFrame.hidden=false;
 return true
}
const roots=['https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14','https://unpkg.com/@mediapipe/tasks-vision@0.10.14'];
const modelBase='https://storage.googleapis.com/mediapipe-models/';
function guard(id){if(id!==nonce)throw new Error('Session ended')}
function within(task,ms,msg,late){
 return new Promise((ok,bad)=>{
  let over=false;
  const timer=setTimeout(()=>{over=true;bad(new Error(msg))},ms);
  Promise.resolve(task).then(x=>{clearTimeout(timer);if(over)late?.(x);else ok(x)},e=>{clearTimeout(timer);bad(e)})
 })
}
async function model(kind,id){
 const n=kind+'_landmarker',url=modelBase+n+'/'+n+'/float16/1/'+n+'.task';
 const r=await fetch(url,{signal:session.signal,credentials:'omit',cache:'force-cache'});
 if(!r.ok)throw Error('Could not load '+kind+' model ('+r.status+').');
 const data=new Uint8Array(await r.arrayBuffer());guard(id);
 if(data.length<100000)throw Error('Incomplete '+kind+' model.');
 return data;
}
function closeTask(x){try{x?.close()}catch{}}
async function loadPose(id){
 const {FilesetResolver,PoseLandmarker}=await import('@mediapipe/tasks-vision');guard(id);
 const base=import.meta.env.BASE_URL+'models/ar/';
 const files=await FilesetResolver.forVisionTasks(base+'wasm');guard(id);
 const pose=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:base+'pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55});
 if(id!==nonce){pose.close();guard(id)}poseTracker=pose;bodyIssue=''
}
function sampleBody(now){
 if(!S.body||!poseTracker||source==='demo'||now-lastBody<85)return;
 lastBody=now;
 try{bodyPoints=poseTracker.detectForVideo(inference,now).landmarks?.[0]||null}
 catch{closeTask(poseTracker);poseTracker=null;bodyPoints=null;bodyIssue='Body tracking stopped. Restart the camera to retry.';warn(bodyIssue)}
}
async function tracker(kind,id,noWorker=false){
 const data=await within(model(kind,id),40000,'The '+kind+' model download timed out. Check your connection.');
 if(kind==='hand'&&!noWorker&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'){
  try{return await handWorker(data,id)}catch{guard(id)}
 }
 let last;
 for(const root of roots){
  guard(id);
  try{
   const vision=await within(import(root+'/vision_bundle.mjs'),18000,'Tracker library timed out.');
   guard(id);
   const files=await vision.FilesetResolver.forVisionTasks(root+'/wasm');
   guard(id);
   const face=kind==='face',cls=face?vision.FaceLandmarker:vision.HandLandmarker;
   const opts=face?{numFaces:1,minFaceDetectionConfidence:.43,minFacePresenceConfidence:.44,minTrackingConfidence:.43,outputFacialTransformationMatrixes:true,outputFaceBlendshapes:true}:handSettings;
   for(const delegate of (soft?['CPU']:['GPU','CPU'])){
    guard(id);
    try{
     const out=await within(cls.createFromOptions(files,{...opts,runningMode:'VIDEO',baseOptions:{modelAssetBuffer:data.slice(),delegate}}),23000,'Tracker initialization timed out.',closeTask);
     if(id!==nonce){closeTask(out);guard(id)}
     return out;
    }catch(e){last=e;guard(id)}
   }
  }catch(e){last=e;guard(id)}
 }
 throw last||Error('Could not start tracking.')
}
function release(str){str?.getTracks().forEach(t=>{t.onended=null;t.stop()})}
function clearTracking(){
 head.found=false;head.jaw=0;head.lms=null;headSplit=0;
 for(const rig of handRigs){rig.group.visible=false;rig.pts=null}
 for(const k in labelState)delete labelState[k];
 manual=lensPos=null;frames=fps=0;fpsAt=performance.now();missingAt=0;handCount=0;points=null;retained=[];sides=[];
 previousHands=[];handStamp=-Infinity;bodyPoints=null;lastBody=-Infinity;
 lastTime=-1;lastFace=lastDraw=lastHands=-Infinity;reflow=true;
}
function stateUI(){
 const demo=source==='demo';
 $('L_body').disabled=demo;
 $('start').hidden=!demo;$('stop').hidden=demo;$('stop').textContent=source==='clip'?'Close video':stream?'Stop camera':'Cancel';
 $('mode').textContent=demo?'DEMO':source==='clip'?'LOCAL VIDEO':stream?'CAMERA ON':'CONNECTING';
 $('mode').classList.toggle('live',!demo&&!!stream);
 $('pause').hidden=!demo;$('clip').disabled=!demo;$('device').disabled=source==='clip'||(!demo&&!loaded);
 $('start').disabled=false;syncUI()
}
function endSource(message='',bad=false){
 if(frameTicket!=null)video.cancelVideoFrameCallback?.(frameTicket);
 frameTicket=null;decoded=false;
 ++nonce;session?.abort();session=null;video.onended=video.onerror=video.onresize=null;
 release(stream);stream=null;video.pause();video.srcObject=null;video.removeAttribute('src');video.load();video.hidden=true;
 screenFrame.hidden=true;screenFrame.width=1;inference.width=1;
 if(objectURL)URL.revokeObjectURL(objectURL);objectURL=null;
 closeTask(faceTracker);closeTask(handTracker);closeTask(poseTracker);faceTracker=handTracker=poseTracker=null;
 loaded=tracking=false;handIssue=bodyIssue='';source='demo';stage.style.removeProperty('--ar');clearTracking();
 $('L_hands').disabled=false;warn();stateUI();resize();hint();if(message)notify(message,bad)
}
async function cameras(){
 if(!api?.enumerateDevices)return [];
 try{
  const devices=(await api.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId);
  let current=stream?.getVideoTracks()[0]?.getSettings?.().deviceId||userCam;
  $('device').replaceChildren(new Option('Default camera',''));
  devices.forEach((d,i)=>$('device').add(new Option(d.label||'Camera '+(i+1),d.deviceId)));
  if(devices.some(x=>x.deviceId===current))$('device').value=current;
  else if(!stream)userCam='';
  return devices;
 }catch{return []}
}
async function acquire(id){
 if(!api?.getUserMedia)throw Error('Camera access is unavailable here. Open the downloaded file in Chrome or Edge, or use Open video.');
 const pick=userCam;
 const constraints=pick?{deviceId:{exact:pick}}:{facingMode:{ideal:'user'}};
 const req=async video=>{
  const s=await api.getUserMedia({video,audio:false});
  if(id!==nonce){release(s);guard(id)}
  return s
 };
 let s;
 try{s=await req({...constraints,width:{ideal:fastMode?960:1280},height:{ideal:fastMode?540:720},frameRate:{ideal:30}})}
 catch(err){
  guard(id);
  if(err.name==='OverconstrainedError'||err.name==='NotReadableError')s=await req(pick?constraints:true);
  else throw err
 }
 return s
}
function adjust(){
 if(source==='demo'||!video.videoWidth||!video.videoHeight)return;
 stage.style.setProperty('--ar',String(video.videoWidth/video.videoHeight));resize();reflow=true;
}
const camErrors={NotAllowedError:'Camera permission was denied. Allow the camera for this page in your browser and check Windows camera privacy settings.',
 SecurityError:'Camera access is blocked in this window. Open the downloaded file directly in Chrome or Edge.',
 NotFoundError:'No camera was found. Check the camera switch or use Open video.',
 OverconstrainedError:'That camera is unavailable. Select a different camera and try again.',
 NotReadableError:'Windows could not open this camera. Close Camera, Meet or Teams, check the privacy shutter, then select Integrated Camera.',
 AbortError:'The camera stopped. Check your device and try again.'};
async function startSource(file=null){
 endSource();const id=nonce;session=new AbortController();source=file?'clip':'camera';stateUI();
 for(const k of ['gl','cpu','shade','headLayer','hud'])$(k).style.visibility='hidden';
 $('faceState').textContent='Face · waiting';$('handState').textContent='Hands · waiting';$('bodyState').textContent='Body · waiting';$('fps').textContent='— fps';
 $('faceState').className=$('handState').className=$('bodyState').className='indicator';$('data').textContent='Waiting for tracking';
 let phase='input';
 try{
  if(file){
   objectURL=URL.createObjectURL(file);video.src=objectURL;video.loop=true;notify('Opening video locally…');
  }else{
   notify('Allow camera access in the browser. The microphone stays off.');
   const s=await acquire(id);if(id!==nonce){release(s);return}
   stream=s;video.srcObject=stream;
   const track=stream.getVideoTracks()[0];track.onended=()=>{if(id===nonce)endSource('Camera disconnected. Reconnect it or choose a different camera.',true)};
   stateUI();cameras()
  }
  video.onerror=()=>{if(id===nonce)endSource(file?'This clip could not play. Try an MP4 video with H.264.':'Camera video failed. Try another device.',true)};
  video.onresize=adjust;video.muted=true;
  await within(video.play(),15000,'No frames arrived. Check the camera shutter or try another source.');guard(id);
  video.hidden=false;adjust();if(file)video.pause();
  phase='model';notify('Loading face tracking… The first download may take a moment.');
  const face=await tracker('face',id);if(id!==nonce){closeTask(face);return}faceTracker=face;
  if(file){video.currentTime=0;await video.play();guard(id)}
  loaded=tracking=decoded=true;scheduleFrame(id);firstTick=performance.now();firstVideo=video.currentTime;stateUI();notify('Face tracking ready. Loading hand tracking…');
  for(const k of ['gl','cpu','shade','headLayer','hud'])$(k).style.visibility='';
  try{
   const hands=await tracker('hand',id);if(id!==nonce){closeTask(hands);return}
   handTracker=hands;hint()
  }catch{
   guard(id);handIssue='Hand tracking could not load. Use the pointer for the lens. Stop and restart to retry.';
   $('L_hands').disabled=true;warn(handIssue);hint()
  }
  try{notify('Face and hand tracking ready. Loading body bones…');await loadPose(id);guard(id);hint()}
  catch{guard(id);bodyIssue='Body tracking could not load. Face and hands remain available.';warn(bodyIssue);hint()}
 }catch(e){
  if(id!==nonce)return;
  let msg=phase==='input'?(file?'Could not play this video. Try a local H.264 MP4.':camErrors[e.name]||e.message):
    'Face tracking failed to load. Check access to Google model storage and jsDelivr, then retry. '+e.message;
  endSource(msg,true);cameras()
 }
}
$('start').onclick=()=>startSource();
$('stop').onclick=()=>endSource(source==='clip'?'Video closed. Demo is active.':'Camera stopped. Demo is active.');
$('device').onchange=()=>{userCam=$('device').value;if(source==='camera')startSource()};
$('clip').onclick=()=>$('file').click();
$('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)startSource(f)};
$('pause').onclick=()=>{paused=!paused;syncUI()};
api?.addEventListener?.('devicechange',cameras);
window.addEventListener('message',e=>{
 if(e.origin===location.origin&&e.source===window.parent&&e.data==='pseutient:stop'&&source!=='demo')endSource()
});
document.addEventListener?.('visibilitychange',()=>{firstTick=performance.now();decoded=true});
window.addEventListener('pagehide',()=>{if(source!=='demo')endSource()});
function updateStatus(){
 const clock=performance.now();if(clock-lastStatus<175&&!reflow)return;lastStatus=clock;
 const active=source!=='demo';
 $('faceState').textContent=active?(head.found?'Face tracked':'Find face'):'Head model';
 $('faceState').classList.toggle('active',active&&head.found);
 $('handState').textContent=active?(handIssue?'Hands off':!handTracker?'Hands loading':handCount===1?'1 hand':handCount+' hands'):'Hand model';
 $('handState').classList.toggle('active',active&&!!handCount);
 $('bodyState').textContent=active?(bodyIssue?'Body off':!poseTracker?'Body loading':bodyPoints?'Body tracked':'Find body'):'Body · live only';
 $('bodyState').classList.toggle('active',active&&!!bodyPoints);
 $('fps').textContent=(soft?'CPU · ':'')+(fps?fps+' fps':'— fps')
}
function simulate(now){
 if(!paused)simTime+=Math.min(.1,(now-prior)/1000);
 const t=simTime,m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.04+.062*Math.sin(t*.8),.31*Math.sin(t*.66+.3),.024,'YXZ'));
 const size=W/H,dist=35*Math.max(1,1.37/size);
 m.setPosition(-.132*size*dist*1.225,-1.35,-dist);
 let lms=[];
 for(const id of FIT_IDS){const v=new THREE.Vector3().fromArray(META.fit[id]).applyMatrix4(m).applyMatrix4(baseProj);
  lms[id]={x:(v.x+1)/2,y:(1-v.y)/2,z:0}}
 updateHead(m.elements,lms,.035+.215*(1+Math.sin(t*1.65-.8)));
 const base=META.demoHand,ref=base[9],a=.28+.15*Math.sin(t*.7),ca=Math.cos(a),sa=Math.sin(a);
 const hand=base.map(p=>{
  let k=.00285*Math.min(1,size/1.52),dx=(p[0]-ref[0])*k,dy=(p[2]-ref[2])*k;
  return {x:.774+(dx*ca+dy*sa)/size,y:.55+.025*Math.sin(t)+(dy*ca-dx*sa),z:(p[1]-ref[1])*k/size}
 });
 renderFrame(now,FIT_IDS.map(id=>lms[id]),[hand],[true])
}
function live(now){
 if(video.readyState<2||(frameTicket!=null?!decoded:video.currentTime===lastTime)){
  if(now-firstTick>8000&&(frameTicket!=null||video.currentTime===firstVideo))throw Error('No new frames arrived. Check the webcam or try a video.');
  if(!reflow)return false;
 }else{
  decoded=false;firstTick=now;firstVideo=video.currentTime;lastTime=video.currentTime;
  if(!snap())return false;
  sampleBody(now);
  if(handTracker?.background)sampleHands(now);
  const f=faceTracker.detectForVideo(inference,now);
  if(!handTracker?.background)sampleHands(now);
  const p=f.faceLandmarks?.[0],mat=f.facialTransformationMatrixes?.[0]?.data;
  if(p?.length>=455&&mat&&mat.length===16&&mat.every(Number.isFinite)){
   points=p;missingAt=0;const jaw=f.faceBlendshapes?.[0]?.categories?.find(x=>x.categoryName==='jawOpen')?.score??0;
   updateHead(mat,p,jaw);lastFace=now;
  }else{
   points=null;if(!missingAt)missingAt=now;
   if(now-lastFace>85)head.found=false;
  }
  handCount=handsAt(now).length;
  if(now-missingAt>1800&&missingAt)warn('No face detected. Check the shutter and lighting, or choose Integrated Camera. '+handIssue);
  else if($("warning").textContent!==handIssue)warn(handIssue)
 }
 renderFrame(now,points,handsAt(now),sides)
}
function draw(now){
 if(source!=='demo'&&!tracking)return;
 if(now-lastDraw<(soft?62:source==='demo'?30:15)&&!reflow)return;
 if(source==='demo'&&paused&&!reflow)return;
 if(source==='demo'){
  for(const k of ['gl','cpu','shade','headLayer','hud'])$(k).style.visibility='';
  simulate(now)
 }else if(live(now)===false)return;
 prior=lastDraw=now;updateStatus();reflow=false
}
function loop(now){
 try{draw(now)}catch(e){
  if(source==='demo'){notify('Could not draw the anatomy: '+e.message,true);console.error(e);return}
  endSource('Tracking stopped. '+e.message,true)
 }
 requestAnimationFrame(loop)
}
async function boot(){
 const [three,res]=await Promise.all([import("three"),fetch(geometryUrl)]);
 if(!res.ok)throw Error("Anatomy data unavailable");
 meshBytes=new Uint8Array(await res.arrayBuffer());THREE=three;
 initMath();initHandMath();buildScene();stateUI();hint();cameras();
 $('gl').addEventListener('webglcontextlost',e=>{
  e.preventDefault();renderer=new SoftwareRenderer();resize();reflow=true;
  if(source!=='demo')endSource('Graphics restarted in CPU mode. Start camera again.',true)
 });
 requestAnimationFrame(loop)
}
boot().catch(e=>{notify('Could not load the 3D viewer. Open in a recent Chrome or Edge browser. '+e.message,true);console.error(e)});
