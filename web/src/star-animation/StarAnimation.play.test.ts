import { layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HtmlLocator, HtmlPlay, TestGlobalEvents, TestMediaQueries } from "effect/ui/html/testing"
import { TestHost } from "effect/ui/testing"
import { StarAnimation } from "./StarAnimation.ts"

// Mounted for real on TestHost, where there's no WebGL: the opening behaves
// the same whether or not the scene draws. (Enter and Space on the opening
// are a native button's; the browser check in web/AGENTS.md covers them.)
const PlayTest = Layer.mergeAll(TestMediaQueries.layer, TestGlobalEvents.layer).pipe(Layer.provideMerge(TestHost.layer()))
const opening = { variant: "opening" as const, id: "opening" }
const enter = HtmlLocator.role("button", { name: "Enter the animation" })
const close = HtmlLocator.role("button", { name: "Close the animation" })
const dialog = HtmlLocator.role("dialog", { name: "The animation" })
const gestures = HtmlLocator.role("note", { name: "Gestures" })

layer(PlayTest, { buildPerTest: true })("StarAnimation", (it) => {
  it.effect("enters on a press anywhere, closes on Escape, and puts focus back on the opening", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(StarAnimation, opening)
      yield* play.click(enter)
      yield* play.expect(dialog).toExist()
      // The first Escape puts the gestures card away, the next closes.
      yield* play.expect(gestures).toExist()
      yield* play.press("Escape")
      yield* play.expect(gestures).toBeAbsent()
      yield* play.expect(dialog).toExist()
      yield* play.press("Escape")
      yield* play.expect(dialog).toBeAbsent()
      yield* play.expect(enter).toBeFocused()
      // Escape does nothing more once it's closed.
      yield* play.expect(close).toBeAbsent()
    }))

  it.effect("closes with the X, focus back on the opening", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(StarAnimation, opening)
      yield* play.click(enter)
      yield* play.click(close)
      yield* play.expect(dialog).toBeAbsent()
      yield* play.expect(enter).toBeFocused()
    }))
})
