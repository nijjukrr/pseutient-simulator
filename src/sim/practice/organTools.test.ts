import {expect,it,vi} from 'vitest'
import * as T from 'three'
import {attachTools} from './organTools'
import type {SceneShellHandle} from '../shared/sceneShell'

it.each(['brain','heart','lungs'])('keeps an uneven cut, snips and stitches on moving %s tissue',organ=>{
  const canvas=document.createElement('canvas')
  canvas.setPointerCapture=vi.fn()
  canvas.getBoundingClientRect=()=>new DOMRect(0,0,600,600)
  const camera=new T.PerspectiveCamera(40,1,.01,10)
  camera.position.z=3
  camera.updateMatrixWorld()
  const controls={target:new T.Vector3(),update:()=>camera.updateMatrixWorld()}
  const h={renderer:{domElement:canvas},camera,controls,resetCamera:vi.fn()} as unknown as SceneShellHandle
  const model=new T.Group(),report=vi.fn(),onCut=vi.fn()
  const tools=attachTools(h,model,organ==='brain',report,onCut,organ==='lungs')
  const plane=new T.Mesh(new T.PlaneGeometry(2,2,24,24),new T.MeshPhysicalMaterial())
  model.add(plane)
  tools.register(plane)
  const pointer=(type:string,x:number,y:number)=>canvas.dispatchEvent(Object.assign(new MouseEvent('pointer'+type,{clientX:x,clientY:y}),{pointerId:1}))
  pointer('down',300,242)
  for(const y of [246,251,258,270,309,342])pointer('move',300,y)
  pointer('up',300,358)
  expect(onCut).toHaveBeenCalledWith(true)
  const wound=model.children[0]
  for(const tool of ['Scissors','Needle'] as const){
    tools.select(tool)
    for(let j=0;j<3;j++){
      tools.pulse(.3*j)
      const points=wound.children.slice(-2).map(obj=>{
        const mesh=obj as T.Mesh
        const p=mesh.getVertexPosition(0,new T.Vector3()).project(camera)
        return [300*(1+p.x),300*(1-p.y)] as const
      })
      pointer('down',...points[0])
      pointer('up',...points[1])
    }
  }
  expect(report).toHaveBeenLastCalledWith(expect.stringContaining('Three stitches'))
  tools.reset()
  expect(wound.children).toHaveLength(0)
  tools.dispose()
})
