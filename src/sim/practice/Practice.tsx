import {useEffect,useRef,useState,type ReactNode,type PointerEvent} from 'react'
import {Cutaway} from './Anatomy'
import {layers,colors} from './layers'
import type {AppRoute} from '../../components/LayoutShell'
import {rate} from './pulse'
import {Brain,Scissors,HeartPulse,Activity,Tags,Eye,EyeOff,Layers,ListChecks,GraduationCap,Play,Pause,ScanEye,ArrowLeft,Check,HelpCircle,Minus,Plus,RotateCcw,Maximize,Undo2} from 'lucide-react'
import {cases,sequence,samples,advance,instruments,seam,type Point,type Region,type Exercise} from './cases'
import {field} from './field'
import {ThoraxAtlas} from './ThoraxAtlas'
import {Stethoscope} from 'lucide-react'
import {OrganStudy} from './OrganStudy'
import './practice.css'

import {Instrument} from './Instrument'
function Session({region,c,choose}:{region:Region,c:Exercise,choose:(index:number)=>void}){
  const [inspect,setInspect]=useState(true)
  const [hidden,setHidden]=useState<number[]>([])
  const [labels,setLabels]=useState(region==='Body')
  const [previewTool,setPreviewTool]=useState<typeof instruments[number]>(region==='Brain'?'Dissector':'Scalpel')
  const [motion,setMotion]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [magnification,setMagnification]=useState(region==='Brain'?1.25:1)
  const [tasks]=useState(()=>sequence(c))
  const [step,setStep]=useState(0),[tool,setTool]=useState<typeof instruments[number]>('Scalpel')
  const [help,setHelp]=useState(true),[zoom,setZoom]=useState(1),[note,setNote]=useState('')
  const [tip,setTip]=useState<Point>([c.x+24,c.y-30]),[count,setCount]=useState(0)
  const [error,setError]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null),view=useRef<ReturnType<typeof field>|null>(null)
  const drag=useRef<{id:number,last:Point,n:number}|null>(null)
  const task=tasks[step],track=task?samples(task.path):[],fraction=count/(track.length||1)
  const end=task?.path.at(-1)
  const closure=tasks.findIndex(t=>t.kind==='close')
  const list=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const panel=list.current
    const row=panel?.querySelector<HTMLElement>('[aria-current]')
    if(panel&&row&&panel.scrollHeight>panel.clientHeight){
      panel.scrollTop+=row.getBoundingClientRect().top-panel.getBoundingClientRect().top-panel.clientHeight/2
    }
  },[step])
  useEffect(()=>{
    if(!canvas.current)return
    try{view.current=field(canvas.current,region,c,tasks)}
    catch(reason){console.error(reason);queueMicrotask(()=>setError(true))}
    return ()=>view.current?.dispose()
  },[c,region,tasks])
  useEffect(()=>view.current?.update(inspect?6:step,inspect?0:fraction),[step,fraction,inspect])
  useEffect(()=>view.current?.play(motion),[motion])
  useEffect(()=>view.current?.show(hidden),[hidden])
  function cancel(){drag.current=null;setCount(0)}
  function jump(i:number){cancel();setStep(i);setNote('');setTool(tasks[i]?.tool??'Scalpel')}
  function point(e:PointerEvent<SVGSVGElement>):Point{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
    return [p.x,p.y]
  }
  function start(e:PointerEvent<SVGSVGElement>){
    if(!task||drag.current||e.button!==0)return
    const p=point(e);setTip(p)
    if(tool!==task.tool){setNote('Select '+task.tool+' for this step.');return}
    if(Math.hypot(p[0]-track[0][0],p[1]-track[0][1])>16){setNote('Start on the mint dot. Turn on Help to see it.');return}
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current={id:e.pointerId,last:p,n:0};setNote('')
  }
  function move(e:PointerEvent<SVGSVGElement>,finish=false){
    const p=point(e);setTip(p)
    const stroke=drag.current
    if(!stroke||stroke.id!==e.pointerId)return
    stroke.n=advance(track,stroke.n,stroke.last,p);stroke.last=p
    setCount(stroke.n)
    if(finish){
      if(stroke.n===track.length)jump(step+1)
      else{cancel();setNote('Trace the full line in one drag. Follow each bend to the white ring.')}
    }
  }
  const completed=tasks.slice(0,step)
  const focus=inspect?[c.x,c.y]:task?.kind==='cut'?[300,300]:track[Math.floor(track.length/2)]??[300,300]
  const scale=inspect?magnification:zoom
  const size=600/scale
  const adjust=(delta:number)=>inspect?setMagnification(Math.min(3,Math.max(1,scale+delta))):setZoom(Math.min(task?.kind==='cut'?1.25:2,Math.max(1,zoom+delta)))
  const origin=focus.map(v=>Math.min(600-size,Math.max(0,v-size/2)))
  const hint=task?'Drag '+task.tool+' from the mint dot to the white ring.':'All tasks complete.'
  const body=region==='Body'
  const angle=body?61:region==='Brain'?34:10
  const exposed=inspect||(step>=6&&step<closure)
  const phase=step===tasks.length?5:step===0?0:step<4?1:step<6?2:step<closure?3:4
  const phases=['Incision','Dissection','Retraction',c.name,'Closure','Complete']
  const toolForView=inspect?previewTool:tool
  const toggleView=()=>{cancel();setInspect(!inspect);setTip([c.x+24,c.y-30]);setNote('');setHidden([])}
  const selectTool=(t:typeof instruments[number])=>{
    cancel();setNote('')
    if(inspect)setPreviewTool(t)
    else setTool(t)
  }
  useEffect(()=>{
    function shortcut(event:KeyboardEvent){
      if(event.altKey||event.ctrlKey||event.metaKey||event.repeat||event.target instanceof HTMLSelectElement)return
      const instrument=instruments[Number(event.key)-1]
      if(instrument){
        drag.current=null;setCount(0);setNote('')
        if(inspect)setPreviewTool(instrument)
        else setTool(instrument)
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[inspect])
  const title=inspect?'Inspect the target':task?.title??'Case complete'
  const guidance=({cut:'Hold down and trace the curve to open the practice surface.',snip:'Cross one pale strand at a time.',pull:'Pull the edge outward and release at the ring.',close:'Draw across both edges to tighten the thread.'} as Record<string,string>)[task?.kind]??'Follow the marked path on the '+c.target.toLowerCase()+'.'
  return <>
    <div className="lab-grid">
    <aside className="lab-left">
      <div className="lab-heading"><Layers size={16}/> Surgical modules</div>
      <div className="lab-section">{region==='Brain'?'Neurosurgery':body?'Abdominal surgery':region==='Thorax'?'Thoracic surgery':'Cardiac surgery'} <span>05</span></div>
      <div className="lab-cases">{cases[region].map((item,i)=><button key={item.name} aria-pressed={item===c} onClick={()=>choose(i)}><span>{String(i+1).padStart(2,'0')}</span>{item.name}</button>)}</div>
      <div className="lab-heading"><ListChecks size={16}/> Procedure <span>{step}/{tasks.length}</span></div>
      <div className="lab-list" ref={list}>{tasks.map((t,i)=><div key={i} aria-current={step===i?'step':undefined}><span>{i<step?<Check size={12}/>:i+1}</span>{t.title}</div>)}</div>
    </aside>
    <div className="lab-main">
      <div className="lab-controls">
        <button aria-label="Zoom out" disabled={scale<=1} onClick={()=>adjust(-.25)}><Minus size={14}/></button>
        <output>{scale.toFixed(2)}×</output>
        <button aria-label="Zoom in" disabled={scale>=(inspect?3:task?.kind==='cut'?1.25:2)} onClick={()=>adjust(.25)}><Plus size={14}/></button>
        <button aria-label="Reset zoom" onClick={()=>{setZoom(1);setMagnification(1)}}><RotateCcw size={14}/></button>
        <button aria-pressed={labels&&scale===1&&exposed} onClick={()=>{if(!exposed){cancel();setInspect(true)}setLabels(!exposed||scale!==1||!labels);setMagnification(1);setZoom(1)}}><Tags size={14}/> Labels</button>
        <button onClick={()=>setMotion(!motion)}>{motion?<Pause size={13}/>:<Play size={13}/>} Pulse</button>
        <button aria-pressed={inspect} onClick={toggleView}><ScanEye size={15}/>{inspect?'Preview':'Inspect target'}</button>
      </div>
      <div className={'lab-stage '+(body?'body-stage':'scope-stage')}>
      <div className="lab-field" style={{transform:'translate(-50%, -50%) rotate('+angle+'deg)'}}>
        <canvas ref={canvas} style={{width:scale*100+'%',height:scale*100+'%',left:-origin[0]/size*100+'%',top:-origin[1]/size*100+'%'}}/>
        <svg style={{pointerEvents:error?'none':'auto'}} viewBox={[...origin,size,size].join(' ')} aria-label="Operative field" onPointerDown={e=>{if(!inspect)start(e)}} onPointerMove={e=>move(e)} onPointerUp={e=>move(e,true)} onPointerCancel={cancel}>
          <defs><linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#304758"/><stop offset=".28" stopColor="#bfd7e8"/><stop offset=".4" stopColor="white"/><stop offset=".65" stopColor="#889fac"/><stop offset="1" stopColor="#233948"/></linearGradient></defs>
          {exposed&&<Cutaway region={region} c={c} labels={labels} hidden={hidden} angle={angle} scale={scale}/>}
          {!inspect&&<>
          {step>0&&[220,300,380].map((h,i)=>step<=i+1?<path key={h} d={'M'+(seam(c,h)-43)+' '+h+'q43 11 86 0'} fill="none" stroke="#ffe5ce" strokeWidth="6"/>:null)}
          {completed.map((t,i)=>(t.kind==='close'||(step<closure&&['repair','clamp'].includes(t.kind)))&&<polyline key={i} points={t.path.join(' ')} stroke={t.kind==='clamp'?'#c9d5e2':'#17354b'} fill="none" strokeWidth={t.kind==='clamp'?11:4}/>)}
          {task&&end&&help&&<g fill="none" strokeLinecap="round">
            <polyline points={task.path.join(' ')} stroke="#172735aa" strokeWidth="7"/>
            <polyline points={task.path.join(' ')} stroke="white" strokeDasharray="5 9" strokeWidth="3"/>
            <polyline points={track.slice(0,count).join(' ')} stroke="#65ffe0" strokeWidth="4"/>
            <circle cx={end[0]} cy={end[1]} r="10" stroke="white" strokeWidth="3"/>
            <circle cx={track[0][0]} cy={track[0][1]} r="12" fill="#52f7cd" stroke="#103747" strokeWidth="3"/>
            <circle cx={track[0][0]} cy={track[0][1]} r="17" stroke="#94ffe7" strokeWidth="2"><animate attributeName="r" values="14;23;14" dur="1.6s" repeatCount="indefinite"/></circle>
          </g>}
          </>}
          {(task||inspect)&&<g transform={'translate('+tip.join(' ')+') rotate('+((body?-31:34)-angle-40)+') scale('+(1/scale)+')'}><Instrument tool={toolForView} active={!!count}/></g>}
        </svg>
      </div>
      {error&&<p role="alert">3D view unavailable. Enable WebGL and reload.</p>}
      </div>
      <div className="lab-caption"><strong>{inspect?'Target · '+c.target:title}</strong><span>{inspect?'Preview only · Start to use the tools':note|| (help?hint:task?.tool??hint)}</span></div>
      <div className="lab-tools">{instruments.map((t,i)=><button key={t} aria-pressed={toolForView===t} onClick={()=>selectTool(t)}><small>{i+1}</small><svg viewBox="-15 -22 116 107"><defs><linearGradient id={'metal'+i} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#889cac"/><stop offset=".5" stopColor="white"/><stop offset="1" stopColor="#91a8be"/></linearGradient></defs><Instrument tool={t} active={false} steel={'metal'+i}/></svg>{t}</button>)}</div>
    </div>
    <aside className="lab-right">
      <div className="lab-monitor">
        <div><Activity size={15}/> Simulated pulse <b>{motion?rate+' bpm':'Paused'}</b></div>
        <svg viewBox="0 0 180 30" aria-hidden="true"><g style={{animationPlayState:motion?'running':'paused'}}>{[0,90,180].map(x=><path key={x} transform={'translate('+x+' 0)'} d="M0 18H14Q19 11 24 18H31L34 22 38 1 42 28 46 18H54Q62 6 70 18H90" fill="none" stroke="currentColor" strokeWidth="1.5"/>)}</g></svg>
      </div>
      <div className="lab-heading"><Layers size={15}/> Anatomical layers</div>
      <div className="lab-layers">{layers[region].map((name,i)=><button key={name} aria-pressed={!hidden.includes(i)} onClick={()=>{
        if(!inspect){cancel();setInspect(true)}
        setHidden(hidden.includes(i)?hidden.filter(n=>n!==i):[...hidden,i])
      }}>{hidden.includes(i)?<EyeOff size={14}/>:<Eye size={14}/>}<i style={{backgroundColor:colors[i]}}/>{name}</button>)}</div>
      <div className="lab-mentor">
        <div className="lab-heading"><GraduationCap size={17}/> Mentor <span>{Math.round((step+fraction)/tasks.length*100)}%</span></div>
        <progress value={step+fraction} max={tasks.length}/>
        <h3>{title}</h3>
        <p aria-live="polite">{inspect?'Explore the exposed '+c.target.toLowerCase()+'. Toggle layers or zoom in. '+(step?'Your current step is saved.':'Start the case to make the first cut.'):note||(task?help?guidance:task.tool:'All steps completed. Restart or choose another case.')}</p>
        {inspect?<button className="lab-primary" disabled={error} onClick={toggleView}><Play size={14}/>{step?'Resume practice':'Start case'}</button>:<>
        <button aria-pressed={help} onClick={()=>{setHelp(!help);setNote('')}}><HelpCircle size={15}/> Help {help?'on':'off'}</button>
        <button disabled={!step} onClick={()=>{jump(step-1);setZoom(1)}}><Undo2 size={14}/> Undo</button>
        <button onClick={()=>{jump(0);setZoom(1)}}><RotateCcw size={14}/> Restart</button>
        </>}
      </div>
    </aside>
    </div>
    <div className="lab-timeline">{phases.map((name,i)=><div key={name} aria-current={phase===i?'step':undefined} className={phase>i?'passed':''}><span>{i<phase?<Check size={12}/>:i+1}</span>{name}</div>)}</div>
  </>
}

const regions=[
  ['Thorax','surgery-thorax',Stethoscope],
  ['Brain','surgery-aneurysm',Brain],['Heart','surgery-heart',HeartPulse],['Body','surgery-dissection',Scissors]
] as const
export default function Practice({region,children,navigate}:{region:Region,children?:ReactNode,navigate:(route:AppRoute)=>void}){
  const thorax=region==='Thorax'
  const [layer,setLayer]=useState<'External'|'X-Ray'|undefined>()
  const [mode,setMode]=useState<'guided'|'direct'|'classic'|'atlas'|'rotate'>(thorax?'atlas':region==='Heart'?'direct':'guided')
  const [index,setIndex]=useState(0)
  const root=useRef<HTMLElement>(null)
  function choose(i:number){setIndex(i);setMode('guided')}
  return <section ref={root} className="practice">
    <header>
      <button onClick={()=>navigate('dashboard')} title="Return to dashboard"><ArrowLeft size={16}/> Portal</button>
      <strong><Activity size={23}/>Pseutient <em> Surgery</em></strong>
      <nav>{regions.map(([name,route,Icon])=><button key={name} aria-pressed={region===name} onClick={()=>navigate(route)}><Icon size={17}/>{name==='Thorax'?'Respiratory':name+' Surgery'}</button>)}</nav>
      <button aria-label="Fullscreen" onClick={()=>document.fullscreenElement?document.exitFullscreen():root.current?.requestFullscreen()}><Maximize size={16}/></button>
    </header>
    <div className="lab-modes">
      {thorax&&<button aria-pressed={mode==='atlas'} onClick={()=>setMode('atlas')}>Respiratory atlas</button>}
      <button aria-pressed={mode==='guided'} onClick={()=>setMode('guided')}>Guided cases · 5</button>
      {region!=='Body'&&<button aria-pressed={mode==='direct'||mode==='rotate'} onClick={()=>setMode('direct')}>{thorax?'Operate on lungs':region==='Heart'?'Operate on beating heart':'Operate on brain'}</button>}
      {region==='Body'&&children&&<button aria-pressed={mode==='classic'} onClick={()=>setMode('classic')}>Atlas dissection</button>}
      <select aria-label="Operation" value={mode==='guided'?index:''} onChange={e=>choose(Number(e.target.value))}>
        <option disabled value="">Choose a guided case</option>
        {cases[region].map((c,i)=><option value={i} key={c.name}>{i+1}　{c.name}</option>)}
      </select>
    </div>
    {mode==='atlas'?<ThoraxAtlas choose={choose} rotate={value=>{setLayer(value);setMode('rotate')}} navigate={navigate}/>:mode==='direct'||mode==='rotate'?<OrganStudy key={region+mode} brain={region==='Brain'} lungs={thorax} initialRotate={mode==='rotate'} layer={mode==='rotate'?layer:undefined}/>:mode==='classic'?<div className="bg-white p-3 text-slate-900">{children}</div>:<Session key={region+index} region={region} c={cases[region][index]} choose={choose}/>}
    <footer>Educational simulation only · Simplified anatomy and gestures</footer>
  </section>
}
