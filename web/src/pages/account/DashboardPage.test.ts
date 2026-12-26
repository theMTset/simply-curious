import { describe, expect, it } from "vitest"
import type { SavedReading } from "#domain/Reading"
import { dashboardStats, rangeCell, readingNotes } from "./DashboardPage.ts"

const saved = (id: string, over: Partial<SavedReading> = {}): SavedReading => ({
  id,
  thing: id,
  reference: "200",
  lo: 175,
  hi: 225,
  answered: 5,
  precision: 50,
  finishedAt: "2026-12-01T00:00:00.000Z",
  blind: true,
  baselineFailed: false,
  permissionNo: false,
  byHand: false,
  ...over
})

describe("dashboardStats", () => {
  it("counts real calibrations and practice apart, and matches only blind practice", () => {
    const stats = dashboardStats({
      real: { readings: [saved("r", { reference: null, finishedAt: "2026-12-03T00:00:00.000Z" })], total: 4 },
      practice: {
        readings: [saved("open", { blind: false }), saved("blind"), saved("far", { lo: 300, hi: 400 })],
        total: 3
      }
    })
    expect(stats).toEqual({ real: 4, practice: 3, last: "2026-12-03T00:00:00.000Z", matched: 1, comparable: 2 })
  })

  it("has no last reading before the first", () => {
    const empty = { readings: [], total: 0 }
    expect(dashboardStats({ real: empty, practice: empty }).last).toBeNull()
  })
})

describe("readingNotes", () => {
  it("names a failed baseline and a no on permission", () => {
    expect(readingNotes(saved("a"))).toBe("")
    expect(readingNotes(saved("a", { baselineFailed: true, permissionNo: true }))).toBe("Baseline didn't match · Permission tested Weak")
  })

  it("says a reading was entered by hand", () => {
    expect(readingNotes(saved("a", { byHand: true, lo: 437, hi: 437, precision: 1 }))).toBe("Entered by hand")
  })
})

describe("rangeCell", () => {
  it("shows a range, and an exact reading as its number", () => {
    expect(rangeCell({ lo: 300, hi: 350 })).toBe("300–350")
    expect(rangeCell({ lo: 437, hi: 437 })).toBe("437")
  })
})
