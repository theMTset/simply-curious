import { describe, expect, it } from "vitest"
import { readBaseline, regressions, RULES, scan } from "./effect-check.mjs"

describe("Effect usage check (EFFECT.md)", () => {
  it("adds no new code outside the Effect patterns (see `npm run check:effect` for where)", () => {
    expect(regressions(scan().counts, readBaseline())).toEqual([])
  })

  it("has a baseline for every rule", () => {
    const baseline = readBaseline()
    for (const rule of RULES) expect(typeof baseline[rule.id], rule.id).toBe("number")
  })

  it("flags a count above the baseline and passes one at or below it", () => {
    const counts = Object.fromEntries(RULES.map((r) => [r.id, 0]))
    expect(regressions(counts, {})).toEqual([])
    expect(regressions({ ...counts, "math-random": 1 }, {}).map((r) => r.id)).toEqual(["math-random"])
    expect(regressions({ ...counts, "server-throw": 3 }, { "server-throw": 3 })).toEqual([])
  })
})
