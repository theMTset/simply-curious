import { describe, expect, it } from "vitest"
import { answer, FIRST_THRESHOLD, nextThreshold, PRECISIONS, startRange, wordStatement, type Range } from "./narrowing.ts"

// Answers truthfully for a level, whichever way each statement is worded.
const read = (level: number, precision: number, words: (i: number) => boolean) => {
  let range: Range = startRange
  let threshold: number | null = FIRST_THRESHOLD
  let steps = 0
  while (threshold !== null) {
    const above = words(steps)
    const strong = above ? level > threshold : level <= threshold
    range = answer(range, { threshold, above }, strong)
    steps++
    threshold = nextThreshold(range, precision)
  }
  return { range, steps }
}

describe("narrowing", () => {
  it("lands within the precision around the true level, however statements are worded", () => {
    for (const precision of PRECISIONS) {
      for (const level of [10, 199, 200, 201, 310, 540, 999]) {
        for (const words of [() => true, () => false, (i: number) => i % 2 === 0]) {
          const { range } = read(level, precision, words)
          expect(range.hi - range.lo).toBeLessThanOrEqual(precision)
          expect(level).toBeGreaterThanOrEqual(range.lo)
          expect(level).toBeLessThanOrEqual(range.hi)
        }
      }
    }
  })

  it("takes about six statements at 25 points", () => {
    expect(read(420, 25, () => true).steps).toBeLessThanOrEqual(7)
  })

  it("keeps thresholds on the 25-point grid and inside the range", () => {
    expect(nextThreshold({ lo: 200, hi: 1000 }, 25)).toBe(600)
    expect(nextThreshold({ lo: 200, hi: 250 }, 25)).toBe(225)
    expect(nextThreshold({ lo: 200, hi: 225 }, 25)).toBeNull()
  })

  it("words a statement", () => {
    expect(wordStatement("Demo: {thing} reads {dir} {n}.", "tea", false, 300)).toBe("Demo: tea reads below 300.")
  })
})
