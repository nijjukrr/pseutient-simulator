import {seam,type Exercise,type Region} from './cases'

import {layers} from './layers'

export function Cutaway({region,c,hidden,labels,angle,scale}:{region:Region,c:Exercise,hidden:number[],labels:boolean,angle:number,scale:number}){
  const body=region==='Body'
  const edge=(y:number)=>seam(c,y)-141*Math.pow(1-((y-300)/202)**2,.43)
  const marks=[
    [edge(248)-18,248,-145,-92],
    [edge(340)+9,340,-145,-62],
    [edge(364)+25,364,-145,-32],
    [c.x+69,c.y+39,-133,75],
    [seam(c,365)-77,365,-143,38],
    [c.x,c.y,-123,3]
  ]
  const radians=angle*Math.PI/180
  return <g pointerEvents="none">
    {body&&[-1,1].map(d=><g key={d} transform={'translate('+(seam(c,300)+d*122)+' 300) scale('+d+' 1)'}>
      <path d="M-6 -25 Q-22 0 -6 25 L26 30 Q48 32 65 16 L256 13 V-13 L65 -16 Q48 -32 26 -30Z" fill="#361519" opacity=".45" transform="translate(-3 6)"/>
      <path d="M-6 -25 Q-22 0 -6 25 L26 30 Q48 32 65 16 L256 13 V-13 L65 -16 Q48 -32 26 -30Z" fill="url(#steel)" stroke="#475765"/>
      <path d="M-6 -25 Q-22 0 -6 25 L14 27 Q5 0 14 -27Z" fill="#455868" opacity=".6"/>
      <path d="M14 -27 Q5 0 14 27" stroke="white" fill="none" strokeWidth="2"/>
    </g>)}
    {labels&&scale===1&&marks.map(([x,y,labelX,labelY],i)=>{
      const dx=labelX-((x-300)*Math.cos(radians)-(y-300)*Math.sin(radians))
      const dy=labelY-((x-300)*Math.sin(radians)+(y-300)*Math.cos(radians))
      if(hidden.includes(i)||(!body&&i>0&&i<3))return null
      const name=layers[region][i]??c.target
      const w=name.length*5.6+15
      return <g key={name} transform={'translate('+x+' '+y+') rotate('+(-angle)+') scale('+(1/scale)+')'}>
        <path d={'M0 0L'+dx+' '+dy} stroke="#ffffffcc" fill="none" strokeWidth="1"/>
        <circle r="2.8" fill="white" stroke="#293549"/>
        <rect x={dx-w/2} y={dy-10} width={w} height="19" rx="4" fill="#100f18d9" stroke="#ffffff66" strokeWidth=".7"/>
        <text x={dx} y={dy+3} textAnchor="middle" fill="white" fontSize="10" fontWeight="500">{name}</text>
      </g>
    })}
  </g>
}
