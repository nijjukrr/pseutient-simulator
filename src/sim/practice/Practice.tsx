import {useEffect,useRef,useState,type ReactNode,type PointerEvent} from 'react'
import {Check,HelpCircle,Minus,Plus,RotateCcw,Maximize,Undo2} from 'lucide-react'
import {cases,sequence,samples,advance,instruments,seam,type Point,type Region,type Exercise} from './cases'
import {field} from './field'
import {HeartStudy} from './HeartStudy'
import './practice.css'

function Instrument({tool,active}:{tool:string,active:boolean}){
  const jaws=['Scissors','Forceps','Clip'].includes(tool)
  return <g transform="rotate(40)" fill="url(#steel)" stroke="#546373" strokeWidth=".8">
    <path d="M51 -5 L114 -9 310 -14 310 14 114 9 51 5Z"/>
    {Array.from({length:12},(_,i)=><path key={i} d={'M'+(122+i*6)+' -8v16'} opacity=".55"/>)}
    {jaws?[-1,1].map(d=><path key={d} transform={'rotate('+d*(active?2:12)+' 53 0)'} d="M0 0 Q14 -6 54 -4 L102 4 101 8 54 3Z"/>):
    tool==='Scalpel'?<path d="M0 0 Q16 -17 46 -12 L79 -5 77 4 26 5Z"/>:
    tool==='Needle'?<path d="M0 0 Q2 32 55 0 Q5 24 0 0"/>:
    tool==='Retractor'?<path d="M0 -21H13V-5H68V5H13V21H0Z"/>:
    <rect x="0" y="-5" width="68" height="10" rx="5"/>}
    <circle cx="54" cy="0" r="4"/>
  </g>
}
function Session({region,c,visible}:{region:Region,c:Exercise,visible:boolean}){
  const [inspect,setInspect]=useState(false)
  const [motion,setMotion]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [magnification,setMagnification]=useState(1.5)
  const [tasks]=useState(()=>sequence(c))
  const [step,setStep]=useState(0),[tool,setTool]=useState<typeof instruments[number]>('Scalpel')
  const [help,setHelp]=useState(true),[zoom,setZoom]=useState(1),[note,setNote]=useState('')
  const [tip,setTip]=useState<Point>([392,200]),[count,setCount]=useState(0)
  const [error,setError]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null),view=useRef<ReturnType<typeof field>|null>(null)
  const drag=useRef<{id:number,last:Point,n:number}|null>(null)
  const task=tasks[step],track=task?samples(task.path):[],fraction=count/(track.length||1)
  const end=task?.path.at(-1)
  const closure=tasks.findIndex(t=>t.kind==='close')
  useEffect(()=>{
    if(!canvas.current)return
    try{view.current=field(canvas.current,region,c,tasks)}
    catch(reason){console.error(reason);queueMicrotask(()=>setError(true))}
    return ()=>view.current?.dispose()
  },[c,region,tasks])
  useEffect(()=>view.current?.update(inspect?6:step,inspect?0:fraction),[step,fraction,inspect])
  useEffect(()=>view.current?.play(motion&&visible),[motion,visible])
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
  return <div className="lab-grid">
    <div className="lab-list"><small>PROCEDURE</small>
      {tasks.map((t,i)=><div key={i} aria-current={step===i?'step':undefined}>{i<step?<Check size={14}/>:String(i+1).padStart(2,'0')} {t.title}</div>)}
    </div>
    <div className="lab-main">
      <div className="lab-field">
        <canvas ref={canvas} style={{width:scale*100+'%',height:scale*100+'%',left:-origin[0]/size*100+'%',top:-origin[1]/size*100+'%'}}/>
        {!inspect&&
        <svg style={{pointerEvents:error?'none':'auto'}} viewBox={[...origin,size,size].join(' ')} aria-label="Operative field" onPointerDown={start} onPointerMove={e=>move(e)} onPointerUp={e=>move(e,true)} onPointerCancel={cancel}>
          <defs><linearGradient id="steel" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#304758"/><stop offset=".28" stopColor="#bfd7e8"/><stop offset=".4" stopColor="white"/><stop offset=".65" stopColor="#889fac"/><stop offset="1" stopColor="#233948"/></linearGradient></defs>
          {step>0&&[220,300,380].map((h,i)=>step<=i+1?<path key={h} d={'M'+(seam(c,h)-43)+' '+h+'q43 11 86 0'} fill="none" stroke="#ffe5ce" strokeWidth="6"/>:null)}
          {completed.map((t,i)=>(t.kind==='close'||(step<closure&&['repair','clamp'].includes(t.kind)))&&<polyline key={i} points={t.path.join(' ')} stroke={t.kind==='clamp'?'#c9d5e2':'#17354b'} fill="none" strokeWidth={t.kind==='clamp'?11:4}/>)}
          {step>=6&&step<closure&&help&&<text x={c.x} y={c.y-87} textAnchor="middle" fill="white" stroke="#201826" strokeWidth="5" paintOrder="stroke" fontSize="16">{c.target}</text>}
          {task&&end&&help&&<g fill="none" strokeLinecap="round">
            <polyline points={task.path.join(' ')} stroke="#172735aa" strokeWidth="7"/>
            <polyline points={task.path.join(' ')} stroke="white" strokeDasharray="5 9" strokeWidth="3"/>
            <polyline points={track.slice(0,count).join(' ')} stroke="#65ffe0" strokeWidth="4"/>
            <circle cx={end[0]} cy={end[1]} r="10" stroke="white" strokeWidth="3"/>
            <circle cx={track[0][0]} cy={track[0][1]} r="12" fill="#52f7cd" stroke="#103747" strokeWidth="3"/>
            <circle cx={track[0][0]} cy={track[0][1]} r="17" stroke="#94ffe7" strokeWidth="2"><animate attributeName="r" values="14;23;14" dur="1.6s" repeatCount="indefinite"/></circle>
          </g>}
          {task&&<g transform={'translate('+tip.join(' ')+')'}><Instrument tool={tool} active={!!count}/></g>}
        </svg>}
        {error&&<p>3D view unavailable. Enable WebGL and reload.</p>}
      </div>
      {inspect?<div className="lab-caption">{c.target} · Inspection only</div>:<div className="lab-tools">{instruments.map(t=><button key={t} aria-pressed={tool===t} onClick={()=>{cancel();setTool(t);setNote('')}}><svg viewBox="-15 -22 116 107"><Instrument tool={t} active={false}/></svg>{t}</button>)}</div>}
    </div>
    <div className="lab-mentor">
      <small>MICROSCOPE</small>
      <div className="lab-controls">
        <button aria-pressed={inspect} onClick={()=>{cancel();setInspect(!inspect)}}>{inspect?'Resume practice':'Inspect target'}</button>
        <button onClick={()=>setMotion(!motion)}>{motion?'Pause pulse':'Play pulse'}</button>
      </div>
      <div><button aria-label="Zoom out" onClick={()=>adjust(-.25)}><Minus size={14}/></button> {scale}× <button aria-label="Zoom in" onClick={()=>adjust(.25)}><Plus size={14}/></button></div>
      {inspect?<p>Preview of the exposed target. Your practice step is saved while you inspect.</p>:<>
      <small>MENTOR　 {Math.round((step+fraction)/tasks.length*100)}%</small>
      <progress value={step+fraction} max={tasks.length}/>
      <h3>{task?.title??'Case complete'}</h3>
      <p aria-live="polite">{note|| (help?hint:task?.tool??hint)}</p>
      <button aria-pressed={help} onClick={()=>{setHelp(!help);setNote('')}}><HelpCircle size={15}/> Help {help?'on':'off'}</button>
      {help&&task&&<p>{({cut:'Hold down and trace the curve to open the practice surface.',snip:'Cross one pale strand at a time.',pull:'Pull the edge outward and release at the ring.',close:'Draw across both edges to tighten the thread.'} as Record<string,string>)[task.kind]??'Follow the marked path on the '+c.target.toLowerCase()+'.'}</p>}
      <button disabled={!step} onClick={()=>{jump(step-1);setZoom(1)}}><Undo2 size={14}/> Undo</button>
      <button onClick={()=>{jump(0);setZoom(1)}}><RotateCcw size={14}/> Restart</button>
      </>}
    </div>
  </div>
}
export default function Practice({region,children}:{region:Region,children:ReactNode}){
  const [heart,setHeart]=useState(false)
  const [index,setIndex]=useState(0),[classic,setClassic]=useState(false)
  const root=useRef<HTMLElement>(null)
  return <section ref={root} className="practice">
    <header><strong>{region} surgery</strong><select aria-label="Operation" value={index} onChange={e=>{setIndex(Number(e.target.value));setClassic(false);setHeart(false)}}>{cases[region].map((c,i)=><option value={i} key={c.name}>{i+1}　{c.name}</option>)}</select>
    {region==='Heart'&&<button className="heart-toggle" onClick={()=>setHeart(!heart)}>{heart?'Back to case':'Beating heart'}</button>}
    {!heart&&<button onClick={()=>setClassic(!classic)}>{classic?'Guided operations':({Heart:'PCI stenting',Brain:'Vessel study',Body:'Atlas dissection'})[region]}</button>}
    <button aria-label="Fullscreen" onClick={()=>document.fullscreenElement?document.exitFullscreen():root.current?.requestFullscreen()}><Maximize size={16}/></button></header>
    {heart&&<HeartStudy/>}
    <div hidden={heart}>{classic?<div className="bg-white p-3 text-slate-900">{children}</div>:<Session key={region+index} region={region} c={cases[region][index]} visible={!heart}/>}</div>
    <footer>Practice model · Simplified anatomy and gestures for simulation only</footer>
  </section>
}
