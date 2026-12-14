import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import { LoadRunImage, LoadRunStatement, ReadingRunEvents, ReadingRunMessage, ReadingRunNoDeps, runAnnouncement, SendRunAnswer, StartRun } from "./ReadingRun.ts"

const props = { session: "s1", label: "Reading 1 of 1", blind: true }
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
})
