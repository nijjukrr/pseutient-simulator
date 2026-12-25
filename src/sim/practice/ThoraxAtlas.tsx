import { useRef, useState, type PointerEvent } from 'react'
import { Box, Minus, Plus, RotateCcw, X, ArrowRight } from 'lucide-react'
import type { AppRoute } from '../../components/LayoutShell'
import {cases} from './cases'
import './thorax.css'

// Positions are percentages in each supplied illustration, before zoom and pan.
type Spot = [string,number,number,number?,number?]
const plates:{name:string,id:number,spots:Spot[]}[]=[
  {name:'Overview',id:2,spots:[
    ['Trachea',57,11],['Right lung',24,28],['Main bronchus',32,45,12],['Left lung',74,34],
    ['Bronchioles',74,56],['Rib',87,38,5],['Alveoli',73,76,11],['Alveoli',84,75,12,19],['Diaphragm',43,87],
    ['Overview',6.6,17.7,11],['Lungs',6.6,22.7,11],['Bronchi',6.6,27.6,11],['Bronchioles',6.6,32.4,11],['Alveoli',6.6,37.4,11],['Diaphragm',6.6,42.5,11],
    ['External',80.3,6,6],['Internal',86.4,6,6],['X-Ray',91.6,6,5],['Menu',97,6,4],
    ['Rotate',97.3,32,4,8],['Zoom',97.3,41,4,8],['Pan',97.3,49,4,8],['Isolate',97.3,57,4,8],['Reset',97.3,65,4,8]
  ]},
  {name:'Lungs',id:1,spots:[
    ['Lungs',6,29,11,8],['Bronchi',6,38,11,8],['Trachea',6,47,11,8],['Diaphragm',6,56,11,8],['Chest wall',6,65,11,8],
    ['Trachea',37,17],['Right lung',22,39],['Left lung',72,39],['Right bronchus',28,57,12],['Left bronchus',63,58,12],['Diaphragm',37,89,11],['Overview',97,4,4]
  ]},
  {name:'Bronchi',id:3,spots:[
    ['Lungs',3,24,5,8],['Bronchi',3,32,5,8],['Alveoli',3,41,5,8],['Blood supply',3,50,5,8],['Layers',3,59,5,8],['Learn more',3,68,5,8],
    ['Rotate',87,5,4,8],['Zoom',92,5,4,8],['Reset',97,5,4,8],['Internal',4,94,7,9],['External',11,94,7,9],['Isolate',89,93,6,10],['Learn more',96,93,6,10],
    ['Right lung',22,35],['Left lung',61,37],['Heart',48,70],['Diaphragm',42,88],['Trachea',48,21],['Right bronchus',28,51,10],['Left bronchus',62,57,10],['Bronchial wall',78,40,22,40],['Overview',7,4,13]
  ]},
  {name:'Internal',id:4,spots:[
    ['Respiratory system',7,19,12,9],['Cardiovascular system',7,29,12,9],['Digestive system',7,39,12,9],['Nervous system',7,48,12,9],['Muscular system',7,57,12,9],['Skeletal system',7,67,12,9],
    ['External',83,5,7],['Internal',90,5,7],['Fullscreen',97,5,4],['Zoom in',97,88,4,7],['Zoom out',97,95,4,7],
    ['Trachea',69,18],['Right lung',24,47],['Main bronchus',81,43,12],['Bronchioles',83,54,10],['Alveoli',89,67,12],['Left lung',85,78],['Heart',47,69],['Diaphragm',51,92]
  ]},
  {name:'Chest wall',id:5,spots:[
    ['Overview',94,8,10,7],['Lungs',94,16,10,7],['Heart',94,25,10,7],['Respiratory system',94,34,10,7],['Circulatory system',94,43,10,7],['Diaphragm',94,52,10,7],
    ['Right lung',20,28,10],['Left lung',79,28,10],['Bronchus',24,43,10],['Bronchiole',21,67,11],['Trachea',60,8],['Alveoli',79,54],['Alveoli',78,67,11,16],['Diaphragm',36,89,11],['Heart',51,62]
  ]},
  {name:'Respiration',id:6,spots:[
    ['Alveoli',87,20,24,35],['Bronchial wall',87,51,24,25],['Diaphragm',87,81,24,27],['Trachea',55,27],['Larynx',37,18],['Right lung',24,40],['Left lung',70,40],['Bronchi',49,51],['Bronchioles',68,54],['Alveoli',70,66],['Diaphragm',36,89,12]
  ]}
]
const subjects:Record<string,[number,number,number]> = {
  'Right lung':[32,46,0],'Left lung':[67,47,3],Trachea:[50,19,2],Bronchi:[50,39,2],
  Bronchioles:[66,57,3],Alveoli:[83,75,3],Diaphragm:[51,84,4],Rib:[81,48,1],
  Larynx:[47,17,2],'Bronchial wall':[79,42,2],'Right bronchus':[38,47,2],'Left bronchus':[52,49,2],
  'Main bronchus':[40,42,2],Bronchus:[36,47,2],Bronchiole:[31,68,3],Lungs:[50,50,0]
}
const clamp=(x:number,limit:number)=>Math.min(limit,Math.max(-limit,x))
type Props={choose:(index:number)=>void,rotate:(layer?:'External'|'X-Ray')=>void,navigate:(route:AppRoute)=>void}

