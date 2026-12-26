import { describe, expect, it } from "vitest"
import {
  answer,
  EXACT,
  FIRST_THRESHOLD,
  FIRST_CUT,
  firstProbe,
  halving,
  isAbove200,
  isBelow200,
  isLevel,
  type NarrowingMethod,
  nextProbe,
  PRECISIONS,
  precisionLabel,
  precisionPhrase,
  type Range,
  rangeWords,
  settle,
  startRange,
  wordStatement
} from "./narrowing.ts"

// Answers truthfully for a level, whichever way each statement is worded,
// with the given method, and settles the range as the engine keeps it.
const read = (level: number, precision: number, words: (i: number) => boolean, method: NarrowingMethod = nextProbe) => {
  let range: Range = startRange
  let answered = 0
  let threshold = method({ range, precision, answered })
  const thresholds: Array<number> = []
  while (threshold !== null) {
    expect(Number.isInteger(threshold)).toBe(true)
    expect(threshold).toBeGreaterThan(range.lo)
    expect(threshold).toBeLessThan(range.hi)
    thresholds.push(threshold)
    const above = words(answered)
    const strong = above ? level > threshold : level <= threshold
    range = answer(range, { threshold, above }, strong)
    answered++
    threshold = method({ range, precision, answered })
  }
  return { range: settle(range), steps: answered, thresholds }
}

const LEVELS = [1, 10, 199, 200, 201, 310, 437, 540, 999, 1000]
const WORDINGS = [() => true, () => false, (i: number) => i % 2 === 0]

