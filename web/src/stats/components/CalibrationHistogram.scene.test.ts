import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HttpApiClientError } from "effect/http-api"
import { Component } from "effect/ui"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import type { CalibrationStats, Histogram } from "#domain/CalibrationStats"
import { RetryItemStats } from "../queries/ItemStats.ts"
import { APPROVED_NOTE, CalibrationHistogramNoDeps, EMPTY_TEXT, WITHHELD_TEXT } from "./CalibrationHistogram.ts"

const courage = { kind: "topic", ref: "courage-id" }

const none: Histogram = {
  total: 0,
  split: { threshold: 200, above: 0, below: 0, total: 0 },
  resolutions: [100, 10, 1].map((precision) => ({ precision, total: 0, bins: [] }))
}

// Within 100, 10 and exact, and older readings within 50 (before
// 2026-12-18), which still show.
const official: Histogram = {
  total: 14,
  split: { threshold: 200, above: 11, below: 3, total: 14 },
  resolutions: [
    { precision: 100, total: 2, bins: [{ lo: 200, hi: 300, count: 2 }] },
    { precision: 50, total: 7, bins: [{ lo: 150, hi: 200, count: 3 }, { lo: 200, hi: 250, count: 4 }] },
    { precision: 10, total: 3, bins: [{ lo: 220, hi: 230, count: 3 }] },
    { precision: 1, total: 2, bins: [{ lo: 200, hi: 200, count: 1 }, { lo: 437, hi: 437, count: 1 }] }
  ]
}

const stats = (overrides: Partial<CalibrationStats> = {}): CalibrationStats => ({
  item: courage,
  filters: { calibrators: "all", tagged: "exclude", version: "all" },
  official,
  tagged: null,
  publicReadings: [],
  withheld: { official: false, tagged: false },
  ...overrides
})

const button = (name: string | RegExp) => HtmlLocator.role("button", { name })

const argsOf = (queryInfo: () => ReadonlyArray<{ readonly name: string; readonly args: unknown }>) =>
  queryInfo().find((q) => q.name === "stats")?.args

