import {useEffect,useRef,useState} from 'react'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {createSceneShell,disposeObjectTree,type SceneShellHandle} from '../shared/sceneShell'
import {pulse,rate} from './pulse'

import {attachTools,tools,type Tool} from './organTools'
import {Instrument} from './Instrument'

export function OrganStudy({brain,lungs=false,initialRotate=false,layer}:{brain:boolean,lungs?:boolean,initialRotate?:boolean,layer?:'External'|'X-Ray'}){
  const cover=useRef<T.Group|null>(null)
  const [showCover,setShowCover]=useState(!!layer)
  const actions=useRef<ReturnType<typeof attachTools>|null>(null)
  const [tool,setTool]=useState<Tool>(initialRotate?'Rotate':'Scalpel')
  const [hasCut,setHasCut]=useState(false)
  const [pressed,setPressed]=useState(false)
  const [step,setStep]=useState('Drag the scalpel over a smooth area of the model to open a practice incision.')
  const tip=useRef<SVGSVGElement>(null)
  const toggleCover=(value:boolean)=>{
    if(cover.current)cover.current.visible=value
    setShowCover(value)
  }
  const select=(t:Tool)=>{if(t!=='Rotate')toggleCover(false);setTool(t);actions.current?.select(t)}
  const organ=lungs?'lungs':brain?'brain':'heart'
  const mount=useRef<HTMLDivElement>(null),shell=useRef<SceneShellHandle|null>(null)
  const [message,setMessage]=useState('Loading '+organ+' model…')
  const [paused,setPaused]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [speed,setSpeed]=useState(1)
  const clock=useRef(1)
  useEffect(()=>{clock.current=paused?0:speed},[paused,speed])
  useEffect(()=>{
    if(!mount.current)return
    let disposed=false,phase=0
    const model=new T.Group()

    const h=createSceneShell({container:mount.current,background:0x050b13,cameraPosition:brain?[1.65,1.7,2.12]:[0,0,3.7],cameraTarget:[0,0,0],minDistance:1.45,maxDistance:7,
      onUnavailable:setMessage,onContextLost:()=>setMessage('Graphics interrupted. Reopen this view.'),
      onFrame:(dt)=>{
        phase=(phase+dt*(lungs?14:rate)/60*clock.current)%1
        actions.current?.pulse(lungs?.5-.5*Math.cos(phase*Math.PI*2):pulse(phase))
        model.scale.setScalar(Math.min(1,h?.camera.aspect??1))
      }})
    if(!h)return
    shell.current=h
    const controls=attachTools(h,model,brain,setStep,setHasCut,lungs);actions.current=controls
    if(initialRotate)controls.select("Rotate")
    const key=new T.DirectionalLight(0xffeee4,2.6),rim=new T.DirectionalLight(0x91dfff,3)
    key.position.set(-3,4,4);rim.position.set(3,2,-2)
    h.scene.add(model,key,rim,new T.HemisphereLight(0xfff2ee,0x563942,1.4))
    const decoder=new DRACOLoader().setDecoderPath('/models/atlas/')
    const loader=new GLTFLoader().setDRACOLoader(decoder)
    const atlas=async()=>{
      const {scene}=await loader.loadAsync(lungs?'/models/atlas/visceral.glb':brain?'/models/atlas/nervous.glb':'/models/atlas/cardiovascular.glb')
      if(brain&&!disposed){
        const vessels=await loader.loadAsync('/models/atlas/cardiovascular.glb').catch(()=>null)
        if(vessels)scene.add(vessels.scene)
      }
      return scene
    }
    atlas().then(async scene=>{
      try{
        if(disposed)return
        scene.updateMatrixWorld(true)
        const pieces=new T.Group()
        scene.traverse(obj=>{
          if(!(obj instanceof T.Mesh))return
          const name=String(obj.userData.za_name??obj.parent?.userData.za_name??obj.name)
          if(lungs?!/lobe of (left|right) lung|bronchus|^trachea$/i.test(name):brain?!/cerebral artery|gyrus|gyri|cerebellum|pons\.|midbrain\./i.test(name):!/^(Left atrium|Right atrium|Left ventricle|Right ventricle|Pulmonary trunk|Aortic arch|Ascending aorta|.*coronary artery|Anterior interventricular artery|.*cardiac vein|Coronary sinus|Circumflex artery|Left marginal artery|Right marginal artery)$/i.test(name))return
          const color=lungs?(/bronchus|trachea/i.test(name)?0xf2bc9d:/Superior/i.test(name)?0xdb7d82:/Middle/i.test(name)?0xcf6670:0xbf5867):brain?(/artery/i.test(name)?0xbc3f48:0xe09386):/vein|sinus|pulmonary/i.test(name)?0x446393:/artery/i.test(name)?0xff6755:/aorta|arch/i.test(name)?0xbf3844:/atrium/i.test(name)?0xa24455:0xac303c
          const material=new T.MeshPhysicalMaterial({color,roughness:.42,clearcoat:.24,side:T.DoubleSide})
          const geometry=obj.geometry.clone().applyMatrix4(obj.matrixWorld)
          // Baking a mirrored atlas transform reverses the triangle winding.
          if(obj.matrixWorld.determinant()<0){
            if(!geometry.index)geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i))
            const index=geometry.index!
            for(let i=0;i<index.count;i+=3){
              const first=index.getX(i)
              index.setX(i,index.getX(i+1));index.setX(i+1,first)
            }
          }
          pieces.add(new T.Mesh(geometry,material))
        })
        if(!pieces.children.length)throw Error('No atlas meshes')
        const box=new T.Box3().setFromObject(pieces),center=box.getCenter(new T.Vector3())
        const k=2.18/Math.max(...box.getSize(new T.Vector3()).toArray())
        for(const obj of pieces.children)if(obj instanceof T.Mesh){
          obj.geometry.translate(-center.x,-center.y,-center.z).scale(k,k,k)
          controls.register(obj)
        }
        model.add(pieces)
        if(layer){
          const overlay=new T.Group()
          cover.current=overlay
          model.add(overlay)
          const xray=layer==='X-Ray'
          const groups=xray?['skeletal']:['skeletal','muscular']
          for(const group of groups){
            const extra=await loader.loadAsync('/models/atlas/'+group+'.glb')
            try{
              if(disposed)return
              extra.scene.updateMatrixWorld(true)
              extra.scene.traverse(obj=>{
                if(!(obj instanceof T.Mesh))return
                const name=String(obj.userData.za_name??obj.parent?.userData.za_name??obj.name)
                if(!/rib\b|sternum|xiphoid process|clavicle|pectoralis|intercostal muscle/i.test(name))return
                const geo=obj.geometry.clone().applyMatrix4(obj.matrixWorld)
                geo.translate(-center.x,-center.y,-center.z).scale(k,k,k)
                geo.computeVertexNormals()
                const color=xray?0x9de1ff:group==='muscular'?0xab4744:0xf3d4b7
                const material=new T.MeshStandardMaterial({color,side:T.DoubleSide,transparent:xray,opacity:xray?.52:1,depthWrite:!xray})
                overlay.add(new T.Mesh(geo,material))
              })
            }finally{disposeObjectTree(extra.scene)}
          }
          if(xray)for(const obj of pieces.children)if(obj instanceof T.Mesh){
            obj.material.color.setHex(0x3872a1)
            obj.material.transparent=true;obj.material.opacity=.46
          }
          h.camera.position.z=4.6
          h.controls.update()
        }
        setMessage('')
      }finally{disposeObjectTree(scene)}
    }).catch(()=>{if(!disposed)setMessage('Anatomy unavailable. Reopen this view to retry.')}).finally(()=>decoder.dispose())
    return ()=>{disposed=true;controls.dispose();actions.current=null;h.dispose();shell.current=null;cover.current=null}
  },[brain,lungs,initialRotate,layer])
  return <div className="organ-workbench">
    <div className="organ-bar">
      {layer&&<button disabled={!!message} aria-pressed={showCover} onClick={()=>{select('Rotate');toggleCover(!showCover)}}>{layer==='X-Ray'?'X-Ray • ribs':'Chest wall'}</button>}
      {tools.map(t=><button key={t} aria-pressed={t===tool} disabled={!!message} onClick={()=>select(t)}>{t}</button>)}
      <button onClick={()=>actions.current?.focus()} disabled={!hasCut}>Focus cut</button>
      <button onClick={()=>{actions.current?.reset();select('Scalpel');setStep('Drag the scalpel on the model to begin again.')}}>Reset cut</button>
    </div>
    <div className="organ-field" onPointerMove={e=>{
      if(!tip.current)return
      const rect=e.currentTarget.getBoundingClientRect()
      tip.current.style.transform='translate('+(e.clientX-rect.left)+'px,'+(e.clientY-rect.top)+'px)'
      tip.current.style.opacity='1'
    }} onPointerDown={()=>setPressed(true)} onPointerUp={()=>{setPressed(false);if(tip.current)tip.current.style.opacity="0"}} onPointerCancel={()=>setPressed(false)}
      onPointerLeave={()=>{if(tip.current)tip.current.style.opacity='0'}}>
      <div ref={mount} className={tool==='Rotate'?'rotating':'operating'} aria-label={'Interactive '+organ+' model'}/>
      {tool!=='Rotate'&&<svg ref={tip} width="200" height="200" viewBox="0 0 320 320" className="organ-tip"><defs><linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#446077"/><stop offset=".4" stopColor="white"/><stop offset=".68" stopColor="#98afbe"/><stop offset="1" stopColor="#233948"/></linearGradient></defs><Instrument tool={tool} active={pressed}/></svg>}
      <div className="organ-status">{organ.toUpperCase()} · {paused?'Paused':speed===1?(lungs?'Simulated breathing':'Simulated pulse'):'Slow motion'}</div>
    </div>
    <div className="organ-bar">
      <strong>Mentor</strong><span aria-live="polite">{message||(tool==='Rotate'?'Drag to rotate. Scroll to zoom. Select an instrument to resume.':step)}</span>
      <button onClick={()=>setPaused(!paused)}>{paused?'Play':'Pause'}</button>
      <button onClick={()=>{setSpeed(speed===1?.5:1);setPaused(false)}}>{speed===1?'Slow motion':'Normal speed'}</button>
      <button onClick={()=>shell.current?.resetCamera()}>Reset view</button>
    </div>
  </div>
}
