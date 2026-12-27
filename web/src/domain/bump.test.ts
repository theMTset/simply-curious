import { expect, it } from "vitest"
import { scan, repeated } from "./bump.ts"
const planted=(sequence:number,midpoint:number,n=100)=>({
  sequence,item:"demo",precision:10 as const,
  readings:Array.from({length:n},(_,i)=>({id:sequence+"-"+i,midpoint}))
})
it("keeps incomplete, overlapping, changed and shifted batches from confirming a planted peak",()=>{
  const a=planted(1,615)
  expect(scan(planted(0,615,99))).toBeNull()
  expect(scan(a)?.grade).toBe("strong once")
  expect(repeated(a,planted(2,615))).toBe(true)
  expect(repeated(a,{...a,sequence:2})).toBe(false)
  expect(repeated(a,planted(2,715))).toBe(false)
  expect(repeated(a,planted(0,615))).toBe(false)
  expect(repeated(a,{...planted(2,615),item:"different"})).toBe(false)
})
it("does not classify the uneven guided background itself as a discovery",()=>{
  const base=planted(1,0,128)
  const samples=base.readings.map(({id},i)=>({id,midpoint:i<64?25+50*Math.floor(i/16):225+50*Math.floor((i-64)/4)}))
  expect(scan({...base,readings:samples})?.grade).toBe("no signal")
})
