import {pulse, rate} from '../practice/pulse';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createSceneShell, type SceneShellHandle } from '../shared/sceneShell';
import { completeSubTask, createStageState, resetStageState } from '../shared/stageEngine';
import type { SimStageDef } from '../shared/types';
import { MentorPanel } from '../shared/ui/MentorPanel';
import { SimShell } from '../shared/ui/SimShell';
import { StageChecklist } from '../shared/ui/StageChecklist';

const stages: readonly SimStageDef[] = [
  { id:'guide',order:1,title:'Position the guide',goal:'Move the guide slider to its model target.',teachingNote:'This is a simplified motion exercise, not device navigation in a patient.',subTasks:[{id:'position',label:'Position guide at the target'}] },
  { id:'contrast',order:2,title:'Reveal the vessel',goal:'Use the contrast control to show the model coronary path.',teachingNote:'The highlighted path is a visual aid only.',subTasks:[{id:'inject',label:'Reveal coronary path'}] },
  { id:'wire',order:3,title:'Cross the marked narrowing',goal:'Advance the wire slider past the amber ring.',teachingNote:'The wire follows a fixed schematic track without force or vessel deformation.',subTasks:[{id:'cross',label:'Advance model wire'}] },
  { id:'balloon',order:4,title:'Expand the target',goal:'Use the balloon control at the marked position.',teachingNote:'Expansion is a visual effect; no pressure, sizing, or injury physics are modeled.',subTasks:[{id:'expand',label:'Expand model balloon'}] },
  { id:'stent',order:5,title:'Place and review',goal:'Deploy the model stent, then run the visual flow review.',teachingNote:'The final animation is not a clinical flow assessment.',subTasks:[{id:'deploy',label:'Deploy model stent'},{id:'review',label:'Run visual flow review'}] },
];
function tube(points: THREE.Vector3[],r:number,color:number,opacity=1){return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),64,r,10,false),new THREE.MeshPhysicalMaterial({color,roughness:.42,metalness:0,transparent:opacity<1,opacity}));}
const path=[new THREE.Vector3(-1.45,1.1,.1),new THREE.Vector3(-1.05,.85,.13),new THREE.Vector3(-.55,.35,.33),new THREE.Vector3(-.22,.05,.47),new THREE.Vector3(.1,-.28,.5),new THREE.Vector3(.22,-.78,.36)];
function sceneContent(handle:SceneShellHandle,parts:React.MutableRefObject<Record<string,THREE.Object3D>>){
  const scene=handle.scene; scene.add(new THREE.HemisphereLight(0xf7d3c8,0x27101c,1.5));
  const key=new THREE.DirectionalLight(0xffffff,2.3);key.position.set(3,3,5);scene.add(key);
  const fill=new THREE.PointLight(0xff324b,35,6);fill.position.set(-2,-1,2);scene.add(fill);
  const body=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.MeshPhysicalMaterial({color:0xaa3644,roughness:.48,clearcoat:.35}));body.scale.set(.85,1.15,.58);body.rotation.z=.23;body.position.set(.15,-.28,-.26);scene.add(body);parts.current.body=body;
  const tip=new THREE.Mesh(new THREE.SphereGeometry(.58,32,20),new THREE.MeshStandardMaterial({color:0x9d2636,roughness:.55}));tip.scale.set(.65,.9,.6);tip.position.set(.39,-1.05,-.24);tip.rotation.z=.25;scene.add(tip);parts.current.tip=tip;
  const aorta=tube([new THREE.Vector3(-.35,.46,-.35),new THREE.Vector3(-.47,1.42,-.3),new THREE.Vector3(.25,1.75,-.32),new THREE.Vector3(.92,1.39,-.38),new THREE.Vector3(.9,.65,-.44)],.16,0xc84147);scene.add(aorta);
  const coronary=tube(path,.047,0xc8273a);scene.add(coronary);
  const contrast=tube(path.map(p=>p.clone().add(new THREE.Vector3(0,0,.055))),.017,0xffe3a2);contrast.visible=false;scene.add(contrast);parts.current.contrast=contrast;
  scene.add(tube([new THREE.Vector3(-.53,.35,.3),new THREE.Vector3(-.98,.15,.27),new THREE.Vector3(-1.14,-.32,.15)],.034,0xb51f35));
  scene.add(tube([new THREE.Vector3(-.22,.05,.47),new THREE.Vector3(.26,.14,.49),new THREE.Vector3(.68,-.02,.34)],.027,0xbb2637));
  const narrowing=new THREE.Mesh(new THREE.TorusGeometry(.085,.021,10,36),new THREE.MeshBasicMaterial({color:0xffc15c}));narrowing.position.set(-.12,-.06,.52);narrowing.rotation.x=.4;scene.add(narrowing);parts.current.narrowing=narrowing;
  const guide=tube([new THREE.Vector3(-1.55,1.35,.17),new THREE.Vector3(-1.25,1.15,.18)],.025,0xcbd5e1);guide.visible=false;scene.add(guide);parts.current.guide=guide;
  const wire=tube(path.map(p=>p.clone().add(new THREE.Vector3(0,0,.07))),.011,0xe4edf3);wire.visible=false;scene.add(wire);parts.current.wire=wire;
  const balloon=new THREE.Mesh(new THREE.SphereGeometry(.13,24,16),new THREE.MeshPhysicalMaterial({color:0x7fc5e6,transparent:true,opacity:.7,roughness:.2}));balloon.scale.set(1.8,.6,.6);balloon.position.set(-.12,-.06,.55);balloon.visible=false;scene.add(balloon);parts.current.balloon=balloon;
  const stent=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.34,16,8,true),new THREE.MeshStandardMaterial({color:0xe4c787,metalness:.75,roughness:.28,wireframe:true,side:THREE.DoubleSide}));stent.rotation.z=-.65;stent.position.set(-.1,-.08,.55);stent.visible=false;scene.add(stent);parts.current.stent=stent;
  const flow=tube(path.map(p=>p.clone().add(new THREE.Vector3(0,0,.11))),.015,0x36e5b5);flow.visible=false;scene.add(flow);parts.current.flow=flow;
  const halo=new THREE.Mesh(new THREE.TorusGeometry(1.7,.004,8,96),new THREE.MeshBasicMaterial({color:0x2b5970,transparent:true,opacity:.55}));halo.position.z=-.9;scene.add(halo);
}

