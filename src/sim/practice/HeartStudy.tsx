import {useEffect,useRef,useState} from 'react'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js'
import {createSceneShell,disposeObjectTree,type SceneShellHandle} from '../shared/sceneShell'
import {pulse,rate} from './pulse'

export function HeartStudy(){
  const mount=useRef<HTMLDivElement>(null),shell=useRef<SceneShellHandle|null>(null)
  const [message,setMessage]=useState('Loading heart anatomy…')
  const [paused,setPaused]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [speed,setSpeed]=useState(1)
  const clock=useRef(1)
  useEffect(()=>{clock.current=paused?0:speed},[paused,speed])
  useEffect(()=>{
    if(!mount.current)return
    let disposed=false,phase=0
    const model=new T.Group()
    const squeeze={value:0}
    const h=createSceneShell({container:mount.current,background:0x050b13,cameraPosition:[0,0,3.7],cameraTarget:[0,0,0],minDistance:1.45,maxDistance:7,
      onUnavailable:setMessage,onContextLost:()=>setMessage('Graphics interrupted. Reopen the heart view.'),
      onFrame:(dt)=>{
        phase=(phase+dt*rate/60*clock.current)%1
        squeeze.value=pulse(phase)
        model.scale.setScalar(Math.min(1,h?.camera.aspect??1))
      }})
    if(!h)return
    shell.current=h
    const key=new T.DirectionalLight(0xffeee4,2.6),rim=new T.DirectionalLight(0x91dfff,3)
    key.position.set(-3,4,4);rim.position.set(3,2,-2)
    h.scene.add(model,key,rim,new T.HemisphereLight(0xfff2ee,0x563942,1.4))
    const decoder=new DRACOLoader().setDecoderPath('/models/atlas/')
    new GLTFLoader().setDRACOLoader(decoder).loadAsync('/models/atlas/cardiovascular.glb').then(({scene})=>{
      try{
        if(disposed)return
        scene.updateMatrixWorld(true)
        const pieces=new T.Group()
        scene.traverse(obj=>{
          if(!(obj instanceof T.Mesh))return
          const name=String(obj.userData.za_name??obj.parent?.userData.za_name??obj.name)
          if(!/^(Left atrium|Right atrium|Left ventricle|Right ventricle|Pulmonary trunk|Aortic arch|Ascending aorta|.*coronary artery|Anterior interventricular artery|.*cardiac vein|Coronary sinus|Circumflex artery|Left marginal artery|Right marginal artery)$/i.test(name))return
          const color=/vein|sinus|pulmonary/i.test(name)?0x446393:/artery/i.test(name)?0xff6755:/aorta|arch/i.test(name)?0xbf3844:/atrium/i.test(name)?0xa24455:0xac303c
          const material=new T.MeshPhysicalMaterial({color,roughness:.42,clearcoat:.24,side:T.DoubleSide})
          material.onBeforeCompile=shader=>{
            shader.uniforms.squeeze=squeeze
            shader.vertexShader='uniform float squeeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
              vec3 transformed = position;
              float beat = squeeze * (1.0 - smoothstep(-0.85,0.52,position.y));
              float angle = beat * .095;
              transformed.xz = mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*position.xz*(1.0-.115*beat);
              transformed.y += beat*.105;
            `)
          }
          pieces.add(new T.Mesh(obj.geometry.clone().applyMatrix4(obj.matrixWorld),material))
        })
        if(!pieces.children.length)throw Error('No atlas meshes')
        const box=new T.Box3().setFromObject(pieces),center=box.getCenter(new T.Vector3())
        const k=2.18/Math.max(...box.getSize(new T.Vector3()).toArray())
        for(const obj of pieces.children)if(obj instanceof T.Mesh){
          obj.geometry.translate(-center.x,-center.y,-center.z).scale(k,k,k)
          obj.geometry.computeBoundingSphere()
        }
        model.add(pieces);setMessage('')
      }finally{disposeObjectTree(scene)}
    }).catch(()=>{if(!disposed)setMessage('Heart anatomy unavailable. Reopen this view to retry.')}).finally(()=>decoder.dispose())
    return ()=>{disposed=true;h.dispose();shell.current=null}
  },[])
  return <div className="heart-study">
    <div ref={mount} style={{height:'min(70vh,800px)'}} aria-label="Rotatable heart anatomy"/>
    <aside><small>HEART ATLAS · SIMULATED</small><h3>{message|| (paused?'Paused':speed===1?'72 BPM':'Slow motion · ½×')}</h3>
      <p>Drag to rotate · Scroll to zoom</p>
      <button onClick={()=>setPaused(!paused)}>{paused?'Play':'Pause'}</button>
      <button onClick={()=>{setSpeed(speed===1?.5:1);setPaused(false)}}>{speed===1?'Slow motion':'Normal speed'}</button>
      <button onClick={()=>shell.current?.resetCamera()}>Reset view</button>
    </aside>
  </div>
}
