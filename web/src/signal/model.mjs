import {nextProbe} from '../domain/narrowing.ts'
const bin=x=>Math.floor((x-1)/25)
const empty=()=>Array(40).fill(0)
const probe=(lo,hi,answered)=>nextProbe({range:{lo,hi},answered,precision:1})
export const expected=empty()
function walk(lo,hi,d,p){
 const t=probe(lo,hi,d)
 if(t===null){expected[bin(hi)]+=p;return}
 walk(lo,t,d+1,p/2)
 walk(t,hi,d+1,p/2)
}
walk(0,1000,0,1)
export function sample({n,seed,signal}){
 let x=seed
 const rand=()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)
 const bins=empty()
 for(let i=0;i<n;i++){
 const inject=rand()<.12, peak=Math.round(612+(rand()+rand()+rand()-1.5)*65)
 let lo=0,hi=1000,d=0,t
 while((t=probe(lo,hi,d++))!==null){
 const positive=rand()<.5,strong=rand()<.5
 if(positive===strong)lo=t
 else hi=t
 }
 bins[bin(signal&&inject?peak:hi)]++
 }
 return bins
}
