import { assert, layer } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { TestHost } from "effect/ui/testing"
import { BlindTest } from "./BlindTest.ts"
import { ENVELOPE_ALT } from "./EnvelopeReveal.ts"

// The real Commands over the in-page demo Readings, as the home page runs it.
layer(TestHost.layer(), { buildPerTest: true })("BlindTest with the demo deck", (it) => {
  it.effect("runs a whole blind reading and reveals the statement, with focus on the result", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(BlindTest, {})
      yield* play.click(HtmlLocator.role("button", { name: "Within 100" }))
      yield* play.click("Begin a blind reading")
      yield* play.expect(HtmlLocator.role("heading", { name: "Sealed statement 1" })).toBeFocused()
      // Within 100 takes a handful of answers; always Strong. Each click is
      // made once the picture is up and the buttons are live, and each must
      // move the reading on: an ignored click fails the test.
      const strong = HtmlLocator.role("button", { name: "Strong" })
      let answered = 0
      for (;;) {
        yield* play.expect(HtmlLocator.role("img", { name: ENVELOPE_ALT })).toExist()
        yield* play.expect(strong).toHaveAttribute("aria-disabled", "false")
        yield* play.click(strong)
        answered++
        const phase = play.root.model()?.phase
        if (phase?._tag === "Revealed") {
          assert.strictEqual(phase.reading.answered, answered)
          break
        }
        assert.deepInclude(phase, { _tag: "Testing", step: answered })
        assert.isBelow(answered, 8, "Within 100 needs at most 7 answers")
      }
      yield* play.expect(HtmlLocator.role("heading", { name: "Reading complete" })).toBeFocused()
      yield* play.expect(HtmlLocator.role("button", { name: "Test another" })).toExist()
    }))

  it.effect("shows the same envelope picture at every step", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(BlindTest, {})
      yield* play.click(HtmlLocator.role("button", { name: "Within 25" }))
      yield* play.click("Begin a blind reading")
      const sources = new Set<string>()
      for (let step = 0; step < 3; step++) {
        yield* play.expect(HtmlLocator.role("img", { name: ENVELOPE_ALT })).toExist()
        sources.add(String(play.root.get(HtmlLocator.role("img", { name: ENVELOPE_ALT })).attrs?.["src"] ?? ""))
        yield* play.click(HtmlLocator.role("button", { name: "Weak" }))
      }
      assert.strictEqual(sources.size, 1)
      assert.match([...sources][0]!, /^data:image\/png;base64,/)
    }))
})
