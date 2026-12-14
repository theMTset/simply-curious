import { describe, expect, it } from "vitest"
import { lessCalibratedPool, POOL_MIN } from "./items.ts"

// `n` items named 0..n-1, each with the count `countOf` gives it.
const items = (n: number, countOf: (i: number) => number = (i) => i) =>
  Array.from({ length: n }, (_, i) => ({ item: i, count: countOf(i) }))
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

describe("the less-calibrated pool", () => {
  it(`holds every item when there are ${POOL_MIN} or fewer`, () => {
    expect(lessCalibratedPool([])).toEqual([])
    expect(lessCalibratedPool(items(1))).toEqual([0])
    expect(lessCalibratedPool(items(7, (i) => 100 * i))).toEqual(range(7))
    expect(lessCalibratedPool(items(POOL_MIN))).toEqual(range(POOL_MIN))
  })

  it(`never holds fewer than ${POOL_MIN} items`, () => {
    // A quarter of 21 or 40 is under 20: the pool is the 20 least read.
    expect(lessCalibratedPool(items(POOL_MIN + 1))).toEqual(range(POOL_MIN))
    expect(lessCalibratedPool(items(40))).toEqual(range(POOL_MIN))
    // One item far below the rest is never the pool on its own.
    expect(lessCalibratedPool(items(500, (i) => (i === 0 ? 0 : 1000 + i)))).toHaveLength(125)
  })

  it("holds the lowest quarter by reading count once that's more than the minimum", () => {
    expect(lessCalibratedPool(items(100))).toEqual(range(25))
    expect(lessCalibratedPool(items(101))).toEqual(range(26))
    // The order items come in doesn't matter, only their counts.
    const shuffled = items(100, (i) => (i * 37) % 100)
    expect(lessCalibratedPool(shuffled).map((i) => (i * 37) % 100).sort((a, b) => a - b)).toEqual(range(25))
  })

  it("keeps every item tied with the last one in, so equal counts aren't split by order", () => {
    // Everything unread: the whole catalog is the pool.
    expect(lessCalibratedPool(items(2000, () => 0))).toHaveLength(2000)
    // 10 read once, 30 read twice, 60 read more: the 25 least read reach
    // into the twice-read, so all 30 of those are in.
    const counts = (i: number) => (i < 10 ? 1 : i < 40 ? 2 : 3 + i)
    expect(lessCalibratedPool(items(100, counts))).toEqual(range(40))
  })
})
