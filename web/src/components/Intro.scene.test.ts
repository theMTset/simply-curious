import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Intro, IntroMessage, REDUCED_MOTION, WaitToShowStanza } from "./Intro.ts"

const cta = HtmlLocator.role("link", { name: "Try a blind reading" })

describe("Intro view", () => {
  it.effect("keeps the calls to action hidden until the intro ends, and Skip becomes Replay", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Intro, {})
      s.expect(HtmlLocator.role("heading", { name: "Simply Curious", level: 1 })).toExist()
        .expect(cta).toBeAbsent()
        .keepPending(WaitToShowStanza)
        .click(HtmlLocator.role("button", { name: "Skip intro" }))
        .expect(cta).toHaveAttribute("href", "#demo")
        .expect(HtmlLocator.role("link", { name: "Explore the archive" })).toHaveAttribute("href", "/archive")
        .expect(HtmlLocator.role("button", { name: "Replay intro" })).toExist()
        .resolve(WaitToShowStanza, IntroMessage.CompletedWaitToShowStanza({ generation: 0 }))
    }))

  it.effect("starts finished when the reader prefers reduced motion", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(Intro, {})
      s.keepPending(WaitToShowStanza)
        .mediaQuery(REDUCED_MOTION, true)
        .expect(cta).toExist()
        .resolve(WaitToShowStanza, IntroMessage.CompletedWaitToShowStanza({ generation: 0 }))
    }))
})
