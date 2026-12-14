import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { stanzas } from "#domain/intro"
import { Intro, IntroMessage, WaitToMoveOn, WaitToShowStanza } from "./Intro.ts"

describe("Intro", () => {
  it.effect("shows each stanza in turn, then finishes", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(Intro, {})
      for (let i = 0; i < stanzas.length; i++) {
        assert.strictEqual(s.model.index, i)
        s.resolve(WaitToShowStanza, IntroMessage.CompletedWaitToShowStanza({ generation: s.model.generation }))
        assert.isTrue(s.model.visible)
        s.resolve(WaitToMoveOn, IntroMessage.CompletedWaitToMoveOn({ generation: s.model.generation }))
      }
      assert.isTrue(s.model.finished)
      assert.lengthOf(s.pending, 0)
    }))

  it.effect("skips, ignoring the wait already running, and replays", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(Intro, {})
      const stale = s.model.generation
      s.keepPending(WaitToShowStanza).send(IntroMessage.ClickedSkip())
      assert.isTrue(s.model.finished)
      s.resolve(WaitToShowStanza, IntroMessage.CompletedWaitToShowStanza({ generation: stale }))
      assert.isTrue(s.model.finished)
      assert.isFalse(s.model.visible)

      s.send(IntroMessage.ClickedReplay()).expectExact(WaitToShowStanza)
      assert.deepInclude(s.model, { index: 0, finished: false })
      const replay = s.model.generation
      s.resolve(WaitToShowStanza, IntroMessage.CompletedWaitToShowStanza({ generation: replay }))
        .keepPending(WaitToMoveOn)
        .send(IntroMessage.ClickedSkip())
        .resolve(WaitToMoveOn, IntroMessage.CompletedWaitToMoveOn({ generation: replay }))
      assert.deepInclude(s.model, { index: 0, finished: true })
    }))

  it.effect("starts finished with reduced motion", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(Intro, {})
      s.keepPending(WaitToShowStanza).send(IntroMessage.ChangedReducedMotion({ reduced: true }))
      assert.isTrue(s.model.finished)
      s.send(IntroMessage.ChangedReducedMotion({ reduced: false }))
      assert.isTrue(s.model.finished)
      s.resolve(WaitToShowStanza, IntroMessage.CompletedWaitToShowStanza({ generation: 0 }))
    }))

  it.effect("replays straight to the finished hero with reduced motion, and plays again once motion is back", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(Intro, {})
      s.keepPending(WaitToShowStanza).send(IntroMessage.ChangedReducedMotion({ reduced: true }))
        .resolve(WaitToShowStanza, IntroMessage.CompletedWaitToShowStanza({ generation: 0 }))
      s.send(IntroMessage.ClickedReplay()).expectExact()
      assert.isTrue(s.model.finished)
      s.send(IntroMessage.ChangedReducedMotion({ reduced: false }))
        .send(IntroMessage.ClickedReplay())
        .expectExact(WaitToShowStanza)
      assert.deepInclude(s.model, { index: 0, finished: false })
      s.resolve(WaitToShowStanza, IntroMessage.CompletedWaitToShowStanza({ generation: 0 }))
    }))
})
