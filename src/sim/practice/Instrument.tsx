export function Instrument({tool,active,steel='steel'}:{tool:string,active:boolean,steel?:string}){
  const jaws=['Scissors','Forceps','Clip'].includes(tool)
  return <g transform="rotate(40)" fill={'url(#'+steel+')'} stroke="#546373" strokeWidth=".8">
    <path d="M51 -5 L114 -9 310 -14 310 14 114 9 51 5Z"/>
    {Array.from({length:12},(_,i)=><path key={i} d={'M'+(122+i*6)+' -8v16'} opacity=".55"/>)}
    {jaws?[-1,1].map(d=><path key={d} transform={'rotate('+d*(active?2:12)+' 53 0)'} d="M0 0 Q14 -6 54 -4 L102 4 101 8 54 3Z"/>):
    tool==='Scalpel'?<path d="M0 0 Q16 -17 46 -12 L79 -5 77 4 26 5Z"/>:
    tool==='Needle'?<path d="M0 0 Q2 32 55 0 Q5 24 0 0"/>:
    tool==='Retractor'?<path d="M0 -21H13V-5H68V5H13V21H0Z"/>:
    tool==='Dissector'?<path d="M0 0Q2 -6 15 -5L34 -3 62 -7 66 7 32 3 16 1Q1 6 0 0Z"/>:
    <path d="M0 -5H68V5H0Z M0 -5Q7 0 0 5Z"/>}
    <circle cx="54" cy="0" r="4"/>
  </g>
}
