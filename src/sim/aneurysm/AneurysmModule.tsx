import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createSceneShell, type SceneShellHandle } from '../shared/sceneShell';
import { completeSubTask, createStageState, resetStageState } from '../shared/stageEngine';
import type { SimStageDef } from '../shared/types';
import { MentorPanel } from '../shared/ui/MentorPanel';
import { SimShell } from '../shared/ui/SimShell';
import { StageChecklist } from '../shared/ui/StageChecklist';

type Tool = 'scissors' | 'probe' | 'dissector' | 'clip' | 'icg';
const tools: { id: Tool; label: string }[] = [
  { id: 'scissors', label: 'Scissors' }, { id: 'probe', label: 'Probe' },
  { id: 'dissector', label: 'Dissector' }, { id: 'clip', label: 'Clip' }, { id: 'icg', label: 'ICG view' },
];
const stages: readonly SimStageDef[] = [
  { id: 'membrane', order: 1, title: 'Open the membrane', goal: 'Drag the scissors across the pale fissure band.', teachingNote: 'This is a schematic interaction exercise, without tissue physics.', subTasks: [{ id: 'cut', label: 'Make a continuous scissors pass' }] },
  { id: 'vessel', order: 2, title: 'Identify the vessel', goal: 'Probe the highlighted red vessel.', teachingNote: 'Confirm the target before placing a model clip.', subTasks: [{ id: 'identify', label: 'Identify the vessel' }] },
  { id: 'neck', order: 3, title: 'Expose the model neck', goal: 'Sweep the dissector over the central marker.', teachingNote: 'The model is illustrative, not patient anatomy.', subTasks: [{ id: 'free', label: 'Complete a dissector sweep' }] },
  { id: 'clip', order: 4, title: 'Place the model clip', goal: 'Click the central target with the clip tool.', teachingNote: 'Placement is a selection task; vessel forces are not simulated.', subTasks: [{ id: 'place', label: 'Place clip on target' }] },
  { id: 'check', order: 5, title: 'Review the result', goal: 'Run the visual flow check.', teachingNote: 'The flow view is an animation only, not perfusion assessment.', subTasks: [{ id: 'review', label: 'Run visual check' }] },
];
function tube(points: number[][], radius: number, color: number) {
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p[0],p[1],p[2]))),40,radius,8,false),new THREE.MeshStandardMaterial({color,roughness:.4}));
}
function makeScene(handle: SceneShellHandle, parts: React.MutableRefObject<Record<string,THREE.Object3D>>) {
  const scene=handle.scene;
  scene.add(new THREE.HemisphereLight(0xffeee1,0x28131a,1.5));
  const key=new THREE.DirectionalLight(0xffffff,2.4); key.position.set(-2,3,5); scene.add(key);
  const mat=new THREE.MeshPhysicalMaterial({color:0xd8a69c,roughness:.56,clearcoat:.2});
  for (const [x,y,rot] of [[-.55,.72,-.3],[.55,-.72,-.3]]) {
    const lobe=new THREE.Mesh(new THREE.SphereGeometry(1,40,28),mat); lobe.scale.set(1.25,.7,.44); lobe.position.set(x,y,-.2); lobe.rotation.z=rot; scene.add(lobe);
    for(let i=0;i<7;i++){const yy=y-.4+i*.13; scene.add(tube([[x-.7,yy,.15],[x-.3,yy+.05,.23],[x+.15,yy-.03,.24],[x+.7,yy,.15]],.012,0xb9827e));}
  }
  const membrane=new THREE.Mesh(new THREE.PlaneGeometry(.3,2.2),new THREE.MeshPhysicalMaterial({color:0xffe3dd,side:THREE.DoubleSide,transparent:true,opacity:.7})); membrane.rotation.z=.57; membrane.position.z=.36; scene.add(membrane); parts.current.membrane=membrane;
  scene.add(tube([[-.9,-.9,.45],[-.5,-.4,.5],[-.1,-.12,.51],[.2,.1,.53],[.8,.35,.4]],.08,0xb12c3c));
  scene.add(tube([[-.1,-.12,.51],[.08,-.45,.55],[.4,-.65,.4]],.045,0xc53a4a));
  const dome=new THREE.Mesh(new THREE.SphereGeometry(.18,24,16),new THREE.MeshStandardMaterial({color:0xb83946})); dome.position.set(.2,.09,.58); scene.add(dome);
  const marker=new THREE.Mesh(new THREE.TorusGeometry(.24,.013,8,40),new THREE.MeshBasicMaterial({color:0xffcc69})); marker.position.set(.15,.04,.78); marker.visible=false; scene.add(marker); parts.current.marker=marker;
  const clip=new THREE.Group(); clip.add(tube([[.05,-.12,.8],[.17,.04,.8],[.29,.18,.8]],.018,0xdce5e9)); clip.add(tube([[.29,-.12,.8],[.17,.04,.8],[.05,.18,.8]],.018,0xdce5e9)); clip.visible=false; scene.add(clip); parts.current.clip=clip;
  const flow=tube([[-.9,-.9,.54],[-.5,-.4,.59],[-.1,-.12,.6],[.2,.1,.62],[.8,.35,.5]],.018,0x53edbb); flow.visible=false; scene.add(flow); parts.current.flow=flow;
  const vignette=new THREE.Mesh(new THREE.RingGeometry(2.1,3.7,96),new THREE.MeshBasicMaterial({color:0x080b12,side:THREE.DoubleSide})); vignette.position.z=1; scene.add(vignette);
}

