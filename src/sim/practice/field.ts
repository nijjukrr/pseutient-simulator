import * as T from 'three'
import { disposeObjectTree } from '../shared/sceneShell'
import {seam,type Exercise,type Region,type Task} from './cases'

function surface(region:Region,side:number){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=1024
  const ctx=canvas.getContext('2d')!
  let seed=side+9
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  ctx.fillStyle=region==='Brain'?'#e49f94':region==='Heart'?'#a73845':'#d38c6a'
  ctx.fillRect(0,0,512,1024)
  for(let i=0;i<18000;i++){
    ctx.fillStyle=rand()<.5?'#fff1dc1a':'#4a15241c'
    ctx.fillRect(rand()*512,rand()*1024,1+rand()*2,region==='Heart'?12:2)
  }
  function branch(x:number,y:number,angle:number,w:number){
    if(w<.6)return
    ctx.beginPath();ctx.moveTo(x,y)
    for(let i=0;i<8;i++){
      angle+=(rand()-.5)*.65;x+=Math.cos(angle)*14;y+=Math.sin(angle)*14;ctx.lineTo(x,y)
    }
    ctx.lineWidth=w;ctx.strokeStyle='#8626389c';ctx.stroke()
    branch(x,y,angle-.5,w*.58);branch(x,y,angle+.44,w*.69)
  }
  if(region!=='Body')for(let i=0;i<9;i++)branch(0,rand()*1024,(rand()-.5)*1.5,2+rand()*4)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  return map
}

export function field(canvas:HTMLCanvasElement,region:Region,c:Exercise,tasks:Task[]){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setSize(960,960,false)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(0,600,600,0,1,2000)
  camera.position.z=900
  scene.background=new T.Color(0x401724)
  scene.add(new T.HemisphereLight(0xfff4ed,0x512334,1.15))
  const key=new T.DirectionalLight(0xfff6e9,2.1);key.position.set(-3,5,7);scene.add(key)
  const light=new T.PointLight(0xffd8b0,45000,600);light.position.set(330,330,210);scene.add(light)
  function mesh(geo:T.BufferGeometry,color:number){
    const obj=new T.Mesh(geo,new T.MeshPhysicalMaterial({color,roughness:.43,clearcoat:.24,side:T.DoubleSide}))
    scene.add(obj);return obj
  }
  function oval(x:number,y:number,z:number,w:number,h:number,r:number,color:number){
    const m=mesh(new T.SphereGeometry(1,36,24),color)
    m.position.set(x,600-y,z);m.scale.set(w,h,r);return m
  }
  function line(points:number[][],radius:number,color:number){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,600-y,z)))
    return mesh(new T.TubeGeometry(curve,44,radius,12),color)
  }
  for(let i=0;i<10;i++){
    const y=92+i*48
    line([[100,y,-67],[240,y+32,-55],[345,y-20,-55],[500,y+12,-66]],31,region==='Brain'?0xb47775:0x902d3d)
  }
  const {x,y}=c
  line([[145,510,-16],[210,420,-12],[x,y+36,-9],[396,194,-15],[467,88,-18]],17,0xcc4754)
  line([[419,514,-15],[390,404,-14],[x+14,y+32,-10],[218,188,-13],[170,80,-20]],12,region==='Brain'?0xffe1ca:0x40517e)
  line([[x,y+36,-5],[x+69,y+39,-8],[458,342,-8]],7,0xdd6370)
  const ring=/Valve|opening|defect/.test(c.target)
  const sample=ring?mesh(new T.TorusGeometry(38,12,16,60),0xe9ab98):oval(x,y,16,44,46,32,({
    'Gallbladder':0x718646,'Clot':0x6a0d28,'Cyst':0xf4caa8,'Fluid pocket':0xe9ad56,'Vessel pouch':0xde394a
  } as Record<string,number>)[c.target]??0xcf7369)
  sample.position.set(x,600-y,16)
  if(c.target==='Appendix'||c.target==='Bowel segment'){
    sample.geometry.dispose()
    sample.geometry=new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-40,38,0),new T.Vector3(8,8,0),new T.Vector3(0,-44,0)]),36,c.target==='Appendix'?15:32,16)
  }
  const initial=sample.scale.clone()
  const film=oval(x-8,y-10,54,58,51,5,0xffeadb)
  film.material.transparent=true;film.material.opacity=.44
  const attachment=line([[x,y+23,43],[x,y+48,44],[x-12,y+78,29]],7,0xffad94)
  const graft=oval(x,y,58,49,40,6,0xe5cba5)
  const sheets=[-1,1].flatMap(d=>[0,1,2].map(layer=>{
    const m=mesh(new T.PlaneGeometry(1,1,56,96),[0xffffff,0xf2ae48,0xb64648][layer])
    if(!layer)m.material.map=surface(region,d)
    return {m,d,layer}
  }))
  function update(step:number,fraction:number){
    const done=(kind:Task['kind'])=>tasks.slice(0,step).some(t=>t.kind===kind)
    const progress=(kind:Task['kind'])=>done(kind)?1:tasks[step]?.kind===kind?fraction:0
    const closure=tasks.findIndex(t=>t.kind==='close')
    film.visible=c.actions.includes('release')&&!done('release')
    film.material.opacity=.44*(1-progress('release'))
    attachment.visible=c.actions.includes('divide')&&!done('divide')
    sample.visible=!done('remove')
    sample.scale.copy(initial).multiplyScalar(1-.7*progress('drain'))
    sample.position.set(x+54*progress('remove'),600-y+80*progress('remove'),16+55*progress('remove'))
    graft.visible=progress('graft')>0
    graft.position.set(x-64*(1-progress('graft')),600-y+66*(1-progress('graft')),58)
    for(const {m,d,layer} of sheets){
      const pos=m.geometry.attributes.position
      const pull=d===-1?4:5
      for(let j=0;j<=96;j++){
        const v=j/96,h=v*600
        const open=Math.min(1,Math.max(0,(h-108)/30),Math.max(0,(108+384*progress('cut')-h)/30))
        let width=36+105*(step>pull?1:step===pull?fraction:0)
        if(step>=closure)width=42*(1-Math.min(1,Math.max(0,(step-closure+fraction)*105+115-h)/65))
        if(step===tasks.length)width=1
        const gap=open*Math.max(0,width-layer*10)*Math.pow(Math.max(0,1-((h-300)/202)**2),.43)
        for(let i=0;i<=56;i++){
          const u=i/56,offset=gap+(390-gap)*u
          const ripple=region==='Brain'?12*Math.sin(h*.066+2*Math.sin(offset*.032)+d)+5*Math.cos(offset*.086+h*.043):region==='Heart'?3*Math.cos(h*.08+offset*.023):0
          const z=102-layer*16+15*Math.sin(u*3.14)+ripple-13*Math.exp(-u*40)+open*10*Math.exp(-u*12)
          pos.setXYZ(j*57+i,seam(c,h)+d*offset,600-h,z)
        }
      }
      pos.needsUpdate=true;m.geometry.computeVertexNormals();m.frustumCulled=false
    }
    renderer.render(scene,camera)
  }
  return {update,dispose(){disposeObjectTree(scene);renderer.dispose()}}
}
