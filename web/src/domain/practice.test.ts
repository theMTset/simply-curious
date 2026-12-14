import { describe, expect, it } from "vitest"
import { baselineItems, baselinePassed, distanceFromReference, SESSION_LENGTHS } from "./practice.ts"
import { MAX_SESSION_ITEMS } from "./Reading.ts"

describe("practice", () => {
  it("passes the baseline only when every answer matches", () => {
    const expected = baselineItems.map((item) => item.expected)
    expect(baselineItems.length).toBe(4)
    expect(baselinePassed(expected)).toBe(true)
    expect(baselinePassed(expected.slice(0, 3))).toBe(false)
    expect(baselinePassed(expected.map((r) => (r === "strong" ? "weak" : "strong")))).toBe(false)
  })

  it("measures how far a reading landed from the published level", () => {
    expect(distanceFromReference({ lo: 175, hi: 225, reference: "200" })).toBe(0)
    expect(distanceFromReference({ lo: 250, hi: 300, reference: "200" })).toBe(50)
    expect(distanceFromReference({ lo: 100, hi: 150, reference: "200" })).toBe(50)
    expect(distanceFromReference({ lo: 100, hi: 150, reference: null })).toBeNull()
  })

  it("offers sessions from a single item up to the most a session holds", () => {
    expect(SESSION_LENGTHS[0]).toBe(1)
    expect(Math.max(...SESSION_LENGTHS)).toBe(MAX_SESSION_ITEMS)
    expect([...SESSION_LENGTHS].sort((a, b) => a - b)).toEqual([...new Set(SESSION_LENGTHS)])
  })
})
