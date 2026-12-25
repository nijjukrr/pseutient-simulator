import {describe,it,expect} from 'vitest'
import {cases,sequence,samples,advance} from './cases'

describe('guided surgery gestures',()=>{
  for(const c of Object.values(cases).flat()){
    it(c.name+' can be traced with sparse pointer events',()=>{
      for(const task of sequence(c)){
        const track=samples(task.path)
        const start=track[0]
        expect(advance(track,0,start,start)).toBeLessThan(track.length)
        expect(advance(track,0,track[track.length-1],start)).toBeLessThan(track.length)
        let index=0
        for(let i=1;i<task.path.length;i++){
          index=advance(track,index,task.path[i-1],task.path[i])
        }
        expect(index).toBe(track.length)
        expect(track.every(([x,y])=>Math.hypot(x-300,y-300)<275)).toBe(true)
      }
    })
  }
  it('rejects a straight shortcut through a curved repair',()=>{
    const repair=sequence(cases.Heart[0]).find(t=>t.kind==='repair')!
    const track=samples(repair.path)
    expect(advance(track,0,track[0],track.at(-1)!)).toBeLessThan(track.length)
  })
})
