import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import {
  LoadRunImage,
  LoadRunStatement,
  parseLevel,
  ReadingRunEvents,
  ReadingRunMessage,
  ReadingRunNoDeps,
  runAnnouncement,
  SendRunAnswer,
  SendRunLevel,
  StartRun
} from "./ReadingRun.ts"

// An approved calibrator's reading: "Enter a number" is offered.
const props = { session: "s1", label: "Reading 1 of 1", blind: true, mayEnter: true, guide: false }
const focused = { found: true }
const reading = { thing: "a walk at dawn", reference: null, lo: 300, hi: 400, answered: 4 }

describe("ReadingRun", () => {
  it.effect("starts on mount, answers once per step, and reports the finished reading", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ReadingRunNoDeps, props)
      assert.deepStrictEqual(s.pending[0]!.command.args, { attempt: 1, session: "s1" })
      s.resolve(StartRun, ReadingRunMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .send(ReadingRunMessage.ClickedStrong())
        .expectExact(LoadRunImage)
        .resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:x" }))
        .send(ReadingRunMessage.ClickedWeak())
        .keepPending(SendRunAnswer)
        .send(ReadingRunMessage.ClickedStrong())
        .expectExact(SendRunAnswer)
        .resolve(SendRunAnswer, ReadingRunMessage.SucceededSendAnswer({ readingId: "r1", step: 0, result: { _tag: "Finished", reading } }))
      s.emitted(ReadingRunEvents.Finished({ reading }))
    }))

  it.effect("explains a failure and starts the reading again", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ReadingRunNoDeps, props)
      s.resolve(StartRun, ReadingRunMessage.FailedStartReading({ attempt: 1, reason: "Offline" }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepStrictEqual(s.model.phase, { _tag: "Failed", reason: "Offline" })
      s.send(ReadingRunMessage.ClickedTryAgain())
      assert.deepStrictEqual(s.pending[0]!.command.args, { attempt: 2, session: "s1" })
      s.resolve(HtmlCommand.Focus, focused)
      // A late result from the first attempt is ignored.
      s.keepPending(StartRun).send(ReadingRunMessage.SucceededStartReading({ attempt: 1, readingId: "old" }))
      assert.strictEqual(s.model.phase._tag, "Starting")
      s.resolve(StartRun, ReadingRunMessage.SucceededStartReading({ attempt: 2, readingId: "r2" }))
        .resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model.phase, { _tag: "Testing", readingId: "r2" })
      s.resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r2", step: 0, url: "data:x" }))
    }))

  it.effect("shows each step's statement openly, and no envelope, when read not blind", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ReadingRunNoDeps, { ...props, blind: false })
      s.resolve(StartRun, ReadingRunMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .expectExact(LoadRunStatement)
      // Nothing to answer until the statement is shown.
      s.keepPending(LoadRunStatement).send(ReadingRunMessage.ClickedStrong())
      assert.isFalse((s.model.phase as { sending: boolean }).sending)
      s.resolve(LoadRunStatement, ReadingRunMessage.SucceededLoadStatement({ readingId: "r1", step: 0, words: "Calm calibrates above 200." }))
      assert.deepInclude(s.model.phase, { _tag: "Testing", words: "Calm calibrates above 200.", image: null })
      // Focus stays on the buttons, so the words themselves are announced.
      assert.strictEqual(
        runAnnouncement("Reading 1 of 1", s.model.phase, false),
        "Statement 1: Calm calibrates above 200. Test, then choose Strong or Weak."
      )
      s.send(ReadingRunMessage.ClickedStrong())
        .resolve(SendRunAnswer, ReadingRunMessage.SucceededSendAnswer({ readingId: "r1", step: 0, result: { _tag: "Next", step: 1 } }))
        .expectExact(LoadRunStatement)
      assert.deepInclude(s.model.phase, { step: 1, words: null })
      s.resolve(LoadRunStatement, ReadingRunMessage.SucceededLoadStatement({ readingId: "r1", step: 1, words: "Calm calibrates below 300." }))
    }))

  it.effect("finishes a reading with a number entered by hand, checked first", () =>
    Effect.gen(function*() {
      const byHand = { ...reading, lo: 437, hi: 437, answered: 1, byHand: true }
      const s = yield* Story.make(ReadingRunNoDeps, props)
      s.resolve(StartRun, ReadingRunMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:x" }))
        .send(ReadingRunMessage.ClickedStrong())
        .resolve(SendRunAnswer, ReadingRunMessage.SucceededSendAnswer({ readingId: "r1", step: 0, result: { _tag: "Next", step: 1 } }))
        .resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r1", step: 1, url: "data:y" }))
        // Opening the field moves focus into it.
        .send(ReadingRunMessage.ClickedEnterNumber())
        .resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model.phase, { step: 1, hand: { text: "", error: null } })
      // Not a level: said so, focus back in the field, nothing sent.
      s.send(ReadingRunMessage.UpdatedLevel({ text: "1200" }))
        .send(ReadingRunMessage.SubmittedLevel())
        .resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model.phase, { sending: false, hand: { text: "1200", error: "Enter a whole number from 0 to 1000." } })
      // Typing clears the message; a level is sent once.
      s.send(ReadingRunMessage.UpdatedLevel({ text: " 437 " }))
      assert.deepInclude(s.model.phase, { hand: { text: " 437 ", error: null } })
      s.send(ReadingRunMessage.SubmittedLevel())
        .keepPending(SendRunLevel)
        .send(ReadingRunMessage.SubmittedLevel())
        .send(ReadingRunMessage.ClickedStrong())
        .expectExact(SendRunLevel)
      assert.deepStrictEqual(s.pending[0]!.command.args, { readingId: "r1", step: 1, level: 437 })
      s.resolve(SendRunLevel, ReadingRunMessage.SucceededSendAnswer({ readingId: "r1", step: 1, result: { _tag: "Finished", reading: byHand } }))
      s.emitted(ReadingRunEvents.Finished({ reading: byHand }))
    }))

  it.effect("goes back to Strong and Weak, with focus on \"Enter a number\"", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ReadingRunNoDeps, props)
      s.resolve(StartRun, ReadingRunMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:x" }))
        .send(ReadingRunMessage.ClickedEnterNumber())
        .resolve(HtmlCommand.Focus, focused)
        .send(ReadingRunMessage.ClickedBackToAnswers())
        .resolve(HtmlCommand.Focus, focused)
      assert.deepInclude(s.model.phase, { hand: null })
    }))

  it.effect("never opens the number field for someone who isn't an approved calibrator", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ReadingRunNoDeps, { ...props, mayEnter: false })
      s.resolve(StartRun, ReadingRunMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:x" }))
        .send(ReadingRunMessage.ClickedEnterNumber())
        .send(ReadingRunMessage.UpdatedLevel({ text: "437" }))
        .send(ReadingRunMessage.SubmittedLevel())
      assert.deepInclude(s.model.phase, { hand: null, sending: false })
      assert.strictEqual(s.pending.length, 0)
    }))

  it.effect("closes and clears the number field when the tester answers Strong or Weak instead", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(ReadingRunNoDeps, props)
      s.resolve(StartRun, ReadingRunMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:x" }))
        .send(ReadingRunMessage.ClickedEnterNumber())
        .resolve(HtmlCommand.Focus, focused)
        .send(ReadingRunMessage.UpdatedLevel({ text: "43" }))
        .send(ReadingRunMessage.ClickedWeak())
        .expectExact(SendRunAnswer)
      assert.deepInclude(s.model.phase, { hand: null, sending: true })
      s.resolve(SendRunAnswer, ReadingRunMessage.SucceededSendAnswer({ readingId: "r1", step: 0, result: { _tag: "Next", step: 1 } }))
        .resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r1", step: 1, url: "data:y" }))
        .send(ReadingRunMessage.ClickedEnterNumber())
        .resolve(HtmlCommand.Focus, focused)
      // Opened again, it starts empty.
      assert.deepInclude(s.model.phase, { step: 1, hand: { text: "", error: null } })
    }))

  it("reads a level only as a whole number from 0 to 1000", () => {
    assert.deepStrictEqual(["0", " 200 ", "1000", "0437"].map(parseLevel), [0, 200, 1000, 437])
    assert.deepStrictEqual(["", "-1", "1001", "2.5", "1e3", "abc", "12345"].map(parseLevel), [null, null, null, null, null, null, null])
  })
})
