import { describe, expect, it } from "vitest"
import type { Histogram } from "#domain/CalibrationStats"
import {
  COLUMNS,
  columnBars,
  countAxis,
  EXACT_WIDTH,
  rangeLabel,
  resolutionCounting,
  resolutionSummary,
  splitBars,
  splitCounting,
  tooltipAlign,
  xOf
} from "./chart.ts"

const histogram: Histogram = {
  total: 12,
  split: { threshold: 200, above: 9, below: 3, total: 12 },
  resolutions: [
    { precision: 100, total: 2, bins: [{ lo: 200, hi: 300, count: 2 }] },
    { precision: 50, total: 7, bins: [{ lo: 150, hi: 200, count: 3 }, { lo: 200, hi: 250, count: 4 }] },
    { precision: 25, total: 3, bins: [{ lo: 225, hi: 250, count: 3 }] }
  ]
}

describe("calibration histogram geometry", () => {
  it("rounds the count axis to clean steps, at most four", () => {
    expect(countAxis(0)).toEqual({ top: 1, ticks: [0] })
    expect(countAxis(3)).toEqual({ top: 3, ticks: [0, 1, 2, 3] })
    expect(countAxis(7)).toEqual({ top: 8, ticks: [0, 2, 4, 6, 8] })
    expect(countAxis(16)).toEqual({ top: 20, ticks: [0, 5, 10, 15, 20] })
    expect(countAxis(230)).toEqual({ top: 300, ticks: [0, 100, 200, 300] })
  })

  it("draws a column per range, as wide as the range, with a 2px gap", () => {
    const [a, b] = columnBars(histogram.resolutions[1]!)
    expect(a).toMatchObject({ key: "150-200", label: "150 to 200", count: 3 })
    expect(a!.x).toBeCloseTo(xOf(150) + 1)
    expect(a!.x + a!.width).toBeCloseTo(xOf(200) - 1)
    expect(b!.x - (a!.x + a!.width)).toBeCloseTo(2)
    expect(b!.height).toBeGreaterThan(a!.height)
  })

  it("draws an exact reading as a narrow column centered on its number, and a 10-wide range at its width", () => {
    const [exact] = columnBars({ precision: 1, total: 2, bins: [{ lo: 437, hi: 437, count: 2 }] })
    expect(exact).toMatchObject({ key: "437-437", label: "437", count: 2, width: EXACT_WIDTH })
    expect(exact!.x + exact!.width / 2).toBeCloseTo(xOf(437))
    const [ten] = columnBars({ precision: 10, total: 1, bins: [{ lo: 220, hi: 230, count: 1 }] })
    expect(ten).toMatchObject({ label: "220 to 230" })
    expect(ten!.x + ten!.width).toBeCloseTo(xOf(230) - 1)
    expect(rangeLabel(200, 200)).toBe("200")
  })

  it("leaves empty ranges and empty views undrawn", () => {
    expect(columnBars({ precision: 25, total: 0, bins: [] })).toEqual([])
    expect(columnBars({ precision: 50, total: 1, bins: [{ lo: 0, hi: 50, count: 0 }, { lo: 50, hi: 100, count: 1 }] })).toHaveLength(1)
  })

  it("opens a tooltip inward for a bar near either edge of the scale", () => {
    const at = (level: number) => tooltipAlign((xOf(level) / COLUMNS.width) * 100)
    expect(at(0)).toBe("start")
    expect(at(500)).toBe("center")
    expect(at(1000)).toBe("end")
  })

  it("splits every reading at 200 as two bars, longest for the larger side", () => {
    const [below, above] = splitBars(histogram)
    expect(below).toMatchObject({ label: "Below 200", count: 3 })
    expect(above).toMatchObject({ label: "200 and above", count: 9 })
    expect(above!.width).toBeGreaterThan(below!.width)
  })
})

describe("calibration histogram words", () => {
  it("says the split counts every reading, and a resolution only its own", () => {
    expect(splitCounting(histogram)).toBe("Counts all 12 readings, at every resolution.")
    expect(resolutionCounting(histogram, histogram.resolutions[1]!)).toBe(
      "Counts only the 7 readings made within 50, not the 5 readings made at other resolutions."
    )
    expect(resolutionCounting(histogram, { precision: 25, total: 0, bins: [] })).toBe("Counts only readings made within 25.")
  })

  it("sums a resolution up for its accessible name", () => {
    expect(resolutionSummary(histogram.resolutions[1]!)).toBe(
      "7 readings made within 50, in 2 ranges; the most, 4, from 200 to 250."
    )
    expect(resolutionSummary({ precision: 100, total: 0, bins: [] })).toBe("No readings made within 100 yet.")
    expect(resolutionSummary({ precision: 1, total: 0, bins: [] })).toBe("No readings made to an exact number yet.")
  })
})