function ConsoleButton({label,onClick,enabled=true}:{label:string;onClick:()=>void;enabled?:boolean}){
  return <button type="button" onClick={onClick} disabled={!enabled} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-40 cursor-pointer">{label}</button>;
}

export default function PciModule({onExit}:{onExit?:()=>void}){
  const mount=useRef<HTMLDivElement>(null),shell=useRef<SceneShellHandle|null>(null),parts=useRef<Record<string,THREE.Object3D>>({});
  const [state,setState]=useState(()=>createStageState(stages,Date.now()));
  const [guide,setGuide]=useState(0),[wire,setWire]=useState(0),[fluoro,setFluoro]=useState(false),[message,setMessage]=useState('Advance the guide with the first slider.');
  const [notice,setNotice]=useState<string|null>(null);
  useEffect(()=>{
    if(!mount.current)return;
    const h=createSceneShell({container:mount.current,background:0x0b111d,cameraPosition:[0,0,4.5],cameraTarget:[0,0,0],minDistance:2.4,maxDistance:7,onUnavailable:setNotice,onContextLost:()=>setNotice('WebGL context lost. Reload this view.'),onFrame:(_dt,t)=>{
      const beat=pulse(t*rate/60%1)
      const {body,tip,narrowing}=parts.current
      if(body)body.scale.set(.85*(1-.07*beat),1.15*(1-.05*beat),.58*(1-.09*beat))
      if(tip){
        tip.position.y=-1.05+.08*beat
        tip.scale.set(.65-.05*beat,.9-.06*beat,.6-.04*beat)
      }
      if(narrowing)narrowing.scale.setScalar(1+.07*beat)
    }});
    if(!h)return;shell.current=h;sceneContent(h,parts);
    return()=>{h.dispose();shell.current=null;parts.current={}};
  },[]);
  const complete=(stage:string,task:string,text:string)=>{setState(s=>completeSubTask(stages,s,stage,task,Date.now()));setMessage(text);};
  const advanceGuide=(value:number)=>{setGuide(value);const mesh=parts.current.guide as THREE.Mesh|undefined;if(mesh){mesh.visible=value>0;mesh.geometry.setDrawRange(0,Math.floor((mesh.geometry.index?.count??0)*value/100));}if(value>=90&&state.activeStageId==='guide')complete('guide','position','Guide at the model target. Reveal the vessel with contrast.');};
  const reveal=()=>{if(state.activeStageId!=='contrast'){setMessage('Complete the current mentor task first.');return;}parts.current.contrast.visible=true;complete('contrast','inject','Vessel path revealed. Advance the wire across the amber ring.');};
  const advanceWire=(value:number)=>{setWire(value);const mesh=parts.current.wire as THREE.Mesh|undefined;if(mesh){mesh.visible=value>0;mesh.geometry.setDrawRange(0,Math.floor((mesh.geometry.index?.count??0)*value/100));}if(value>=75&&state.activeStageId==='wire')complete('wire','cross','Wire passed the model marker. Expand the balloon.');};
  const expand=()=>{if(state.activeStageId!=='balloon'){setMessage('Position the wire first.');return;}parts.current.balloon.visible=true;complete('balloon','expand','Target expanded. Deploy the model stent.');};
  const deploy=()=>{if(state.activeStageId!=='stent'){setMessage('Complete balloon expansion first.');return;}parts.current.stent.visible=true;parts.current.narrowing.visible=false;complete('stent','deploy','Stent visible. Run the visual flow review.');};
  const review=()=>{if(!state.stages.stent?.subTasks.deploy.completed){setMessage('Deploy the model stent first.');return;}parts.current.flow.visible=true;complete('stent','review','Visual flow review complete.');};
  const reset=()=>{setState(resetStageState(stages,Date.now()));setGuide(0);setWire(0);setFluoro(false);setMessage('Advance the guide with the first slider.');for(const id of ['guide','contrast','wire','balloon','stent','flow'])if(parts.current[id])parts.current[id].visible=false;if(parts.current.narrowing)parts.current.narrowing.visible=true;};
  return <SimShell title="Heart · PCI Stenting Prototype" subtitle="Interactive 3D heart, fixed device path, narrowing and visual flow sequence." disclaimer="Original schematic geometry for educational interaction only. Device motion, pressure, vessel anatomy and flow are not clinically validated." milestoneTag="Interactive prototype" onResetCamera={()=>shell.current?.resetCamera()} onResetSimulation={reset} onExit={onExit}>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
      <div className="lg:col-span-3"><StageChecklist defs={stages} state={state}/></div>
      <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-800 bg-[#0b111d] relative">
        {notice?<div style={{height:510}} className="grid place-items-center p-6 text-slate-100">{notice}</div>:<div ref={mount} style={{height:510}} className={`w-full ${fluoro?'grayscale contrast-125':''}`} aria-label="Interactive schematic heart scene"/>}
        <div className="absolute top-3 left-3 rounded bg-slate-950/75 px-2 py-1 text-[10px] tracking-wider text-cyan-200 pointer-events-none">{fluoro?'MODEL FLUOROSCOPY VIEW':'3D HEART MODEL'} · EDUCATIONAL</div>
        <div className="absolute top-3 right-3 rounded bg-slate-950/75 px-2 py-1 text-[10px] text-emerald-300 pointer-events-none">ECG ~ 72 BPM</div>
        <div className="absolute bottom-3 left-3 right-3 rounded-lg border border-white/10 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 pointer-events-none">{message}</div>
      </div>
      <div className="lg:col-span-3 space-y-3"><MentorPanel defs={stages} state={state} badge="Live"/><div className="rounded-xl bg-white border border-slate-200 p-3 text-xs text-slate-600"><strong className="text-slate-900">Target legend</strong><p className="mt-1">Amber ring: model narrowing<br/>White line: guidewire<br/>Gold mesh: model stent<br/>Green path: visual review</p></div></div>
    </div>
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 space-y-3 text-slate-100"><div className="flex flex-wrap items-center gap-2"><span className="text-[11px] font-bold tracking-wider text-cyan-200">DEVICE CONSOLE</span><ConsoleButton label={fluoro?'Return to 3D view':'Fluoroscopy view'} onClick={()=>setFluoro(v=>!v)}/><ConsoleButton label="Contrast" onClick={reveal} enabled={state.activeStageId==='contrast'}/><ConsoleButton label="Expand balloon" onClick={expand} enabled={state.activeStageId==='balloon'}/><ConsoleButton label="Deploy stent" onClick={deploy} enabled={state.activeStageId==='stent'&&!state.stages.stent?.subTasks.deploy.completed}/><ConsoleButton label="Visual flow check" onClick={review} enabled={Boolean(state.stages.stent?.subTasks.deploy.completed)}/></div><div className="grid sm:grid-cols-2 gap-3"><label className="text-xs">Guide position · {guide}%<input aria-label="Guide position" className="block w-full accent-cyan-400 mt-1" type="range" min="0" max="100" value={guide} onChange={e=>advanceGuide(Number(e.target.value))} disabled={state.activeStageId!=='guide'}/></label><label className="text-xs">Wire position · {wire}%<input aria-label="Wire position" className="block w-full accent-cyan-400 mt-1" type="range" min="0" max="100" value={wire} onChange={e=>advanceWire(Number(e.target.value))} disabled={state.activeStageId!=='wire'}/></label></div></div>
  </SimShell>;
}
