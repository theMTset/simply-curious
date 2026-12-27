import { Listen } from "../VoiceAnswers.ts"
import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { ENVELOPE_ALT } from "./EnvelopeReveal.ts"
import { BlindTestMessage, BlindTestNoDeps, LoadImage, SendAnswer, StartReading } from "./BlindTest.ts"

const heading = (name: string) => HtmlLocator.role("heading", { name })
const strong = HtmlLocator.role("button", { name: "Strong" })
const status = HtmlLocator.role("status")
const focused = { found: true }

describe("BlindTest view", () => {
  it.effect("picks a precision, then shows each sealed envelope and holds the buttons while it loads", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(BlindTestNoDeps, {})
      s.expect(heading("Set up a reading")).toExist()
        .click(HtmlLocator.role("button", { name: "Exact" }))
        .expect(HtmlLocator.role("button", { name: "Exact" })).toHaveAttribute("aria-pressed", "true")
        .expect(HtmlLocator.role("button", { name: "Within 10" })).toHaveAttribute("aria-pressed", "false")
        .click("Begin a blind reading")
        .resolve(StartReading, BlindTestMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Sealed statement 1")).toHaveAttribute("tabindex", "-1")
        .expect(strong).toHaveAttribute("aria-disabled", "true")
        .expect(status).toHaveText("Loading sealed statement 1.")
        .resolve(LoadImage, BlindTestMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:image/png;base64,AA" })).expectMount(Listen())
        .expect(HtmlLocator.role("img", { name: ENVELOPE_ALT })).toExist()
        .expect(strong).toHaveAttribute("aria-disabled", "false")
        .expect(status).toHaveText("Sealed statement 1 is ready. Test, then choose Strong or Weak.")
        .click(strong)
        .expect(strong).toHaveAttribute("aria-disabled", "true")
        .resolve(SendAnswer, BlindTestMessage.SucceededSendAnswer({
          readingId: "r1",
          step: 0,
          result: { _tag: "Finished", reading: { thing: "a garden after rain", reference: null, lo: 300, hi: 325, answered: 6 } }
        }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Reading complete")).toExist()
        .expect(Locator.text("a garden after rain")).toExist()
        // It comes out of its envelope, unless the tester turned that off.
        .expect(Locator.className("is-animated")).toExist()
        .expect(Locator.text("Your readings this visit (1)")).toExist()
        // Practice points on to a real session, or to building the site.
        .expect(HtmlLocator.role("link", { name: "Start a calibration session →" })).toHaveAttribute("href", "/sessions")
        .expect(HtmlLocator.role("link", { name: "help build the site →" })).toHaveAttribute("href", "/contribute")
        .click("Change precision")
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Set up a reading")).toExist()
        .expect(HtmlLocator.role("button", { name: "Exact" })).toHaveAttribute("aria-pressed", "true")
    }))

  it.effect("explains a failure and offers to start over", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(BlindTestNoDeps, {})
      s.click("Begin a blind reading")
        .resolve(StartReading, BlindTestMessage.FailedStartReading({ attempt: 1, reason: "That deck isn't available in the demo." }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(HtmlCommand.Focus, focused)
        .expect(HtmlLocator.role("alert")).toHaveText("That deck isn't available in the demo.")
        // Said once, by the alert.
        .expect(status).toHaveText("")
        .click("Start over")
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Set up a reading")).toExist()
    }))

  it.effect("reveals without the animation once the tester turns it off", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(BlindTestNoDeps, {})
      const animation = HtmlLocator.role("checkbox", { name: "Show the statement coming out of its envelope" })
      s.expect(animation).toBeChecked()
        .click(animation)
        .expect(animation).toBeChecked(false)
        .click("Begin a blind reading")
        .resolve(StartReading, BlindTestMessage.SucceededStartReading({ attempt: 1, readingId: "r1" }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(HtmlCommand.Focus, focused)
        .resolve(LoadImage, BlindTestMessage.SucceededLoadImage({ readingId: "r1", step: 0, url: "data:image/png;base64,AA" })).expectMount(Listen())
        .click(strong)
        .resolve(SendAnswer, BlindTestMessage.SucceededSendAnswer({
          readingId: "r1",
          step: 0,
          result: { _tag: "Finished", reading: { thing: "a garden after rain", reference: null, lo: 300, hi: 325, answered: 6 } }
        }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(Locator.text("a garden after rain")).toExist()
        .expect(Locator.className("envelope-reveal")).toExist()
        .expect(Locator.className("is-animated")).toBeAbsent()
    }))
})