describe("CalibrationHistogram", () => {
  it.effect("shows the split of every reading first, with each resolution's count and Hawkins' level", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.expect(HtmlLocator.role("status")).toHaveText("Loading community calibrations…")
        .check(({ queryInfo }) =>
          assert.deepStrictEqual(argsOf(queryInfo), {
            params: courage,
            query: { calibrators: "all", tagged: "exclude", version: "all" }
          })
        )
        .loaded("stats", stats())
        .expect(HtmlLocator.role("heading", { name: "Community calibrations", level: 2 })).toExist()
        .expect(Locator.text("On Hawkins' Map of Consciousness, Courage is at 200.")).toExist()
        .expect(button("Above or below 200 · 14 readings")).toHaveAttribute("aria-pressed", "true")
        .expect(button("Within 100 · 2 readings")).toExist()
        .expect(button("Within 50 · 7 readings")).toExist()
        .expect(button("Within 10 · 3 readings")).toExist()
        .expect(button("Exact · 2 readings")).toExist()
        .expect(button(/^Within 25/)).toBeAbsent()
        .expect(Locator.text("Above or below 200 counts every reading, since each one first asks about 200.")).toExist()
        .expect(HtmlLocator.role("group", { name: /^Official community readings of Courage\. 14 readings: 3 below 200, 11 at 200 and above\.$/ }))
        .toExist()
        .expect(HtmlLocator.role("img", { name: "Below 200: 3 readings, 21%" })).toExist()
        .expect(HtmlLocator.role("img", { name: "200 and above: 11 readings, 79%" })).toExist()
        .expect(Locator.text("Counts all 14 readings, at every resolution.")).toExist()
        .expect(HtmlLocator.role("table", { name: "Official community readings of Courage", hidden: true })).toExist()
        .expect(Locator.text("Show the numbers as a table")).toExist()
    }))

  it.effect("shows a resolution's own readings, saying how many it counts and leaves out", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .click(button(/^Within 50/))
        .expect(button(/^Within 50/)).toHaveAttribute("aria-pressed", "true")
        .expect(button(/^Above or below 200/)).toHaveAttribute("aria-pressed", "false")
        .expect(HtmlLocator.role("img", { name: "150 to 200: 3 readings, 43%" })).toExist()
        .expect(HtmlLocator.role("img", { name: "200 to 250: 4 readings, 57%" })).toExist()
        .expect(Locator.text("Counts only the 7 readings made within 50, not the 7 readings made at other resolutions.")).toExist()
        .expect(Locator.text("Hawkins: Courage, 200")).toExist()
        // The resolution is drawn from the same data: no new request.
        .check(({ queryInfo }) => assert.deepStrictEqual(argsOf(queryInfo), { params: courage, query: { calibrators: "all", tagged: "exclude", version: "all" } }))
    }))

  it.effect("shows exact readings, and numbers entered by hand, each at its own number", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .click(button(/^Exact/))
        .expect(HtmlLocator.role("img", { name: "200: 1 reading, 50%" })).toExist()
        .expect(HtmlLocator.role("img", { name: "437: 1 reading, 50%" })).toExist()
        .expect(Locator.text("Counts only the 2 readings made to an exact number, not the 12 readings made at other resolutions.")).toExist()
        .expect(Locator.text("A number entered by hand counts as exact.", { exact: false })).toExist()
        .click(button(/^Within 10 /))
        .expect(HtmlLocator.role("img", { name: "220 to 230: 3 readings, 100%" })).toExist()
    }))

  it.effect("asks again for the readings the toggles choose: all readings or approved calibrators'", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        // The approved calibrators toggle replaced the by-hand one (Matt, 2026-12-18).
        .expect(HtmlLocator.role("group", { name: "Whose readings" })).toExist()
        .expect(HtmlLocator.role("group", { name: "Entered by hand" })).toBeAbsent()
        .expect(button("All readings")).toHaveAttribute("aria-pressed", "true")
        .expect(button("Without by-hand")).toBeAbsent()
        .click(button("Approved calibrators"))
        .loaded("stats", stats({ filters: { calibrators: "approved", tagged: "exclude", version: "all" } }))
        .expect(Locator.text(APPROVED_NOTE)).toExist()
        .click(button("Version B"))
        .loaded("stats", stats({ filters: { calibrators: "approved", tagged: "exclude", version: "B" } }))
        .expect(button("Approved calibrators")).toHaveAttribute("aria-pressed", "true")
        .expect(button("Version B")).toHaveAttribute("aria-pressed", "true")
        .check(({ queryInfo }) =>
          assert.deepStrictEqual(argsOf(queryInfo), { params: courage, query: { calibrators: "approved", tagged: "exclude", version: "B" } })
        )
        .click(button("All readings"))
        .loaded("stats", stats({ filters: { calibrators: "all", tagged: "exclude", version: "B" } }))
        .expect(Locator.text(APPROVED_NOTE)).toBeAbsent()
    }))

  it.effect("withholds the approved calibrators' chart while too few of them have read the item", () =>
    Effect.gen(function*() {
      const none = { total: 0, split: { threshold: 200, above: 0, below: 0, total: 0 }, resolutions: [] }
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .click(button("Approved calibrators"))
        .loaded("stats", stats({
          official: none,
          filters: { calibrators: "approved", tagged: "exclude", version: "all" },
          withheld: { official: true, tagged: false }
        }))
        .expect(Locator.text(WITHHELD_TEXT)).toExist()
        .expect(HtmlLocator.role("group", { name: /Official community readings/ })).toBeAbsent()
    }))

  it.effect("shows baseline-failed and permission-\"no\" readings apart, never in the official chart", () =>
    Effect.gen(function*() {
      const tagged = {
        total: 2,
        split: { threshold: 200, above: 1, below: 1, total: 2 },
        resolutions: [{ precision: 100, total: 2, bins: [{ lo: 100, hi: 200, count: 1 }, { lo: 300, hi: 400, count: 1 }] }],
        baselineFailed: 2,
        permissionNo: 1
      }
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .click(button("Show apart"))
        .check(({ queryInfo }) =>
          assert.deepStrictEqual(argsOf(queryInfo), { params: courage, query: { calibrators: "all", tagged: "include", version: "all" } })
        )
        .loaded("stats", stats({ tagged, filters: { calibrators: "all", tagged: "include", version: "all" } }))
        .expect(HtmlLocator.role("heading", { name: "Readings with a failed baseline or a \"no\" on permission", level: 3 })).toExist()
        .expect(Locator.text("2 readings with a failed baseline, 1 reading with a \"no\" on permission")).toExist()
        .expect(HtmlLocator.role("group", { name: /^Official community readings of Courage\. 14 readings/ })).toExist()
        .expect(HtmlLocator.role("group", { name: /^Readings of Courage with a failed baseline or a "no" on permission\. 2 readings/ }))
        .toExist()
    }))

  it.effect("draws an empty chart that says there's no data yet", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Grief" })
      s.loaded("stats", stats({ official: none }))
        .expect(Locator.text(EMPTY_TEXT)).toExist()
        .expect(HtmlLocator.role("img")).toBeAbsent()
        .expect(Locator.text("On Hawkins' Map of Consciousness, Grief is at 75.")).toExist()
        .click(button(/^Exact/))
        .expect(Locator.text(EMPTY_TEXT)).toExist()
        // No older resolution without readings.
        .expect(button(/^Within 50/)).toBeAbsent()
    }))

  it.effect("names the level, not the emotion, when the Map lists the item as a level's emotion", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Anxiety" })
      s.loaded("stats", stats())
        .expect(Locator.text("Hawkins' Map of Consciousness lists Anxiety as the emotion of Fear, a level at 100.")).toExist()
        .click(button(/^Within 50/))
        .expect(Locator.text("Hawkins: Fear, 100")).toExist()
        .expect(Locator.text("Anxiety, 100")).toBeAbsent()
    }))

  it.effect("says when only the chosen readings are missing", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .click(button("Version A"))
        .loaded("stats", stats({ official: none, filters: { calibrators: "all", tagged: "exclude", version: "A" } }))
        .expect(Locator.text("No readings match these choices yet")).toExist()
    }))

  it.effect("draws the empty chart, with no request, for a page without a catalog record", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: null, title: "Astrology" })
      s.expect(Locator.text(EMPTY_TEXT)).toExist()
        .expect(Locator.text("Once Astrology has its own record, its readings will show here.")).toExist()
        .expect(Locator.text("Hawkins' Map")).toBeAbsent()
        .check(({ queryInfo }) => assert.strictEqual(argsOf(queryInfo), undefined))
    }))

  it.effect("lists public readings, the first ten and the rest on request", () =>
    Effect.gen(function*() {
      const publicReadings = Array.from({ length: 12 }, (_, i) => ({
        name: i === 0 ? "ada" : "A member",
        lo: 200,
        hi: 300,
        precision: 100,
        finishedOn: `2026-12-${String(12 - i).padStart(2, "0")}`,
        official: i !== 1
      }))
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats({ publicReadings }))
        .expect(HtmlLocator.role("heading", { name: "Public readings", level: 3 })).toExist()
        .expect(Locator.text(": 200 to 300, within 100, on 2026-12-12")).toExist()
        .expect(Locator.text(" (a failed baseline or a \"no\" on permission)")).toHaveCount(1)
        .expect(Locator.text("Show 2 more readings")).toExist()
        .expect(HtmlLocator.role("listitem")).toHaveCount(10)
        .expect(HtmlLocator.role("listitem", { hidden: true })).toHaveCount(12)
    }))

  it.effect("lists an exact public reading as its number, never saying whether it was typed in", () =>
    Effect.gen(function*() {
      const base = { name: "ada", precision: 1, finishedOn: "2026-12-18", official: true }
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats({ publicReadings: [{ ...base, lo: 437, hi: 437 }, { ...base, lo: 212, hi: 212 }] }))
        // Only approved calibrators can type a number, so "entered by hand"
        // would say who is approved.
        .expect(Locator.text(": 437, to an exact number, on 2026-12-18")).toExist()
        .expect(Locator.text(": 212, to an exact number, on 2026-12-18")).toExist()
        .expect(Locator.text(": 437, entered by hand", { exact: false })).toBeAbsent()
    }))

  it.effect("says the list holds only the newest readings when it reaches the limit", () =>
    Effect.gen(function*() {
      const reading = { name: "ada", lo: 200, hi: 300, precision: 100, finishedOn: "2026-12-12", official: true }
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats({ publicReadings: Array.from({ length: 50 }, () => reading) }))
        .expect(Locator.text("The newest 50 readings by members who chose to share theirs, newest first.")).toExist()
        .expect(Locator.text("shared anonymously unless a member chose to make theirs public", { exact: false })).toExist()
    }))

  it.effect("has no public readings section when nobody shared theirs", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .expect(HtmlLocator.role("heading", { name: "Public readings" })).toBeAbsent()
    }))

  it.effect("offers to try again when the stats can't be loaded", () =>
    Effect.gen(function*() {
      const offline = new HttpApiClientError.HttpApiClientError({ kind: "TransportError" })
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loadFailed("stats", offline)
        .expect(HtmlLocator.role("alert")).toHaveText(
          "The community calibrations couldn't be loaded. Check your connection, then try again.Try again"
        )
        .click(button("Try again"))
        .expectExact(RetryItemStats.make({ kind: "topic", ref: "courage-id", filters: { calibrators: "all", tagged: "exclude", version: "all" } }))
        .resolve(RetryItemStats, Component.noop)
    }))

  it.effect("shows a tooltip for the bar under the pointer or focus", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .fire(HtmlLocator.role("img", { name: "200 and above: 11 readings, 79%" }), "focus")
        .expect(Locator.text("11 readings")).toExist()
        .fire(HtmlLocator.role("img", { name: "200 and above: 11 readings, 79%" }), "blur")
        .expect(Locator.text("11 readings")).toBeAbsent()
    }))
})
