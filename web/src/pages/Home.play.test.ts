import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HtmlLocator, HtmlPlay, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { REDUCED_MOTION } from "#components/Intro"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { Home } from "./Home.ts"

// Home over the real Worker handlers in memory, as the browser would see it.
const HomeTest = Layer.mergeAll(ServerHttpClient, TestMediaQueries.layer).pipe(Layer.provideMerge(TestHost.layer()))

layer(HomeTest, { buildPerTest: true })("Home", (it) => {
  it.effect("has one h1 and never skips a heading level", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      yield* play.expect(HtmlLocator.role("heading", { name: "Explore by category" })).toExist()
      const levels = HtmlLocator.queryAllByRole(play.root.container, "heading").map((n) => Number(n.tag?.slice(1)))
      assert.strictEqual(levels[0], 1)
      assert.strictEqual(levels.filter((l) => l === 1).length, 1)
      levels.forEach((level, i) => {
        if (i > 0) assert.isAtMost(level - levels[i - 1]!, 1, `heading ${i} jumps from h${levels[i - 1]} to h${level}`)
      })
      assert.isAtLeast(levels.filter((l) => l === 2).length, 8)
    }))

  it.effect("names every section, describes the Möbius rings, and loads the categories", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      for (const name of ["Simply Curious", "Read Power vs. Force", "Testing blind", "Try a blind reading", "One side, one whole", "Who can contribute"]) {
        yield* play.expect(HtmlLocator.role("region", { name })).toExist()
      }
      yield* play.expect(HtmlLocator.role("img", { name: /^A ring with a 3-sided cross-section/ })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "a page of their own" })).toHaveAttribute("href", "/mobius")
      yield* play.expect(Locator.text("People")).toExist()
      yield* play.expect(Locator.attr("href", "/archive/people")).toHaveText("Explore People →")
      yield* play.expect(HtmlLocator.role("table", { name: "The Map of Consciousness, by calibration" })).toExist()
      // The practice deck comes with Practice; "Start practicing" begins with the demo here.
      yield* play.expect(Locator.text("Try a blind reading here, then use the practice deck that comes with Practice until you trust your test.")).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Start practicing" })).toHaveAttribute("href", "#demo")
    }))

  it.effect("shows the finished hero at once with reduced motion", () =>
    Effect.gen(function*() {
      yield* TestMediaQueries.set(REDUCED_MOTION, true)
      const play = yield* HtmlPlay.make(Home, {})
      yield* play.expect(HtmlLocator.role("link", { name: "Try a blind reading" })).toHaveAttribute("href", "#demo")
    }))
})
