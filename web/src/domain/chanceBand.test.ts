import { describe, expect, it } from "vitest"
import { probabilities, band, bucket } from "./chanceBand.ts"
describe("guided guessing",()=>{
  it("keeps the nonuniform background and the endpoint",()=>{
    for(const p of [1,10,25,50,100]){
      const a=probabilities(p)
      expect(a.reduce((x,y)=>x+y)).toBe(1)
      expect(a.slice(0,4).reduce((x,y)=>x+y)).toBe(.5)
    }
    expect(bucket(1000)).toBe(19)
  })
  it("computes equal-tail binomial limits even for large samples",()=>{
    expect(band(0,.5)).toEqual([0,0])
    expect(band(1,.5)).toEqual([0,1])
    expect(band(100,.5)).toEqual([42,58])
    expect(band(10000,.5)).toEqual([4918,5082])
  })
})
