import { Listen } from "../VoiceAnswers.ts"
import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { ENTRY_OFFER, guideSteps, LoadRunImage, ReadingRunEvents, ReadingRunMessage, ReadingRunNoDeps, SendRunAnswer, StartRun } from "./ReadingRun.ts"

const props = { session: "s1", label: "Reading 1 of 1", blind: true, mayEnter: false, guide: false }
const focused = { found: true }
const enterNumber = HtmlLocator.role("button", { name: "Enter a number" })

const testing = (s: HtmlScene.Steps<typeof ReadingRunNoDeps>) =>
  s.resolve(StartRun, ReadingRunMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
    .resolve(HtmlCommand.Focus, focused)
    .resolve(LoadRunImage, ReadingRunMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:x" })).expectMount(Listen())

describe("ReadingRun view", () => {
  it.effect("offers no \"Enter a number\" to someone who isn't an approved calibrator", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ReadingRunNoDeps, props)
      testing(s)
        .expect(HtmlLocator.role("button", { name: "Strong" })).toExist()
        .expect(enterNumber).toBeAbsent()
        .expect(Locator.text(ENTRY_OFFER)).toBeAbsent()
    }))

  it.effect("offers it to an approved calibrator, saying it's for experienced muscle testers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ReadingRunNoDeps, { ...props, mayEnter: true })
      testing(s)
        .expect(enterNumber).toExist()
        .expect(Locator.text(` ${ENTRY_OFFER}`, { exact: false })).toExist()
        .click(enterNumber)
        .resolve(HtmlCommand.Focus, focused)
        .expect(HtmlLocator.role("textbox", { name: "The level you found (0 to 1000)" })).toExist()
        // Answering instead closes the field.
        .click(HtmlLocator.role("button", { name: "Weak" }))
        .expect(HtmlLocator.role("textbox", { name: "The level you found (0 to 1000)" })).toBeAbsent()
        .resolve(SendRunAnswer, ReadingRunMessage.SucceededSendAnswer({ readingId: "r1", step: 0, result: { _tag: "Sealed" } }))
      s.emitted(ReadingRunEvents.Finished({ reading: null }))
    }))

  it.effect("walks through each step in full in practice", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ReadingRunNoDeps, { ...props, guide: true })
      testing(s)
        .expect(HtmlLocator.role("list", { name: "How to test this statement" })).toExist()
        .expect(Locator.text(guideSteps(true, 0)[2]!)).toExist()
    }))
})
