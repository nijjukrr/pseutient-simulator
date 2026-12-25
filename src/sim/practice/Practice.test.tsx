import {afterEach,expect,it,vi} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import Practice from './Practice'
import {cases,sequence,type Point} from './cases'

vi.mock('./field',()=>({field:()=>({update:vi.fn(),show:vi.fn(),play:vi.fn(),dispose:vi.fn()})}))
vi.mock('./OrganStudy',()=>({OrganStudy:()=> <div>Moving model</div>}))
afterEach(()=>{cleanup();vi.unstubAllGlobals()})

it.each(['Brain','Body','Heart','Thorax'] as const)('keeps all five %s operations selectable and completes a guided case',region=>{
  vi.stubGlobal('matchMedia',()=>({matches:false}))
  vi.stubGlobal('DOMPoint',class {
    x:number
    y:number
    constructor(x:number,y:number){this.x=x;this.y=y}
    matrixTransform(){return this}
  })
  render(<Practice region={region} navigate={vi.fn()}/>)
  const button=(name:string)=>screen.getByRole('button',{name})
  const operation=screen.getByRole('combobox',{name:'Operation'})
  for(const item of cases[region])expect(operation.textContent).toContain(item.name)
  if(region==='Brain'){
    expect(screen.queryByRole('button',{name:'Vessel study'})).toBeNull()
    fireEvent.click(button('Operate on brain'))
    expect(screen.getByText('Moving model')).toBeTruthy()
    fireEvent.click(button('Guided cases · 5'))
  }
  fireEvent.change(operation,{target:{value:'1'}})
  expect(screen.getByText('Inspect the target')).toBeTruthy()
  fireEvent.click(button('Start case'))
  const field=screen.getByLabelText('Operative field')
  Object.assign(field,{getScreenCTM:()=>({inverse:()=>({})}),setPointerCapture:vi.fn()})
  function pointer(type:string,[clientX,clientY]:Point){
    fireEvent(field,Object.assign(new MouseEvent('pointer'+type,{bubbles:true,clientX,clientY}),{pointerId:1}))
  }
  for(const [i,task] of sequence(cases[region][1]).entries()){
    if(i===1){
      fireEvent.click(button('Inspect target'))
      fireEvent.click(button('Deep field'))
      fireEvent.click(button('Resume practice'))
    }
    expect(screen.getByRole('heading').textContent).toBe(task.title)
    pointer('down',task.path[0])
    for(const p of task.path.slice(1))pointer('move',p)
    pointer('up',task.path.at(-1)!)
  }
  expect(screen.getByRole('heading').textContent).toBe('Case complete')
})
