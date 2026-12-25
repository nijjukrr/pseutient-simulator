import * as T from 'three'
import {disposeObjectTree,type SceneShellHandle} from '../shared/sceneShell'

export const tools=['Rotate','Scalpel','Scissors','Needle'] as const
export type Tool=typeof tools[number]
type Anchor={p:T.Vector3,n:T.Vector3}
const V=T.Vector3
const N=32

// A shared morph gives the raycaster, thread and tissue the same contraction.
function deform(p:T.Vector3,brain:boolean,lungs:boolean){
  if(lungs){
    const expansion=1-T.MathUtils.smoothstep(p.y,-1,.5)
    p.x*=1+.052*expansion;p.z*=1+.08*expansion;p.y-=.073*expansion
    return p
  }
  if(brain)return p.multiplyScalar(1.009)
  const amount=1-T.MathUtils.smoothstep(p.y,-.85,.52)
  p.applyAxisAngle(new V(0,1,0),-.095*amount)
  p.x*=1-.115*amount;p.z*=1-.115*amount;p.y+=.105*amount
  return p
}
export function attachTools(h:SceneShellHandle,model:T.Group,brain:boolean,report:(text:string)=>void,onCut:(value:boolean)=>void,lungs=false){
  const canvas=h.renderer.domElement
  const tissue:T.Mesh[]=[],wound=new T.Group()
  model.add(wound)
  const cuts=Array.from({length:N},()=>new T.Vector4(0,0,0,0))
  const length={value:0}
  let beat=0,tool:Tool='Scalpel',stroke:Anchor[]=[],active:number|null=null
  let snipped=0,stitched=0,finished=false
  const ray=new T.Raycaster()
  const morph=(obj:T.Mesh)=>{
    const attr=obj.geometry.attributes.position
    const target=new T.Float32BufferAttribute(new Float32Array(attr.count*3),3)
    for(let i=0;i<attr.count;i++){
      const p=deform(new V().fromBufferAttribute(attr,i),brain,lungs)
      target.setXYZ(i,p.x,p.y,p.z)
    }
    obj.geometry.morphAttributes.position=[target]
    obj.updateMorphTargets()
    obj.morphTargetInfluences![0]=beat
    obj.geometry.computeBoundingSphere()
  }
  function register(obj:T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial>){
    morph(obj);tissue.push(obj)
    obj.material.onBeforeCompile=shader=>{
      shader.uniforms.cutCount=length;shader.uniforms.cutLine={value:cuts}
      shader.vertexShader='varying vec3 resting;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n resting=position;')
      shader.fragmentShader='varying vec3 resting; uniform vec4 cutLine[32]; uniform int cutCount;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float rim=1.;
        for(int i=1;i<32;i++){
          if(i>=cutCount)break;
          vec4 a=cutLine[i-1],b=cutLine[i];
          vec3 d=b.xyz-a.xyz;
          float t=clamp(dot(resting-a.xyz,d)/max(dot(d,d),.000001),0.,1.);
          float gap=distance(resting,a.xyz+t*d)-mix(a.w,b.w,t);
          if(gap<0.)discard;
          rim=min(rim,gap);
        }
        diffuseColor.rgb=mix(vec3(.32,.034,.032),diffuseColor.rgb,smoothstep(0.,.012,rim));
      `)
    }
  }
  function pulse(amount:number){
    beat=amount
    for(const m of tissue)m.morphTargetInfluences![0]=beat
    for(const m of wound.children)if(m instanceof T.Mesh)m.morphTargetInfluences![0]=beat
  }
  function tube(points:T.Vector3[],r:number,color:number){
    const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(10,points.length*2),r,8),new T.MeshStandardMaterial({color,roughness:.38}))
    morph(m);wound.add(m)
  }
  const station=(i:number)=>Math.round((stroke.length-1)*(i+1)/4)
  function side(i:number){
    return stroke[Math.min(i+1,stroke.length-1)].p.clone().sub(stroke[Math.max(0,i-1)].p).cross(stroke[i].n).normalize()
  }
  function rebuild(){
    disposeObjectTree(wound);wound.clear()
    length.value=stroke.length
    if(stroke.length<2)return
    const lips=[-1,1].map(()=>[] as T.Vector3[])
    const base:T.Vector3[]=[]
    stroke.forEach(({p,n},i)=>{
      const t=i/(stroke.length-1)
      const closed=stitched===3||t<stitched/4+.08&&stitched>0
      const width=closed?.005:(.024+.011*snipped)*Math.pow(Math.sin(Math.PI*t),.55)+.003
      cuts[i].set(p.x,p.y,p.z,width)
      const tangent=side(i)
      for(const j of [0,1])lips[j].push(p.clone().addScaledVector(tangent,(j?1:-1)*width).addScaledVector(n,.004))
      base.push(p.clone().addScaledVector(n,-width-.012))
    })
    for(const lip of lips){
      tube(lip,.007,brain?0xf3ad99:0xd85a56)
      const g=new T.BufferGeometry().setFromPoints(lip.flatMap((p,i)=>[p,base[i]]))
      const indices:number[]=[]
      for(let i=0;i<2*stroke.length-2;i+=2)indices.push(i,i+1,i+2,i+2,i+1,i+3)
      g.setIndex(indices);g.computeVertexNormals()
      const wall=new T.Mesh(g,new T.MeshStandardMaterial({color:0x751e2b,side:T.DoubleSide}))
      morph(wall);wound.add(wall)
    }
    if(!finished)return
    for(let j=0;j<3;j++){
      if(j<snipped&&j>=stitched)continue
      const i=station(j),{p,n}=stroke[i],d=side(i)
      const sewn=j<stitched
      tube([-1,0,1].map(k=>p.clone().addScaledVector(d,k*(sewn?.049:.067)).addScaledVector(n,k?.009:.027)),sewn?.005:.007,sewn?0x102034:0xffe1bc)
    }
    if(stitched<3){
      const i=station(snipped<3?snipped:stitched),{p,n}=stroke[i],d=side(i)
      const along=n.clone().cross(d)
      const axis=snipped<3?along:d
      for(const k of [-1,1]){
        const center=p.clone().addScaledVector(n,.032).addScaledVector(axis,k*(snipped<3?.038:.072))
        tube(Array.from({length:17},(_,j)=>center.clone().addScaledVector(d,.014*Math.cos(j*Math.PI/8)).addScaledVector(along,.014*Math.sin(j*Math.PI/8))),.004,k<0?0x48ffcb:0xffffff)
      }
    }
  }
  function project(p:T.Vector3){
    const v=model.localToWorld(p.clone().lerp(deform(p.clone(),brain,lungs),beat)).project(h.camera)
    const r=canvas.getBoundingClientRect()
    return new T.Vector2(r.left+(1+v.x)*r.width/2,r.top+(1-v.y)*r.height/2)
  }
  const start=new T.Vector2()
  function mentor(){
    if(!finished)return 'Drag the scalpel over a smooth area to open a practice incision.'
    if(snipped<3)return 'Scissors · Drag between the rings to snip each strand. '+snipped+'/3'
    if(stitched<3)return 'Needle · Drag across the opening between rings. '+stitched+'/3'
    return 'Three stitches placed. Rotate to inspect the closure.'
  }
  function crossGuide(e:PointerEvent){
    const cutting=snipped<3
    const i=station(cutting?snipped:stitched),{p,n}=stroke[i],d=side(i)
    const axis=cutting?n.clone().cross(d):d
    const center=p.clone().addScaledVector(n,.032)
    const a=project(center.clone().addScaledVector(axis,cutting?-.038:-.072))
    const b=project(center.clone().addScaledVector(axis,cutting?.038:.072))
    const end=new T.Vector2(e.clientX,e.clientY)
    const mid=a.clone().lerp(b,.5),dir=b.clone().sub(a).normalize()
    const u=start.clone().sub(mid),v=end.sub(mid)
    const span=Math.max(2,a.distanceTo(b)*(cutting?.25:.32))
    if(u.dot(dir)*v.dot(dir)>=0||Math.min(Math.abs(u.dot(dir)),Math.abs(v.dot(dir)))<span)return
    const drag=v.clone().sub(u).normalize()
    if(Math.abs(drag.dot(dir))<.55||Math.abs(u.cross(drag))>Math.min(18,6+a.distanceTo(b)*.32))return
    if(cutting)snipped++;else stitched++
    rebuild();active=null;report(mentor())
  }
  function focus(){
    if(!finished)return
    const p=model.localToWorld(stroke[station(1)].p.clone())
    const offset=h.camera.position.clone().sub(h.controls.target).setLength(1.55)
    h.controls.target.copy(p);h.camera.position.copy(p).add(offset);h.controls.update()
  }
  function hit(e:PointerEvent):Anchor|null{
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),h.camera)
    const pick=ray.intersectObjects(tissue,false)[0]
    if(!pick?.face)return null
    const m=pick.object as T.Mesh
    const ids=[pick.face.a,pick.face.b,pick.face.c]
    const local=model.worldToLocal(pick.point.clone())
    const tri=new T.Triangle(...ids.map(i=>m.getVertexPosition(i,new V())) as [T.Vector3,T.Vector3,T.Vector3])
    const weights=tri.getBarycoord(local,new V())
    if(!weights)return null
    const p=new V()
    ids.forEach((id,i)=>p.addScaledVector(new V().fromBufferAttribute(m.geometry.attributes.position,id),weights.getComponent(i)))
    const n=tri.getNormal(new V())
    if(n.dot(ray.ray.direction)>0)n.negate()
    return {p,n}
  }
  let previous:Anchor|null=null
  function down(e:PointerEvent){
    if(tool==='Rotate'||active!==null||e.button!==0)return
    const expected=!finished?'Scalpel':snipped<3?'Scissors':stitched<3?'Needle':null
    if(!expected){report('Closure complete. Reset to practise again.');return}
    if(tool!==expected){report('Choose '+expected+' to continue.');return}
    start.set(e.clientX,e.clientY)
    const a=hit(e)
    if(!a){report('Start on the organ surface.');return}
    if(!finished)stroke=[a]
    previous=a;active=e.pointerId;canvas.setPointerCapture(active)
  }
  function move(e:PointerEvent){
    if(active!==e.pointerId||!previous)return
    if(finished)return crossGuide(e)
    const a=hit(e)
    if(!a)return
    const distance=previous.p.distanceTo(a.p)
    if(distance<.012||distance>.22)return
    if(stroke.length>=N)return
    const steps=Math.min(N-stroke.length,Math.ceil(distance/.042))
    for(let j=1;j<=steps;j++){
      const t=j/steps
      stroke.push({p:previous.p.clone().lerp(a.p,t),n:previous.n.clone().lerp(a.n,t).normalize()})
    }
    rebuild()
    previous=a
  }
  // Keep the three targets equally spaced even when pointer events arrive in bursts.
  function spaceByLength(){
    const distances=[0]
    for(let i=1;i<stroke.length;i++)distances.push(distances[i-1]+stroke[i].p.distanceTo(stroke[i-1].p))
    let j=1
    stroke=Array.from({length:29},(_,i)=>{
      const at=distances.at(-1)!*(i/28)
      while(j<stroke.length-1&&distances[j]<at)j++
      const t=(at-distances[j-1])/(distances[j]-distances[j-1])
      return {p:stroke[j-1].p.clone().lerp(stroke[j].p,t),n:stroke[j-1].n.clone().lerp(stroke[j].n,t).normalize()}
    })
  }
  function end(e:PointerEvent){
    if(e.pointerId!==active)return
    move(e);active=null
    if(!finished){
      finished=stroke.length>=6&&stroke[0].p.distanceTo(stroke.at(-1)!.p)>.21
      if(!finished)stroke=[]
      else {spaceByLength();focus();onCut(true)}
      rebuild()
      report(finished?'Select Scissors. Drag between the two rings to snip each strand.':'Drag a longer line on a smooth area. Zoom in for precision.')
    }
  }
  function cancel(){active=null;if(!finished){stroke=[];rebuild()}}
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',cancel)
  h.controls.enableRotate=false
  return {register,pulse,focus,select(t:Tool){cancel();tool=t;h.controls.enableRotate=t==='Rotate';report(mentor())},
    reset(){onCut(false);h.resetCamera();finished=false;snipped=stitched=0;cancel()},
    dispose(){canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',end);canvas.removeEventListener('pointercancel',cancel)}}
}
