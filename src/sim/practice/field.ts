import * as T from 'three'
import {pulse,rate} from './pulse'
import { disposeObjectTree } from '../shared/sceneShell'
import {seam,type Exercise,type Region,type Task} from './cases'

function surface(region:Region,side:number,layer=0){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=1024
  const ctx=canvas.getContext('2d')!
  let seed=side+9
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  ctx.fillStyle=region==='Brain'?'#ffc1a7':region==='Heart'?'#b94450':region==='Thorax'?'#da7f83':['#dc9273','#eda338','#ac3d37'][layer]
  ctx.fillRect(0,0,512,1024)
  for(let i=0;i<44000;i++){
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
  if(region!=='Body')for(let i=0;i<24;i++)branch(rand()*310,rand()*1024,(rand()-.5)*3,1+rand()*3.1)
  if(region==='Body'&&layer===1)for(let i=0;i<2100;i++){
    const x=rand()*512,y=rand()*1024,r=4+rand()*12
    const fill=ctx.createRadialGradient(x-3,y-3,1,x,y,r)
    fill.addColorStop(0,'#ffe3a0');fill.addColorStop(.44,'#ffc044');fill.addColorStop(1,'#af471f')
    ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
  }
  if(layer===2)for(let i=0;i<1700;i++){
    const y=rand()*1224
    ctx.strokeStyle=rand()<.5?'#ffdbc62e':'#560c261e'
    ctx.lineWidth=rand()*2;ctx.beginPath();ctx.moveTo(0,y)
    ctx.bezierCurveTo(120,y-90,260,y-40,512,y-200);ctx.stroke()
  }
  const shadow=ctx.createLinearGradient(0,0,120,0)
  shadow.addColorStop(0,'#41101077');shadow.addColorStop(.22,'#72202020');shadow.addColorStop(1,'#68142000')
  ctx.fillStyle=shadow;ctx.fillRect(0,0,120,1024)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  return map
}

export function field(canvas:HTMLCanvasElement,region:Region,c:Exercise,tasks:Task[]){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  const resolution=T.MathUtils.clamp(Math.round(canvas.clientWidth*devicePixelRatio*1.3),720,1120)
  renderer.setSize(resolution,resolution,false)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(0,600,600,0,1,2000)
  camera.position.z=900
  const brain=region==='Brain',body=region==='Body',chest=region==='Thorax'
  scene.background=new T.Color(brain?0x251924:0x401724)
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
  const bed=mesh(new T.PlaneGeometry(600,600,120,120),brain?0x372f3a:0xaf666b)
  const bedPoints=bed.geometry.attributes.position
  for(let i=0;i<bedPoints.count;i++){
    const a=bedPoints.getX(i),b=bedPoints.getY(i)
    const fold=Math.cos(a*.025+Math.sin(b*.027))+Math.sin(b*.032+Math.sin(a*.033))
    bedPoints.setZ(i,9*fold+4*Math.sin(.067*a+.036*b)+.00035*(a*a+b*b))
  }
  bed.geometry.computeVertexNormals()
  bed.position.set(300,300,-81)
  bed.material.map=surface(region,1,2)
  bed.material.roughness=.65
  const {x,y}=c
  const vessels=new T.Group()
  scene.add(vessels)
  const artery=line([[145,510,-16],[210,420,-12],[x,y+36,-9],[x+52,212,-15],[397,88,-18]],brain?27:12,brain?0xffe1dc:0xcc343e)
  vessels.add(artery)
  artery.material.onBeforeCompile=shader=>{
    shader.uniforms.beat=beat
    shader.vertexShader='uniform float beat;\n'+shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * beat * 2.7;')
  }
  for(const d of [-1,1]){
    vessels.add(line([[x+15*d,y+29,1],[x+52*d,y-30,0],[x+83*d,y-46,-6],[x+118*d,y-128,-15]],brain?6:4,brain?0xf1b2aa:0xd97072))
    vessels.add(line([[x+52*d,y-30,0],[x+81*d,y-12,0],[x+134*d,y-20,-15]],2,brain?0xffc3b8:0xb45461))
  }
  vessels.add(line([[419,514,-25],[390,404,-29],[x+48,y+40,-32],[218,188,-36],[170,80,-29]],brain?16:10,brain?0xffede1:0x435790))
  vessels.add(line([[x,y+36,-5],[x+69,y+39,-8],[458,342,-8]],brain?12:6,brain?0xf9c8c3:0xdd6370))
  if(brain){
    vessels.add(line([[218,100,-45],[260,195,-37],[290,290,-44],[252,394,-38],[284,486,-50]],13,0xfff0e1))
    vessels.add(line([[198,312,8],[264,307,9],[x,y+16,3],[413,248,6]],5,0xf5afa3))
    const curve=(artery.geometry as T.TubeGeometry).parameters.path
    for(let i=0;i<5;i++){
      const trace=Array.from({length:28},(_,j)=>{
        const t=.15+i*.12+j*.004
        const p=curve.getPointAt(t)
        const dx=Math.sin(j*.43+i)*5+Math.sin(i*4)*12
        return [p.x+dx,600-p.y,p.z+Math.sqrt(27*27-dx*dx)]
      })
      vessels.add(line(trace,.58,0xbc7874))
    }
    // Folded pale spatula at the edge of the exposed microscope field.
    const blade=mesh(new T.PlaneGeometry(1,1,8,24),0xfff4e5)
    const pos=blade.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=.5-pos.getY(i)
      pos.setXYZ(i,388+38*v+u*(51+24*v),600-(321+192*v+u*19),161+12*Math.cos(u*4)-v*12)
    }
    blade.geometry.computeVertexNormals()
    blade.name='Spatula'
    blade.material.roughness=.29
  }
  if(chest){
    const airway=new T.CatmullRomCurve3([[198,129],[264,196],[x-48,y-13],[x-58,y+55],[232,464]].map(([a,b])=>new T.Vector3(a,600-b,-18)))
    vessels.add(mesh(new T.TubeGeometry(airway,60,17,20),0xe49888))
    for(let i=0;i<26;i++){
      const band=mesh(new T.TorusGeometry(16,2.7,8,24),0xf9c7ac)
      band.position.copy(airway.getPointAt(i/26))
      band.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),airway.getTangentAt(i/26))
      vessels.add(band)
    }
    for(const d of [-1,1]){
      vessels.add(line([[x-48,y-13,-16],[x+5,y-43,-16],[x+55,y-64,-20],[x+135,y-90+d*58,-20]],9,0xe9a691))
    }
  }
  if(body)vessels.add(line([[213,180,-8],[245,237,-4],[266,309,-4],[256,389,-9],[278,453,-14]],5,0xffc953))
  const ring=/Valve|opening|defect/.test(c.target)
  const sample=ring?mesh(new T.TorusGeometry(38,12,16,60),0xe9ab98):oval(x,y,16,44,46,32,({
    'Pleural pocket':0xe9ad56,'Tissue sample':0xe58c81,'Lung nodule':0x985062,
    'Gallbladder':0x718646,'Clot':0x6a0d28,'Cyst':0xf4caa8,'Fluid pocket':0xe9ad56,'Vessel pouch':0xf4b4ab
  } as Record<string,number>)[c.target]??0xcf7369)
  sample.position.set(x,600-y,16)
  if(c.target==='Appendix'||c.target==='Bowel segment'){
    sample.scale.setScalar(1)
    sample.geometry.dispose()
    const curve=new T.CatmullRomCurve3([new T.Vector3(-40,38,0),new T.Vector3(8,8,0),new T.Vector3(0,-44,0)])
    const radius=c.target==='Appendix'?15:32
    sample.geometry=new T.TubeGeometry(curve,36,radius,16)
    for(const t of [0,1]){
      const cap=new T.Mesh(new T.SphereGeometry(radius,20,16),sample.material)
      cap.position.copy(curve.getPoint(t))
      sample.add(cap)
    }
  }
  if(c.target==='Vessel pouch'){
    // Taper the sac into a neck where it joins the curved vessel.
    const p=sample.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),f=.55+.38*Math.tanh(2*b+.5)
      p.setXYZ(i,a*f+.24*b,b*1.18+.16*a,p.getZ(i)*f)
    }
    sample.geometry.computeVertexNormals()
    sample.material.roughness=.3
  }
  const initial=sample.scale.clone()
  const film=oval(x-8,y-10,54,58,51,5,0xffeadb)
  const membrane=film.geometry.attributes.position
  for(let i=0;i<membrane.count;i++){
    const a=membrane.getX(i),b=membrane.getY(i)
    membrane.setXYZ(i,a*(1+.24*Math.cos(b*5))+.17*b,b+.1*Math.sin(a*6),membrane.getZ(i)+.28*Math.sin(a*14+b*3))
  }
  film.geometry.computeVertexNormals()
  film.material.transparent=true;film.material.depthWrite=false;film.material.side=T.FrontSide
  const attachment=line([[x,y+23,43],[x,y+48,44],[x-12,y+78,29]],7,0xffad94)
  const graft=oval(x,y,58,49,40,6,0xe5cba5)
  const sheets=[-1,1].flatMap(d=>[0,1,2].map(layer=>{
    const m=mesh(new T.PlaneGeometry(1,1,56,96),body?0xffffff:[0xffffff,brain?0xffd5c6:0xf4b4a5,brain?0xd67c77:0xb64648][layer])
    m.material.roughness=brain?.29:body&&layer===0?.63:.38
    m.material.clearcoat=body?.09:.35
    m.material.clearcoatRoughness=.26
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
    if(!layer||body)m.material.map=surface(region,d,layer)
    return {m,d,layer}
  }))
  const rest=new T.Vector3()
  function update(step:number,fraction:number){
    const done=(kind:Task['kind'])=>tasks.slice(0,step).some(t=>t.kind===kind)
    const progress=(kind:Task['kind'])=>done(kind)?1:tasks[step]?.kind===kind?fraction:0
    const closure=tasks.findIndex(t=>t.kind==='close')
    const spatula=scene.getObjectByName('Spatula')
    if(spatula)spatula.visible=step>=6&&step<closure
    film.visible=c.actions.includes('release')&&!done('release')
    film.material.opacity=.19*(1-progress('release'))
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
        const foldEdge=brain?Math.max(0,width-36)*(.34+.17*Math.sin(h*.041+d)+.085*Math.cos(h*.077)):0
        const gap=open*Math.max(0,width-foldEdge-layer*(body?18:brain?4:10))*Math.pow(Math.max(0,1-((h-300)/202)**2),.43)
        for(let i=0;i<=56;i++){
          const u=i/56,offset=gap+(390-gap)*u
          const fold=Math.sin(h*.036+1.7*Math.sin(offset*.018+d)+.7*Math.cos(h*.051+offset*.031)+d)
          const ripple=brain?37*Math.pow(.03+Math.abs(fold),.37)+8*Math.cos(offset*.05+h*.023):region==='Heart'?5*Math.cos(h*.045+offset*.023)+2*fold:layer?3*fold:5*Math.cos(offset*.027+h*.01)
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
    if(now-last<40)return
    phase=(phase+Math.min(.08,(now-last)/1000)*rate/60)%1
    last=now
    beat.value=pulse(phase)
    sample.scale.copy(rest).multiplyScalar(1+beat.value*(region==='Heart'?-.085:c.target==='Vessel pouch'?.06:.012))
    light.position.z=289-beat.value*(region==='Heart'?20:5)
    renderer.render(scene,camera)
  }
  return {update,show(hidden:number[]){
    for(const {m,layer} of sheets)m.visible=!hidden.includes(layer)
    vessels.visible=!hidden.includes(3)
    bed.visible=!hidden.includes(4)
    renderer.render(scene,camera)
  },play(active:boolean){
    cancelAnimationFrame(frame)
    if(active){last=performance.now();frame=requestAnimationFrame(tick)}
  },dispose(){cancelAnimationFrame(frame);disposeObjectTree(scene);renderer.dispose()}}
}
