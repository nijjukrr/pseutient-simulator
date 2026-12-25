// One illustrative contraction with a slower release and a small secondary pulse.
export function pulse(phase:number){
  const wave=(center:number,width:number)=>Math.exp(-(((phase-center)/width)**2))
  return wave(.23,phase<.23?.085:.155)+.16*wave(.51,.065)
}
export const rate=72
