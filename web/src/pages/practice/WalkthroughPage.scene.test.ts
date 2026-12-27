import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { ENVELOPE_ALT } from "#readings/components/EnvelopeReveal"
import { Listen, VoiceSetting } from "#readings/VoiceAnswers"
import { Session, SessionState } from "#session/components/Session"
import { answerTiming, LoadWalkImage, SendWalkAnswer, StartWalkReading, WalkthroughMessage, WalkthroughPageNoDeps } from "./WalkthroughPage.ts"

const heading = (name: string) => HtmlLocator.role("heading", { name, level: 2 })
const button = (name: string) => HtmlLocator.role("button", { name })
const focused = { found: true }

describe("answerTiming", () => {
  it("times a spoken answer to when it was heard, and marks it slow past the ring", () => {
    expect(answerTiming(1000, 3500)).toEqual({ ms: 2500, slow: false })
    expect(answerTiming(1000, 6001)).toEqual({ ms: 5001, slow: true })
    expect(answerTiming(1000, 900)).toEqual({ ms: 0, slow: false })
  })
})

describe("WalkthroughPage view", () => {
  it.effect("walks through the steps, records the method, reads one envelope and shows where it landed", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(WalkthroughPageNoDeps, {})
      s.shared(Session, SessionState.SignedOut())
        .expect(HtmlLocator.role("dialog", { name: "Blind muscle testing, in a few minutes" })).toExist()
        .expect(Locator.text("Step 1 of 6")).toExist()
        .expect(Locator.text("Tell me more")).toExist()
        .expect(HtmlLocator.role("link", { name: "Close the walkthrough" })).toHaveAttribute("href", "/")
        .click(button("Next"))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("How do you muscle test?")).toExist()
        .expectMount(VoiceSetting())
        .expect(button("Skip for now")).toExist()
        .expect(HtmlLocator.role("heading", { name: "Answer out loud (optional)", level: 3 })).toExist()
        .expect(HtmlLocator.role("checkbox", { name: "Use voice answers on this device" })).toExist()
        .click(button("Body sway"))
        .expect(button("Body sway")).toHaveAttribute("aria-pressed", "true")
        .click(button("Next"))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Trust the first one")).toExist()
        .click(button("Next"))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Try one envelope")).toExist()
        .click(button("Open the envelope"))
        .resolve(StartWalkReading, WalkthroughMessage.SucceededStart({ attempt: 1, readingId: "r1" }))
        .expect(heading("Statement 1")).toExist()
        .expect(button("Strong")).toHaveAttribute("aria-disabled", "true")
        .resolve(LoadWalkImage, WalkthroughMessage.SucceededImage({ readingId: "r1", step: 0, url: "data:image/png;base64,AA", at: 1000 }))
        .expect(HtmlLocator.role("img", { name: ENVELOPE_ALT })).toExist()
        .expectMount(Listen())
        .expect(Locator.text("Take your time. Your answer still counts.")).toExist()
        .click(button("Strong"))
        .expect(button("Strong")).toHaveAttribute("aria-disabled", "true")
        .resolve(SendWalkAnswer, WalkthroughMessage.SucceededAnswer({
          readingId: "r1",
          step: 0,
          slow: true,
          result: { _tag: "Finished", reading: { thing: "Courage", reference: "200", lo: 200, hi: 300, answered: 4 } }
        }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("See where you landed")).toExist()
        .expect(Locator.text("Courage")).toExist()
        .expect(Locator.text("Hawkins’ published level: 200")).toExist()
        .expect(Locator.text("1 of your 4 answers came after the ring filled. That’s fine; next time, try tapping a little sooner.")).toExist()
        .click(button("Next"))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Keep going")).toExist()
        .expect(HtmlLocator.role("link", { name: "Practice more" })).toHaveAttribute("href", "/practice")
        .expect(HtmlLocator.role("link", { name: "Calibrate for real" })).toHaveAttribute("href", "/sessions")
    }))

  it.effect("lets the reader skip straight to the envelope, and past it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(WalkthroughPageNoDeps, {})
      s.shared(Session, SessionState.SignedOut())
        .click(button("Skip to the envelope"))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Try one envelope")).toExist()
        .click(button("Skip the practice"))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("See where you landed")).toExist()
        .expect(Locator.text("You skipped the practice envelope. Open one any time from the practice page.")).toExist()
    }))
})
