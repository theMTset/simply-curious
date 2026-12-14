import { layer } from "@effect/vitest"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { TestHost } from "effect/ui/testing"
import { Intro } from "./Intro.ts"

const cta = HtmlLocator.role("link", { name: "Try a blind reading" })

layer(TestHost.layer(), { buildPerTest: true })("Intro on the clock", (it) => {
  it.effect("plays every stanza and finishes by itself", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Intro, {})
      yield* play.expect(cta).toBeAbsent()
      yield* TestClock.adjust("20 seconds")
      yield* play.expect(cta).toBeAbsent()
      yield* TestClock.adjust("60 seconds")
      yield* play.expect(cta).toExist()
    }))

  it.effect("keeps focus on the control when Skip turns into Replay", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Intro, {})
      yield* play.focus(HtmlLocator.role("button", { name: "Skip intro" }))
      yield* play.click(HtmlLocator.role("button", { name: "Skip intro" }))
      yield* play.expect(HtmlLocator.role("button", { name: "Replay intro" })).toBeFocused()
    }))
})