export function ThoraxAtlas({choose,rotate,navigate}:Props){
  const [page,setPage]=useState(0),plate=plates[page]
  const [detail,setDetail]=useState('')
  const [zoom,setZoom]=useState(1)
  const [offset,setOffset]=useState([0,0])
  const stage=useRef<HTMLDivElement>(null)
  const drag=useRef<{x:number,y:number,id:number,origin:number[],moved:boolean}|null>(null)
  const reset=()=>{setZoom(1);setOffset([0,0]);setDetail('')}
  const show=(n:number)=>{reset();setPage(n)}
  const adjust=(delta:number)=>{
    const z=Math.min(4,Math.max(1,zoom+delta))
    setZoom(z);setOffset(offset.map(v=>clamp(v,50*(z-1))))
  }
  function open(name:string,x:number,y:number){
    if(name==='Rotate'||name==='Isolate')return rotate()
    if(name==='Zoom'||name==='Zoom in'||name==='Pan')return adjust(.5)
    if(name==='Zoom out')return adjust(-.5)
    if(name==='Reset')return reset()
    if(name==='Fullscreen')return document.fullscreenElement?document.exitFullscreen():stage.current?.closest('section')?.requestFullscreen()
    if(name==='Heart'||name==='Cardiovascular system'||name==='Circulatory system')return navigate('surgery-heart')
    if(name==='Digestive system')return navigate('surgery-dissection')
    if(name==='Nervous system')return navigate('surgery-aneurysm')
    if(name==='Learn more'||name==='Menu')return show(5)
    if(name==='Respiratory system')return show(0)
    if(name==='Blood supply')return show(4)
    if(name==='Layers')return show(3)
    if(name==='X-Ray'||name==='Skeletal system')return rotate('X-Ray')
    if(name==='External'||name==='Muscular system')return rotate('External')
    const next=plates.findIndex(p=>p.name===name)
    if(next>=0&&(next!==page||name==='Overview'))return show(next)
    const [cx,cy]=subjects[name]??[x,y]
    const useTarget=page===0||name==='Bronchial wall'||name==='Larynx'
    setZoom(1.8)
    setOffset([useTarget?cx:x,useTarget?cy:y].map(v=>clamp((50-v)*1.8,40)))
    setDetail(name)
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const d=drag.current
    if(!d||d.id!==e.pointerId||zoom===1)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(!d.moved&&Math.hypot(dx,dy)<4)return
    d.moved=true;e.currentTarget.setPointerCapture(e.pointerId)
    setOffset([dx/e.currentTarget.clientWidth,dy/e.currentTarget.clientHeight].map((v,i)=>clamp(d.origin[i]+100*v,50*(zoom-1))))
  }
  const related=subjects[detail]?.[2]??0
  return <div className="thorax">
    <div className="atlas-window">
      <div ref={stage} className="atlas-stage" style={{aspectRatio:plate.id===1||plate.id===6?'3/2':'16/9',touchAction:zoom>1?'none':'pan-y'}}
        onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY,id:e.pointerId,origin:offset,moved:false}}}
        onPointerMove={move} onPointerCancel={()=>drag.current=null} onPointerUp={()=>drag.current=null}>
        <div className="atlas-image" style={{transform:'translate('+offset[0]+'%,'+offset[1]+'%) scale('+zoom+')',cursor:zoom>1?'grab':'default'}}>
          <img draggable={false} alt={plate.name+' • labelled respiratory illustration'} src={'/thorax/'+plate.id+'.png'}/>
          {plate.spots.map(([name,x,y,w=8,h=5],i)=><button key={plate.id+'-'+i} title={name} aria-label={name} style={{left:x+'%',top:y+'%',width:w+'%',height:h+'%'}} onClick={()=>open(name,x,y)}/>)}
        </div>
      </div>
      {detail&&<div className="atlas-detail"><strong>{detail}</strong>
        <button onClick={()=>choose(related)}>{cases.Thorax[related].name} <ArrowRight size={15}/></button>
        <button aria-label="Close detail" onClick={reset}><X size={16}/></button>
      </div>}
    </div>
    <div className="atlas-nav">
      {plates.map((p,i)=><button key={p.id} aria-pressed={page===i} onClick={()=>show(i)}>{p.name}</button>)}
      <div><button onClick={()=>adjust(-.5)} disabled={zoom===1} aria-label="Decrease magnification"><Minus size={14}/></button>
        <output>{zoom.toFixed(1)}×</output><button onClick={()=>adjust(.5)} disabled={zoom===4} aria-label="Increase magnification"><Plus size={14}/></button>
        <button aria-label="Reset illustration" onClick={reset}><RotateCcw size={14}/></button></div>
      <button onClick={()=>rotate()}><Box size={16}/> 3D lungs</button>
    </div>
  </div>
}
