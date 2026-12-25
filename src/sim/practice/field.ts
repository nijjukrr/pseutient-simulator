import * as T from 'three'
import {pulse,rate} from './pulse'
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
    ctx.lineCap='round';ctx.lineJoin='round'
    ctx.lineWidth=w+2;ctx.strokeStyle='#75213330';ctx.stroke()
    ctx.lineWidth=w;ctx.strokeStyle='#8c233bba';ctx.stroke()
    ctx.lineWidth=w*.33;ctx.strokeStyle='#ffb19788';ctx.stroke()
    branch(x,y,angle-.5,w*.58);branch(x,y,angle+.44,w*.69)
  }
  if(region!=='Body')for(let i=0;i<19;i++)branch(rand()*300,rand()*1024,(rand()-.5)*2,2+rand()*4)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  return map
}

export function field(canvas:HTMLCanvasElement,region:Region,c:Exercise,tasks:Task[]){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  const resolution=T.MathUtils.clamp(Math.round(canvas.clientWidth*devicePixelRatio*1.5),1024,1600)
  renderer.setSize(resolution,resolution,false)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(0,600,600,0,1,2000)
  camera.position.z=900
  scene.background=new T.Color(0x401724)
  scene.add(new T.HemisphereLight(0xfff4ed,0x512334,1.15))
  const key=new T.DirectionalLight(0xfff6e9,2.1);key.position.set(-3,5,7);scene.add(key)
  const light=new T.PointLight(0xffe5dc,34500,700);light.position.set(355,350,289);scene.add(light)
  const beat={value:0}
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
  const bed=mesh(new T.PlaneGeometry(600,600,120,120),region==='Brain'?0x945659:0x84263c)
  const bedPoints=bed.geometry.attributes.position
  for(let i=0;i<bedPoints.count;i++){
    const a=bedPoints.getX(i),b=bedPoints.getY(i)
    const fold=Math.cos(a*.025+Math.sin(b*.027))+Math.sin(b*.032+Math.sin(a*.033))
    bedPoints.setZ(i,9*fold+4*Math.sin(.067*a+.036*b)+.00035*(a*a+b*b))
  }
  bed.geometry.computeVertexNormals()
  bed.position.set(300,300,-81)
  bed.material.map=surface(region,1)
  bed.material.roughness=.65
  const {x,y}=c
  const artery=line([[145,510,-16],[210,420,-12],[x,y+36,-9],[396,194,-15],[467,88,-18]],17,region==='Brain'?0xe79b92:0xcc4754)
  artery.material.onBeforeCompile=shader=>{
    shader.uniforms.beat=beat
    shader.vertexShader='uniform float beat;\n'+shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * beat * 2.7;')
  }
  for(const d of [-1,1]){
    line([[x+15*d,y+29,1],[x+52*d,y-30,0],[x+83*d,y-46,-6],[x+118*d,y-128,-15]],5,0xd97072)
    line([[x+52*d,y-30,0],[x+81*d,y-12,0],[x+134*d,y-20,-15]],2,0xb45461)
  }
  line([[419,514,-15],[390,404,-14],[x+14,y+32,-10],[218,188,-13],[170,80,-20]],12,region==='Brain'?0xffe1ca:0x40517e)
  line([[x,y+36,-5],[x+69,y+39,-8],[458,342,-8]],7,0xdd6370)
  const ring=/Valve|opening|defect/.test(c.target)
  const sample=ring?mesh(new T.TorusGeometry(38,12,16,60),0xe9ab98):oval(x,y,16,44,46,32,({
    'Gallbladder':0x718646,'Clot':0x6a0d28,'Cyst':0xf4caa8,'Fluid pocket':0xe9ad56,'Vessel pouch':0xde394a
  } as Record<string,number>)[c.target]??0xcf7369)
  sample.position.set(x,600-y,16)
  if(c.target==='Appendix'||c.target==='Bowel segment'){
    sample.scale.setScalar(1)
    sample.geometry.dispose()
    sample.geometry=new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-40,38,0),new T.Vector3(8,8,0),new T.Vector3(0,-44,0)]),36,c.target==='Appendix'?15:32,16)
  }
  const initial=sample.scale.clone()
  const film=oval(x-8,y-10,54,58,51,5,0xffeadb)
  film.material.transparent=true;film.material.depthWrite=false;film.material.side=T.FrontSide
  const attachment=line([[x,y+23,43],[x,y+48,44],[x-12,y+78,29]],7,0xffad94)
  const graft=oval(x,y,58,49,40,6,0xe5cba5)
  const sheets=[-1,1].flatMap(d=>[0,1,2].map(layer=>{
    const m=mesh(new T.PlaneGeometry(1,1,56,96),[0xffffff,region==='Body'?0xf2ae48:0xf4b4a5,0xb64648][layer])
    m.material.roughness=.34
    m.material.onBeforeCompile=shader=>{
      shader.uniforms.beat=beat
      shader.uniforms.amplitude={value:region==='Heart'?1:region==='Brain'?.23:.12}
      shader.vertexShader='uniform float beat, amplitude;\n'+shader.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed=position;
        float wave=beat*amplitude*smoothstep(.0,.27,uv.x);
        transformed.xy += (vec2(300.)-position.xy)*.08*wave;
        transformed.z += 14.*wave;
      `)
    }
    if(!layer)m.material.map=surface(region,d)
    return {m,d,layer}
  }))
  const rest=new T.Vector3()
  function update(step:number,fraction:number){
    const done=(kind:Task['kind'])=>tasks.slice(0,step).some(t=>t.kind===kind)
    const progress=(kind:Task['kind'])=>done(kind)?1:tasks[step]?.kind===kind?fraction:0
    const closure=tasks.findIndex(t=>t.kind==='close')
    film.visible=c.actions.includes('release')&&!done('release')
    film.material.opacity=.18*(1-progress('release'))
    attachment.visible=c.actions.includes('divide')&&!done('divide')
    sample.visible=!done('remove')
    sample.scale.copy(initial).multiplyScalar(1-.7*progress('drain'))
    rest.copy(sample.scale)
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
          const fold=Math.sin(h*.036+1.7*Math.sin(offset*.018+d)+.7*Math.cos(h*.051+offset*.031)+d)
          const ripple=region==='Brain'?21*Math.sqrt(.04+Math.abs(fold))+4*Math.cos(offset*.05+h*.023):region==='Heart'?5*Math.cos(h*.045+offset*.023)+2*fold:0
          const z=102-layer*16+15*Math.sin(u*3.14)+ripple-13*Math.exp(-u*40)+open*10*Math.exp(-u*12)
          pos.setXYZ(j*57+i,seam(c,h)+d*offset,600-h,z)
        }
      }
      pos.needsUpdate=true;m.geometry.computeVertexNormals();m.frustumCulled=false
    }
    renderer.render(scene,camera)
  }
  let frame=0,last=0,phase=0
  function tick(now:number){
    frame=requestAnimationFrame(tick)
    if(now-last<30)return
    phase=(phase+Math.min(.08,(now-last)/1000)*rate/60)%1
    last=now
    beat.value=pulse(phase)
    sample.scale.copy(rest).multiplyScalar(1+beat.value*(region==='Heart'?-.085:c.target==='Vessel pouch'?.06:.012))
    light.position.z=289-beat.value*(region==='Heart'?20:5)
    renderer.render(scene,camera)
  }
  return {update,play(active:boolean){
    cancelAnimationFrame(frame)
    if(active){last=performance.now();frame=requestAnimationFrame(tick)}
  },dispose(){cancelAnimationFrame(frame);disposeObjectTree(scene);renderer.dispose()}}
}