describe("narrowing", () => {
  it("offers within 100, within 10 and exact", () => {
    expect(PRECISIONS).toEqual([100, 10, 1])
    expect(PRECISIONS.map(precisionLabel)).toEqual(["Within 100", "Within 10", "Exact"])
    expect(precisionPhrase(10)).toBe("within 10")
    expect(precisionPhrase(EXACT)).toBe("to an exact number")
  })

  it("lands within the precision around the true level, however statements are worded", () => {
    for (const precision of [...PRECISIONS, 50, 25]) {
      for (const level of LEVELS) {
        for (const words of WORDINGS) {
          const { range } = read(level, precision, words)
          // A range above 199 is from 200 (the first cut, worded as the
          // 200 line), so it's measured from there.
          expect(range.hi - (range.lo === FIRST_CUT ? FIRST_THRESHOLD : range.lo)).toBeLessThanOrEqual(precision)
          expect(level).toBeGreaterThanOrEqual(range.lo)
          expect(level).toBeLessThanOrEqual(range.hi)
        }
      }
    }
  })

  it("narrows an exact reading down to the one number", () => {
    for (let level = 1; level <= 1000; level += 7) {
      expect(read(level, EXACT, () => true).range).toEqual({ lo: level, hi: level })
    }
    for (const level of LEVELS) {
      for (const words of WORDINGS) expect(read(level, EXACT, words).range).toEqual({ lo: level, hi: level })
    }
  })

  it("asks about 200 first, at every precision: a cut at 199 worded as the 200 line", () => {
    for (const precision of PRECISIONS) {
      expect(firstProbe(precision)).toBe(FIRST_CUT)
      expect(nextProbe({ range: startRange, precision, answered: 0 })).toBe(FIRST_CUT)
    }
    expect(FIRST_CUT).toBe(FIRST_THRESHOLD - 1)
    expect(wordStatement("{thing} calibrates {dir} {n}.", "X", true, FIRST_CUT)).toBe("X calibrates at or above 200.")
    expect(wordStatement("{thing} calibrates {dir} {n}.", "X", false, FIRST_CUT)).toBe("X calibrates below 200.")
    expect(wordStatement("{thing} calibrates {dir} {n}.", "X", true, 600)).toBe("X calibrates above 600.")
  })

  it("counts exactly 200 as 200 and above, guided as well as typed (Matt, 2026-12-18)", () => {
    for (const precision of PRECISIONS) {
      for (const words of WORDINGS) {
        const { range } = read(200, precision, words)
        expect(isAbove200(range)).toBe(true)
        expect(isBelow200(range)).toBe(false)
        expect(range.lo <= 200 && 200 <= range.hi).toBe(true)
        expect(isAbove200(read(199, precision, words).range)).toBe(false)
        expect(isBelow200(read(199, precision, words).range)).toBe(true)
      }
    }
    // An exact 200, typed or narrowed, is 200 and above.
    expect(isAbove200({ lo: 200, hi: 200 })).toBe(true)
    // Older guided readings cut at 200: their "up to 200" stays below, and
    // "above 200" stays above.
    expect(isBelow200({ lo: 100, hi: 200 })).toBe(true)
    expect(isAbove200({ lo: 200, hi: 300 })).toBe(true)
    expect(rangeWords({ lo: 199, hi: 300 })).toBe("from 200, up to 300")
  })

  it("takes a handful of statements: at most 4 within 100, 8 within 10, 12 exact", () => {
    const most = (precision: number) => Math.max(...LEVELS.map((level) => read(level, precision, () => true).steps))
    expect(most(100)).toBeLessThanOrEqual(4)
    expect(most(10)).toBeLessThanOrEqual(8)
    expect(most(EXACT)).toBeLessThanOrEqual(12)
  })

  it("keeps thresholds on the coarsest grid that still splits the range", () => {
    expect(halving({ range: { lo: 200, hi: 1000 }, precision: 100, answered: 1 })).toBe(600)
    expect(halving({ range: { lo: 200, hi: 300 }, precision: 100, answered: 3 })).toBeNull()
    expect(halving({ range: { lo: 200, hi: 250 }, precision: 10, answered: 4 })).toBe(225)
    expect(halving({ range: { lo: 200, hi: 225 }, precision: 10, answered: 5 })).toBe(215)
    expect(halving({ range: { lo: 210, hi: 225 }, precision: 10, answered: 6 })).toBe(220)
    expect(halving({ range: { lo: 210, hi: 220 }, precision: 10, answered: 7 })).toBeNull()
    expect(halving({ range: { lo: 210, hi: 215 }, precision: EXACT, answered: 7 })).toBe(213)
    expect(halving({ range: { lo: 212, hi: 214 }, precision: EXACT, answered: 8 })).toBe(213)
    expect(halving({ range: { lo: 212, hi: 213 }, precision: EXACT, answered: 9 })).toBeNull()
    // Old precisions in stored readings still narrow.
    expect(halving({ range: { lo: 200, hi: 225 }, precision: 25, answered: 5 })).toBeNull()
  })

  it("lets another method drop in: any NarrowingMethod drives a reading", () => {
    // A plain bisection that starts at 500, for the swap's sake.
    const bisect: NarrowingMethod = ({ precision, range: { hi, lo } }) =>
      hi - lo <= precision ? null : Math.floor((lo + hi) / 2)
    for (const level of LEVELS) expect(read(level, EXACT, () => true, bisect).range).toEqual({ lo: level, hi: level })
    expect(read(437, EXACT, () => true, bisect).thresholds[0]).toBe(500)
  })

  it("settles a range one wide to its number, and leaves wider ones", () => {
    expect(settle({ lo: 199, hi: 200 })).toEqual({ lo: 200, hi: 200 })
    expect(settle({ lo: 200, hi: 210 })).toEqual({ lo: 200, hi: 210 })
  })

  it("takes a whole number from 0 to 1000 by hand", () => {
    expect([0, 1, 200, 1000].every(isLevel)).toBe(true)
    expect([-1, 1001, 2.5, Number.NaN].some(isLevel)).toBe(false)
  })

  it("words a result and a statement", () => {
    expect(rangeWords({ lo: 200, hi: 300 })).toBe("above 200, up to 300")
    expect(rangeWords({ lo: 437, hi: 437 })).toBe("437")
    expect(wordStatement("Demo: {thing} reads {dir} {n}.", "tea", false, 300)).toBe("Demo: tea reads below 300.")
  })
})
