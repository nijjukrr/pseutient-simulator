export type Region = 'Brain' | 'Heart' | 'Body' | 'Thorax'
export type Point = [number, number]
export const instruments = ['Scalpel','Scissors','Retractor','Dissector','Forceps','Clip','Suction','Needle'] as const
type Tool = typeof instruments[number]
type Action = 'release'|'remove'|'clamp'|'drain'|'repair'|'divide'|'graft'
export type Exercise = {name:string, target:string, actions:Action[], bend:number, x:number, y:number}
function exercise(name:string,target:string,bend:number,x:number,y:number,...actions:Action[]):Exercise {
  return {name,target,bend,x,y,actions}
}
export const cases:Record<Region,Exercise[]> = {
  Thorax:[
    exercise('Lung nodule excision','Lung nodule',26,326,275,'release','divide','remove'),
    exercise('Pleural drainage','Pleural pocket',-32,272,338,'divide','drain'),
    exercise('Bronchial repair','Bronchial opening',-21,286,260,'release','repair'),
    exercise('Lung biopsy','Tissue sample',38,342,316,'clamp','divide','remove'),
    exercise('Diaphragm patch','Diaphragm defect',-28,282,350,'graft','repair')
  ],
  Brain:[
    exercise('Aneurysm clipping','Vessel pouch',32,318,286,'release','clamp'),
    exercise('Hematoma evacuation','Clot',-38,272,332,'drain','remove'),
    exercise('Cyst removal','Cyst',18,334,320,'release','drain','remove'),
    exercise('Tumor excision','Nodule',-24,296,262,'divide','release','remove'),
    exercise('Dural repair','Membrane tear',42,328,344,'graft','repair')
  ],
  Heart:[
    exercise('Coronary bypass','Bypass track',-28,286,308,'release','graft','repair'),
    exercise('Valve repair','Valve',36,326,280,'divide','repair'),
    exercise('Septal patch','Septal opening',-45,260,330,'graft','repair'),
    exercise('Pericardial drainage','Fluid pocket',24,306,264,'divide','drain'),
    exercise('Mass removal','Cardiac mass',-20,310,342,'release','divide','remove')
  ],
  Body:[
    exercise('Appendectomy','Appendix',30,332,338,'release','clamp','divide','remove'),
    exercise('Gallbladder removal','Gallbladder',-32,280,262,'clamp','divide','remove'),
    exercise('Hernia repair','Wall defect',20,300,324,'release','graft','repair'),
    exercise('Abscess drainage','Fluid pocket',-30,268,310,'drain','release'),
    exercise('Bowel repair','Bowel segment',40,330,292,'divide','repair')
  ]
}
export type Task = {title:string,tool:Tool,path:Point[],kind:Action|'cut'|'snip'|'pull'|'close'}
export function seam(c:Exercise,y:number){return 300+c.bend*Math.cos((y-300)/112)}
export function sequence(c:Exercise):Task[]{
  const {x,y}=c
  const tasks:Task[]=[]
  function add(kind:Task['kind'],title:string,tool:Tool,...path:Point[]){tasks.push({kind,title,tool,path})}
  add('cut','Trace the opening','Scalpel',...Array.from({length:33},(_,i):Point=>[seam(c,108+i*12),108+i*12]))
  for(const h of [220,300,380]) add('snip','Snip strand '+(tasks.length)+' / 3','Scissors',[seam(c,h),h-26],[seam(c,h),h+26])
  for(const d of [-1,1]) add('pull',d<0?'Stretch left margin':'Stretch right margin','Retractor',[seam(c,300)+d*36,300],[seam(c,300)+d*141,300])
  for(const action of c.actions){
    switch(action){
      case 'release':add(action,'Separate the film','Dissector',[x-48,y+20],[x-32,y-39],[x+28,y-46]);break
      case 'clamp':add(action,'Fit the clip','Clip',[x-42,y+32],[x+34,y+32]);break
      case 'remove':add(action,'Lift the sample','Forceps',[x,y],[x+54,y-80]);break
      case 'drain':add(action,'Clear the pocket','Suction',[x-32,y-18],[x+30,y-15],[x-24,y+24],[x+24,y+26]);break
      case 'divide':add(action,'Trim the attachment','Scissors',[x-36,y+46],[x+36,y+46]);break
      case 'repair':add(action,'Join the edges','Needle',[x-42,y-22],[x+42,y-10],[x-40,y+12],[x+38,y+25]);break
      case 'graft':add(action,'Position the graft','Forceps',[x-64,y-66],[x,y]);break
    }
  }
  for(const h of [220,300,380]) add('close','Place stitch '+(h-140)/80+' / 3','Needle',[seam(c,h)-49,h-8],[seam(c,h)+49,h+8])
  return tasks
}
export function samples(path:Point[]){
  const result=[path[0]]
  for(let i=1;i<path.length;i++){
    const [x,y]=path[i-1],dx=path[i][0]-x,dy=path[i][1]-y
    const n=Math.ceil(Math.hypot(dx,dy)/5)
    for(let j=1;j<=n;j++)result.push([x+j*dx/n,y+j*dy/n] as Point)
  }
  return result
}
// Follow the path in order. Interpolate sparse pointer events without accepting shortcuts.
export function advance(track:Point[],index:number,from:Point,to:Point){
  for(const [x,y] of samples([from,to])){
    while(index<track.length && Math.hypot(x-track[index][0],y-track[index][1])<=16) index++
  }
  return index
}
