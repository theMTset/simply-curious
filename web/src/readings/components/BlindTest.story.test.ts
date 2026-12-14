import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import type { Reading } from "#domain/Reading"
import { BlindTestMessage, BlindTestNoDeps, LoadImage, SendAnswer, StartReading } from "./BlindTest.ts"

const reading: Reading = { thing: "a walk at dawn", reference: null, lo: 250, hi: 300, answered: 6 }
const focused = { found: true }

describe("BlindTest", () => {
  it.effect("runs a reading step by step, then reveals it", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(BlindTestNoDeps, {})
      s.send(BlindTestMessage.ClickedPrecision({ precision: 25 }))
        .send(BlindTestMessage.ClickedBegin())
      assert.deepStrictEqual(s.pending[0]!.command.args, { attempt: 1, precision: 25 })
      s.resolve(StartReading, BlindTestMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(HtmlCommand.Focus, focused)
      assert.strictEqual(s.model.phase._tag, "Testing")

      // No answer goes out before the picture is shown.
      s.send(BlindTestMessage.ClickedStrong()).expectExact(LoadImage)
      s.resolve(LoadImage, BlindTestMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:image/png;base64,AA" }))

      // One answer per step, however often it's tapped.
      s.send(BlindTestMessage.ClickedStrong())
        .keepPending(SendAnswer)
        .send(BlindTestMessage.ClickedWeak())
        .expectExact(SendAnswer)
      assert.deepStrictEqual(s.pending[0]!.command.args, { readingId: "r1", step: 0, strong: true })
      s.resolve(SendAnswer, BlindTestMessage.SucceededSendAnswer({ readingId: "r1", step: 0, result: { _tag: "Next", step: 1 } }))
        .expectExact(LoadImage)
        .resolve(LoadImage, BlindTestMessage.SucceededLoadImage({ readingId: "r1", step: 1, url: "data:image/png;base64,AB" }))

      s.send(BlindTestMessage.ClickedWeak())
        .resolve(SendAnswer, BlindTestMessage.SucceededSendAnswer({ readingId: "r1", step: 1, result: { _tag: "Finished", reading } }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Revealed", reading })
      assert.deepStrictEqual(s.model.log, [reading])
    }))

  it.effect("ignores a picture for a step it has moved past", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(BlindTestNoDeps, {})
      s.given((m) => ({ ...m, phase: { _tag: "Testing", readingId: "r1", step: 2, sending: false, image: null } }))
        .send(BlindTestMessage.SucceededLoadImage({ readingId: "r1", step: 1, url: "data:old" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Testing", readingId: "r1", step: 2, sending: false, image: null })
    }))

  it.effect("shows a failure, and a late failure after stopping changes nothing", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(BlindTestNoDeps, {})
      s.send(BlindTestMessage.ClickedBegin())
        .resolve(StartReading, BlindTestMessage.FailedStartReading({ attempt: 1, reason: "Offline" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Failed", reason: "Offline" })
      s.send(BlindTestMessage.ClickedStartOver()).resolve(HtmlCommand.Focus, focused)
      s.send(BlindTestMessage.FailedSendAnswer({ readingId: "r1", step: 0, reason: "late" }))
      assert.strictEqual(s.model.phase._tag, "Setup")
    }))

  it.effect("drops an answer that lands after the tester stopped and began another reading", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(BlindTestNoDeps, {})
      s.send(BlindTestMessage.ClickedBegin())
        .resolve(StartReading, BlindTestMessage.SucceededStartReading({ attempt: 1, readingId: "A" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadImage, BlindTestMessage.SucceededLoadImage({ readingId: "A", step: 0, url: "data:a" }))
      s.send(BlindTestMessage.ClickedStrong()).keepPending(SendAnswer)
      s.send(BlindTestMessage.ClickedStop()).resolve(HtmlCommand.Focus, focused)
      s.send(BlindTestMessage.ClickedBegin())
        .resolve(StartReading, BlindTestMessage.SucceededStartReading({ attempt: 2, readingId: "B" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadImage, BlindTestMessage.SucceededLoadImage({ readingId: "B", step: 0, url: "data:b" }))
      // A's answer finishes A; B's screen must not show A's statement.
      s.resolve(SendAnswer, BlindTestMessage.SucceededSendAnswer({ readingId: "A", step: 0, result: { _tag: "Finished", reading } }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Testing", readingId: "B", step: 0, sending: false, image: "data:b" })
      assert.deepStrictEqual(s.model.log, [])
      // Nor does a late failure or picture from A.
      s.send(BlindTestMessage.FailedSendAnswer({ readingId: "A", step: 0, reason: "late" }))
        .send(BlindTestMessage.FailedLoadImage({ readingId: "A", step: 0, reason: "late" }))
        .send(BlindTestMessage.SucceededLoadImage({ readingId: "A", step: 0, url: "data:a" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Testing", readingId: "B", step: 0, sending: false, image: "data:b" })
    }))

  it.effect("drops a start that lands after the tester stopped, changed precision and began again", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(BlindTestNoDeps, {})
      s.send(BlindTestMessage.ClickedPrecision({ precision: 100 }))
        .send(BlindTestMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
        .keepPending(StartReading)
      s.send(BlindTestMessage.ClickedStop()).resolve(HtmlCommand.Focus, focused)
      s.send(BlindTestMessage.ClickedPrecision({ precision: 25 }))
        .send(BlindTestMessage.ClickedBegin())
        .resolve(HtmlCommand.Focus, focused)
        .keepPending(StartReading)
      assert.deepStrictEqual(s.pending.map((p) => p.command.args), [
        { attempt: 1, precision: 100 },
        { attempt: 2, precision: 25 }
      ])
      // The first start (Within 100) lands first: it is not this reading.
      s.resolve(StartReading, BlindTestMessage.SucceededStartReading({ attempt: 1, readingId: "old" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Starting" })
      s.send(BlindTestMessage.FailedStartReading({ attempt: 1, reason: "late" }))
      assert.deepStrictEqual(s.model.phase, { _tag: "Starting" })
      s.resolve(StartReading, BlindTestMessage.SucceededStartReading({ attempt: 2, readingId: "new" }))
        .resolve(HtmlCommand.Focus, focused)
        .keepPending(LoadImage)
      assert.deepStrictEqual(s.model.phase, { _tag: "Testing", readingId: "new", step: 0, sending: false, image: null })
      s.resolve(LoadImage, BlindTestMessage.SucceededLoadImage({ readingId: "new", step: 0, url: "data:n" }))
    }))
})
