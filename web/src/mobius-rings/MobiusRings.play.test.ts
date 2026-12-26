import { layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HtmlLocator, HtmlPlay, TestGlobalEvents, TestMediaQueries } from "effect/ui/html/testing"
import { TestHost } from "effect/ui/testing"
import { MobiusRings } from "./MobiusRings.ts"

// Mounted for real on TestHost, where there's no WebGL: opening and closing
// behave the same whether or not the ring draws. (Enter and Space on the
// ring are a native button's.)
const PlayTest = Layer.mergeAll(TestMediaQueries.layer, TestGlobalEvents.layer).pipe(Layer.provideMerge(TestHost.layer()))
const props = { id: "rings" }
const ring = HtmlLocator.role("button", { name: "Open the Möbius rings full screen" })
const close = HtmlLocator.role("button", { name: "Close the Möbius rings" })
const dialog = HtmlLocator.role("dialog", { name: "The Möbius rings" })
const card = HtmlLocator.role("note", { name: "Gestures" })

layer(PlayTest, { buildPerTest: true })("MobiusRings", (it) => {
  it.effect("opens on a tap with focus inside; Escape puts the tips away, then closes, focus back on the ring", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusRings, props)
      yield* play.click(ring)
      yield* play.expect(dialog).toExist()
      yield* play.expect(close).toBeFocused()
      yield* play.expect(card).toExist()
      yield* play.press("Escape")
      yield* play.expect(card).toBeAbsent()
      yield* play.expect(dialog).toExist()
      yield* play.press("Escape")
      yield* play.expect(ring).toBeFocused()
      yield* play.expect(close).toBeAbsent()
    }))

  it.effect("closes with the X, focus back on the ring", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusRings, props)
      yield* play.click(ring)
      yield* play.click(close)
      yield* play.expect(ring).toBeFocused()
      yield* play.expect(close).toBeAbsent()
    }))
})