export default function AneurysmModule({onExit}:{onExit?:()=>void}) {
  const mount=useRef<HTMLDivElement>(null), shell=useRef<SceneShellHandle|null>(null);
  const parts=useRef<Record<string,THREE.Object3D>>({});
  const [state,setState]=useState(()=>createStageState(stages,Date.now()));
  const [tool,setTool]=useState<Tool>('scissors');
  const [message,setMessage]=useState('Choose scissors and drag across the pale band.');
  const [notice,setNotice]=useState<string|null>(null);
  const stateRef=useRef(state), toolRef=useRef(tool);
  useEffect(()=>{stateRef.current=state;toolRef.current=tool;},[state,tool]);
  useEffect(()=>{
    if(!mount.current)return;
    const h=createSceneShell({container:mount.current,background:0x100d13,cameraPosition:[0,0,4.2],cameraTarget:[0,0,0],minDistance:2.6,maxDistance:6,onUnavailable:setNotice,onContextLost:()=>setNotice('WebGL context lost. Reload this view.'),onFrame:(_dt,t)=>{if(parts.current.marker)parts.current.marker.scale.setScalar(1+.07*Math.sin(t*4));}});
    if(!h)return; shell.current=h; makeScene(h,parts);
    const canvas=h.renderer.domElement; let start:[number,number]|null=null;
    const pos=(e:PointerEvent):[number,number]=>{const r=canvas.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
    const down=(e:PointerEvent)=>{start=pos(e);canvas.setPointerCapture(e.pointerId);h.controls.enabled=false};
    const up=(e:PointerEvent)=>{
      h.controls.enabled=true;if(!start)return;const end=pos(e),distance=Math.hypot(end[0]-start[0],end[1]-start[1]);const x=(start[0]+end[0])/2,y=(start[1]+end[1])/2;start=null;
      const stage=stateRef.current.activeStageId, selected=toolRef.current;
      const center=Math.abs(x-.5)<.22&&Math.abs(y-.5)<.25;
      const action=stage==='membrane'&&selected==='scissors'&&distance>.16&&center?'cut':stage==='vessel'&&selected==='probe'&&distance<.08&&center?'identify':stage==='neck'&&selected==='dissector'&&distance>.13&&center?'free':stage==='clip'&&selected==='clip'&&distance<.08&&center?'place':stage==='check'&&selected==='icg'&&distance<.08?'review':null;
      if(!action||!stage){setMessage('Use the active tool on the central target. Drag for scissors/dissector; click for the other tools.');return;}
      setState(s=>completeSubTask(stages,s,stage,action,Date.now()));
      if(action==='cut')parts.current.membrane.visible=false;
      if(action==='free')parts.current.marker.visible=true;
      if(action==='place'){parts.current.clip.visible=true;parts.current.marker.visible=false;}
      if(action==='review')parts.current.flow.visible=true;
      setMessage(({cut:'Membrane opened. Probe the red vessel.',identify:'Vessel identified. Sweep the centre with the dissector.',free:'Neck exposed. Place the model clip.',place:'Clip placed. Run the ICG visual check.',review:'Visual check complete. Review your mentor checklist.'} as Record<string,string>)[action]);
    };
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up);
    return()=>{canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up);h.dispose();shell.current=null;parts.current={}};
  },[]);
  const reset=()=>{setState(resetStageState(stages,Date.now()));setTool('scissors');setMessage('Choose scissors and drag across the pale band.');if(parts.current.membrane)parts.current.membrane.visible=true;if(parts.current.marker)parts.current.marker.visible=false;if(parts.current.clip)parts.current.clip.visible=false;if(parts.current.flow)parts.current.flow.visible=false;};
  return <SimShell title="Aneurysm Clipping · Microscope Prototype" subtitle="Interactive schematic membrane, vessel, clip and flow sequence." disclaimer="Original procedural geometry for education only. This is not patient anatomy, surgical instruction, or a clinical simulator." milestoneTag="Interactive prototype" onResetCamera={()=>shell.current?.resetCamera()} onResetSimulation={reset} onExit={onExit}>
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2 flex flex-wrap gap-2" role="toolbar" aria-label="Microsurgical tools">{tools.map((t,i)=><button key={t.id} type="button" onClick={()=>setTool(t.id)} className={`rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${tool===t.id?'bg-teal-400 text-slate-950':'bg-slate-800 text-slate-200 hover:bg-slate-700'}`}>{i+1} · {t.label}</button>)}<span className="ml-auto self-center text-[11px] text-slate-400">Drag to dissect · Click to select · Scroll to zoom</span></div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start"><div className="lg:col-span-3"><StageChecklist defs={stages} state={state}/></div><div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-800 bg-[#0b0d13] relative">{notice?<div className="h-[520px] grid place-items-center p-6 text-slate-100">{notice}</div>:<div ref={mount} className="w-full h-[520px] cursor-crosshair touch-none" aria-label="Interactive schematic microscope scene"/>}<div className="absolute top-3 left-3 rounded bg-black/60 px-2 py-1 text-[10px] tracking-wider text-teal-200 pointer-events-none">SCHEMATIC MICROSCOPE · TRAINING VIEW</div><div className="absolute bottom-3 left-3 right-3 rounded-lg border border-white/10 bg-slate-950/85 px-3 py-2 text-xs text-slate-100 pointer-events-none">{message}</div></div><div className="lg:col-span-3"><MentorPanel defs={stages} state={state} badge="Live"/></div></div>
  </SimShell>;
}
