// Sandbox protocol, for planted-data checks only. No PR or publication path.
// One predeclared item and precision; 19 overlapping 100-point windows.
// One-sided normal tail probabilities for 3 and 5 sigma respectively.
import { bucket, probabilities } from "./chanceBand.ts"
const HINT = 0.0013498980316300957
const STRONG = 2.866515718791933e-7

// Sum from the observed count using a log probability for the initial term.
// Below the mode we only need to know that the corrected tail cannot qualify.
function tail(n: number, k: number, p: number) {
  if (k === 0 || p === 1 || k <= Math.floor((n+1)*p)) return 1
  if (p === 0) return 0
  let log = k*Math.log(p)+(n-k)*Math.log1p(-p)
  for(let i=1;i<=Math.min(k,n-k);i++) log+=Math.log((n-i+1)/i)
  let term=Math.exp(log)
  let sum=term
  for(let i=k;i<n;i++){
    term *= (n-i)/(i+1)*p/(1-p)
    sum += term
  }
  return sum
}
export interface ClosedSample {
  readonly sequence:number
  readonly item:string
  readonly precision:1|10|100
  readonly readings:ReadonlyArray<{readonly id:string;readonly midpoint:number}>
}
export function scan(s:ClosedSample){
  const n=s.readings.length
  if(n<100 || new Set(s.readings.map(r=>r.id)).size!==n) return null
  const p=probabilities(s.precision)
  const counts=p.map(()=>0)
  for(const r of s.readings){
    if(!r.id||!Number.isFinite(r.midpoint)||r.midpoint<0||r.midpoint>1000)return null
    const j=bucket(r.midpoint)
    if(!p[j])return null
    counts[j]=counts[j]!+1
  }
  const spots=p.length-1
  let from=0, corrected=1
  for(let i=0;i<spots;i++){
    const chance=spots*tail(n,counts[i]!+counts[i+1]!,p[i]!+p[i+1]!)
    if(chance<corrected){from=i*50;corrected=chance}
  }
  return {from,corrected,grade:corrected<=STRONG?"strong once":corrected<=HINT?"hint":"no signal"}
}
export function repeated(a:ClosedSample,b:ClosedSample){
  if(a.item!==b.item||a.sequence>=b.sequence||a.precision!==b.precision)return false
  const ids=new Set(a.readings.map(r=>r.id))
  if(b.readings.some(r=>ids.has(r.id)))return false
  const first=scan(a), second=scan(b)
  return first?.grade==="strong once" && second?.grade==="strong once" && first.from===second.from
}
