import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator, Story } from "effect/ui/testing"
import { levels } from "#domain/hawkins"
import { homeSections } from "#domain/home"
import { levelDetail, levelLabel, MapBars, MapBarsMessage, nextIndex } from "./MapBars.ts"

const courage = levels.findIndex((l) => l.name === "Courage")
const bar = (name: string) => HtmlLocator.role("button", { name: new RegExp(`^${name},`) })
const active = Locator.className("is-active")

describe("MapBars", () => {
  it("moves along the levels with the arrow keys, Home and End, without wrapping", () => {
    assert.strictEqual(nextIndex(0, "ArrowDown"), 1)
    assert.strictEqual(nextIndex(0, "ArrowRight"), 1)
    assert.strictEqual(nextIndex(3, "ArrowUp"), 2)
    assert.strictEqual(nextIndex(0, "ArrowUp"), 0)
    assert.strictEqual(nextIndex(levels.length - 1, "ArrowDown"), levels.length - 1)
    assert.strictEqual(nextIndex(5, "Home"), 0)
    assert.strictEqual(nextIndex(5, "End"), levels.length - 1)
    assert.strictEqual(nextIndex(5, "Tab"), 5)
  })

  it.effect("lists every level as a labelled bar, with the threshold between power and force", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MapBars, {})
      s.expect(HtmlLocator.role("list", { name: homeSections.map.barsTitle })).toExist()
        .expect(HtmlLocator.role("button")).toHaveCount(levels.length)
        .expect(Locator.text(homeSections.map.threshold)).toExist()
        .expect(Locator.text(homeSections.map.barsHint)).toExist()
      // Each bar's name carries its number and emotion, shown or not.
      for (const level of levels) {
        s.expect(bar(level.name)).toHaveAttribute("aria-label", `${level.name}, ${level.calibration} · ${level.emotion}`)
          .expect(Locator.inside(bar(level.name), Locator.className("map-bar-detail"))).toHaveText(levelDetail(level))
      }
      // One tab stop: the first level.
      s.expect(HtmlLocator.role("button", { name: /^Enlightenment,/ })).toHaveAttribute("tabindex", "0")
        .expect(bar("Courage")).toHaveAttribute("tabindex", "-1")
        // The bar's length follows the number; the track is decorative.
        .expect(bar("Courage")).toHaveAttribute("style", /--share: ?0\.286/)
        .expect(Locator.className("map-bar-track")).toHaveCount(levels.length)
      s.expect(Locator.and(Locator.className("map-bar-track"), Locator.attr("aria-hidden", "true"))).toHaveCount(levels.length)
    }))

  it.effect("shows a level's emotion and number on focus, and moves focus with the keys", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MapBars, {})
      s.expect(active).toBeAbsent()
        .focus(bar("Courage"))
        .expect(active).toHaveAttribute("aria-label", levelLabel(levels[courage]!))
        .expect(bar("Courage")).toHaveAttribute("tabindex", "0")
        .keydown(bar("Courage"), "ArrowDown")
      assert.isTrue(s.defaultPrevented)
      s.expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(active).toHaveAttribute("aria-label", "Pride, 175 · Scorn")
        .expect(bar("Pride")).toHaveAttribute("tabindex", "0")
        .expect(bar("Courage")).toHaveAttribute("tabindex", "-1")
      // Tab is left to the browser.
      s.keydown(bar("Pride"), "Tab")
      assert.isFalse(s.defaultPrevented)
      s.expectIgnored()
    }))

  it.effect("shows a level's details on a tap, which doesn't need focus", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MapBars, {})
      s.click(bar("Love")).expect(active).toHaveAttribute("aria-label", "Love, 500 · Reverence")
        .click(bar("Fear")).expect(active).toHaveAttribute("aria-label", "Fear, 100 · Anxiety")
    }))

  it.effect("goes to the first and last level with Home and End, and stays put at the ends", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MapBars, {})
      s.send(MapBarsMessage.PressedLevelKey({ index: 4, key: "End" })).expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
      assert.strictEqual(s.model.cursor, levels.length - 1)
      s.send(MapBarsMessage.PressedLevelKey({ index: levels.length - 1, key: "ArrowDown" }))
      assert.strictEqual(s.model.cursor, levels.length - 1)
      s.send(MapBarsMessage.PressedLevelKey({ index: 4, key: "Home" })).expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
      assert.deepStrictEqual(s.model, { active: 0, cursor: 0 })
    }))
})
