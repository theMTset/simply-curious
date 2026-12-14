import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HttpApiClientError } from "effect/http-api"
import { Component } from "effect/ui"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import type { CalibrationStats, Histogram } from "#domain/CalibrationStats"
import { RetryItemStats } from "../queries/ItemStats.ts"
import { CalibrationHistogramNoDeps, EMPTY_TEXT } from "./CalibrationHistogram.ts"

const courage = { kind: "topic", ref: "courage-id" }

const none: Histogram = {
  total: 0,
  split: { threshold: 200, above: 0, below: 0, total: 0 },
  resolutions: [100, 50, 25].map((precision) => ({ precision, total: 0, bins: [] }))
}

const official: Histogram = {
  total: 12,
  split: { threshold: 200, above: 9, below: 3, total: 12 },
  resolutions: [
    { precision: 100, total: 2, bins: [{ lo: 200, hi: 300, count: 2 }] },
    { precision: 50, total: 7, bins: [{ lo: 150, hi: 200, count: 3 }, { lo: 200, hi: 250, count: 4 }] },
    { precision: 25, total: 3, bins: [{ lo: 225, hi: 250, count: 3 }] }
  ]
}

const stats = (overrides: Partial<CalibrationStats> = {}): CalibrationStats => ({
  item: courage,
  filters: { audience: "all", tagged: "exclude", version: "all" },
  official,
  tagged: null,
  publicReadings: [],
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
            query: { audience: "all", tagged: "exclude", version: "all" }
          })
        )
        .loaded("stats", stats())
        .expect(HtmlLocator.role("heading", { name: "Community calibrations", level: 2 })).toExist()
        .expect(Locator.text("On Hawkins' Map of Consciousness, Courage is at 200.")).toExist()
        .expect(button("Above or below 200 · 12 readings")).toHaveAttribute("aria-pressed", "true")
        .expect(button("Within 100 · 2 readings")).toExist()
        .expect(button("Within 50 · 7 readings")).toExist()
        .expect(button("Within 25 · 3 readings")).toExist()
        .expect(Locator.text("Above or below 200 counts every reading, since each one first asks about 200.")).toExist()
        .expect(HtmlLocator.role("group", { name: /^Official community readings of Courage\. 12 readings: 3 below 200, 9 at 200 and above\.$/ }))
        .toExist()
        .expect(HtmlLocator.role("img", { name: "Below 200: 3 readings, 25%" })).toExist()
        .expect(HtmlLocator.role("img", { name: "200 and above: 9 readings, 75%" })).toExist()
        .expect(Locator.text("Counts all 12 readings, at every resolution.")).toExist()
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
        .expect(Locator.text("Counts only the 7 readings made within 50, not the 5 readings made at other resolutions.")).toExist()
        .expect(Locator.text("Hawkins: Courage, 200")).toExist()
        // The resolution is drawn from the same data: no new request.
        .check(({ queryInfo }) => assert.deepStrictEqual(argsOf(queryInfo), { params: courage, query: { audience: "all", tagged: "exclude", version: "all" } }))
    }))

  it.effect("asks again for the readings the toggles choose", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .click(button("Signed in"))
        .loaded("stats", stats({ filters: { audience: "signedIn", tagged: "exclude", version: "all" } }))
        .click(button("Version B"))
        .loaded("stats", stats({ filters: { audience: "signedIn", tagged: "exclude", version: "B" } }))
        .expect(button("Signed in")).toHaveAttribute("aria-pressed", "true")
        .expect(button("Version B")).toHaveAttribute("aria-pressed", "true")
        .check(({ queryInfo }) =>
          assert.deepStrictEqual(argsOf(queryInfo), { params: courage, query: { audience: "signedIn", tagged: "exclude", version: "B" } })
        )
        .click(button("Not signed in"))
        .loaded("stats", stats({ filters: { audience: "signedOut", tagged: "exclude", version: "B" } }))
        .click(button("Both"))
        .check(({ queryInfo }) =>
          assert.deepStrictEqual(argsOf(queryInfo), { params: courage, query: { audience: "signedOut", tagged: "exclude", version: "all" } })
        )
        .loaded("stats", stats({ filters: { audience: "signedOut", tagged: "exclude", version: "all" } }))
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
          assert.deepStrictEqual(argsOf(queryInfo), { params: courage, query: { audience: "all", tagged: "include", version: "all" } })
        )
        .loaded("stats", stats({ tagged, filters: { audience: "all", tagged: "include", version: "all" } }))
        .expect(HtmlLocator.role("heading", { name: "Readings with a failed baseline or a \"no\" on permission", level: 3 })).toExist()
        .expect(Locator.text("2 readings with a failed baseline, 1 reading with a \"no\" on permission")).toExist()
        .expect(HtmlLocator.role("group", { name: /^Official community readings of Courage\. 12 readings/ })).toExist()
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
        .click(button(/^Within 25/))
        .expect(Locator.text(EMPTY_TEXT)).toExist()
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
        .loaded("stats", stats({ official: none, filters: { audience: "all", tagged: "exclude", version: "A" } }))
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
        .expectExact(RetryItemStats.make({ kind: "topic", ref: "courage-id", filters: { audience: "all", tagged: "exclude", version: "all" } }))
        .resolve(RetryItemStats, Component.noop)
    }))

  it.effect("shows a tooltip for the bar under the pointer or focus", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibrationHistogramNoDeps, { item: courage, title: "Courage" })
      s.loaded("stats", stats())
        .fire(HtmlLocator.role("img", { name: "200 and above: 9 readings, 75%" }), "focus")
        .expect(Locator.text("9 readings")).toExist()
        .fire(HtmlLocator.role("img", { name: "200 and above: 9 readings, 75%" }), "blur")
        .expect(Locator.text("9 readings")).toBeAbsent()
    }))
})
