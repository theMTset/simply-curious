import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { story } from "#domain/mobius"
import { MobiusRings, MobiusRingsMessage, WaitForStoryStep } from "./MobiusRings.ts"

const props = { id: "rings" }

describe("MobiusRings", () => {
  it.effect("plays the story step by step, with auto-rotate on, then stops", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedAutoRotate()).send(MobiusRingsMessage.ClickedStory())
      assert.deepInclude(s.model, { storyStep: 0, autoRotate: true })
      assert.deepInclude(s.model.rings, { sides: 2, steps: 1 })
      for (let step = 1; step <= story.length; step++) {
        s.resolve(WaitForStoryStep, MobiusRingsMessage.CompletedWaitForStoryStep({ run: s.model.storyRun }))
        assert.strictEqual(s.model.storyStep, step < story.length ? step : null)
      }
      assert.deepInclude(s.model.rings, { circle: true, irrational: "Tiny" })
      assert.lengthOf(s.pending, 0)
    }))

  it.effect("stops the story when the reader changes the ring, and ignores its last wait", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedStory())
      const run = s.model.storyRun
      s.keepPending(WaitForStoryStep).send(MobiusRingsMessage.ClickedSides({ side: 5 }))
      assert.deepInclude(s.model, { storyStep: null })
      assert.deepInclude(s.model.rings, { sides: 5, steps: 1 })
      s.resolve(WaitForStoryStep, MobiusRingsMessage.CompletedWaitForStoryStep({ run }))
      assert.deepInclude(s.model, { storyStep: null })
      assert.deepInclude(s.model.rings, { sides: 5 })
    }))

  it.effect("stops the story from its own button", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      s.send(MobiusRingsMessage.ClickedStory())
        .keepPending(WaitForStoryStep)
        .send(MobiusRingsMessage.ClickedStory())
      assert.strictEqual(s.model.storyStep, null)
      s.resolve(WaitForStoryStep, MobiusRingsMessage.CompletedWaitForStoryStep({ run: 1 }))
      assert.strictEqual(s.model.storyStep, null)
    }))

  it.effect("turns auto-rotate off for reduced motion, and the story leaves it off", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(MobiusRings, props)
      assert.isTrue(s.model.autoRotate)
      s.send(MobiusRingsMessage.ChangedReducedMotion({ reduced: true }))
      assert.deepInclude(s.model, { autoRotate: false, reduceMotion: true })
      s.send(MobiusRingsMessage.ClickedStory())
      assert.isFalse(s.model.autoRotate)
      s.keepPending(WaitForStoryStep).send(MobiusRingsMessage.ClickedAutoRotate())
      assert.isTrue(s.model.autoRotate)
      s.keepPending(WaitForStoryStep).send(MobiusRingsMessage.ClickedStory())
        .resolve(WaitForStoryStep, MobiusRingsMessage.CompletedWaitForStoryStep({ run: 1 }))
    }))
})
