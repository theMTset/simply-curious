import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { ReadingRun, ReadingRunEvents } from "#readings/components/ReadingRun"
import { Session, SessionState } from "#session/components/Session"
import { RefreshReadings } from "#readings/queries/MyReadings"
import { Component } from "effect/ui"
import { SaveSessionDefaults } from "#account/queries/Profile"
import { DEFAULTS_COPY, EndSession, OpenSession, OpenSignIn, PRECISION_NOTE, PracticeMessage, PracticePageNoDeps } from "./PracticePage.ts"

const focused = { found: true }
const heading = (name: string) => HtmlLocator.role("heading", { name })
// Real calibration needs sign-in (Matt, 2026-12-18).
const ada = SessionState.SignedIn({ email: "ada@example.com", readings: 0 })
// A signed-in member who isn't an approved calibrator, with no saved defaults.
const plainMember = { defaults: null, approvedCalibrator: false, admin: false }

describe("PracticePage view", () => {
  it.effect("sets up a session, checks the baseline, and reveals the readings at the end", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "practice" })
      s.expect(HtmlLocator.role("heading", { name: "Practice", level: 1 })).toExist()
        .expect(HtmlLocator.role("button", { name: "Blind, in an envelope" })).toHaveAttribute("aria-pressed", "true")
        .expect(HtmlLocator.role("button", { name: "Not blind, statement shown" })).toHaveAttribute("aria-pressed", "false")
        // No deck or category to choose: the server picks each item.
        .expect(HtmlLocator.role("button", { name: /deck/i })).toBeAbsent()
        .expect(Locator.text("practice deck, whose levels Hawkins published")).toExist()
        .expect(HtmlLocator.role("button", { name: "10" })).toHaveAttribute("aria-pressed", "false")
        .click(HtmlLocator.role("button", { name: "1" }))
        .expect(HtmlLocator.role("button", { name: "1" })).toHaveAttribute("aria-pressed", "true")
        // Revealed at the end by default, coming out of the envelope.
        .expect(HtmlLocator.role("button", { name: "All at the end" })).toHaveAttribute("aria-pressed", "true")
        .expect(HtmlLocator.role("button", { name: "After each reading" })).toHaveAttribute("aria-pressed", "false")
        .expect(HtmlLocator.role("checkbox", { name: "Show each statement coming out of its envelope" })).toBeChecked()
        .click("Begin the session")
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Baseline 1 of 4")).toHaveAttribute("tabindex", "-1")
        .expect(Locator.text("The sky is blue")).toExist()
        .click(HtmlLocator.role("button", { name: "Strong" })).resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" })).resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" })).resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Weak" })).resolve(HtmlCommand.Focus, focused)
        .expect(heading("Let's try the baseline again")).toExist()
        .expect(HtmlLocator.role("button", { name: "Continue" })).toBeAbsent()
        // The tester may also go on; the readings are then marked.
        .expect(HtmlLocator.role("button", { name: "Continue anyway" })).toExist()
        // Not signed in (yet): there's no dashboard to mention.
        .expect(Locator.text("You can also continue as you are. Your practice readings are marked.")).toExist()
        .expect(Locator.text("Your practice readings are marked on your dashboard.")).toBeAbsent()
        .click("Retry the baseline").resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" })).resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Weak" })).resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" })).resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Weak" })).resolve(HtmlCommand.Focus, focused)
        .expect(heading("Your baseline is clear")).toExist()
        .click("Continue").resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" }))
        .expect(Locator.text("Opening your session…")).toExist()
        .resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
        .shared(Session, SessionState.SignedIn({ email: "ada@example.com", readings: 0 }))
        .loaded("setup", plainMember)
        // The reading finishes sealed; ending the session reveals it.
        .childEmit(ReadingRun, "1-0", ReadingRunEvents.Finished({ reading: null }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(Locator.text("Opening your envelopes…")).toExist()
        .resolve(EndSession, PracticeMessage.SucceededEndSession({
          session: 1,
          readings: [{ thing: "a quiet morning", reference: null, lo: 300, hi: 400, answered: 4 }]
        }))
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Session complete")).toExist()
        .expect(Locator.text("Now the envelopes open. You tested:")).toExist()
        .expect(Locator.className("is-animated")).toExist()
        .expect(Locator.text("a quiet morning")).toExist()
        // Practice is never added to the community data.
        .expect(Locator.text("No reference level for this one.")).toExist()
        .expect(Locator.text("your reading is the contribution")).toBeAbsent()
        .expect(HtmlLocator.role("link", { name: "your dashboard" })).toHaveAttribute("href", "/dashboard")
    }))

  it.effect("says a sealed reading will be revealed when the session is ended early", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "practice" })
      s.click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
        .click("Begin the session")
        .resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" }))
        .resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
        .childEmit(ReadingRun, "1-0", ReadingRunEvents.Finished({ reading: null }))
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
        .click(Locator.text("End session").pipe(Locator.inside(Locator.className("practice-end"))))
        .expect(Locator.text("Your finished readings stay, and you'll see them revealed. The reading under way is set aside.")).toExist()
        .expect(Locator.text("Nothing has been read yet.")).toBeAbsent()
    }))

  it.effect("reveals each reading after it, without the animation when it's turned off", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "practice" })
      s.click(HtmlLocator.role("button", { name: "After each reading" }))
        .click(HtmlLocator.role("checkbox", { name: "Show each statement coming out of its envelope" }))
        .click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
        .click("Begin the session")
        .resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" }))
        .resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
        .childEmit(ReadingRun, "1-0", ReadingRunEvents.Finished({
          reading: { thing: "a quiet morning", reference: null, lo: 300, hi: 400, answered: 4 }
        }))
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Reading 1 of 3 recorded")).toExist()
        .expect(Locator.text("The envelope opens. You tested:")).toExist()
        .expect(Locator.text("a quiet morning")).toExist()
        .expect(Locator.className("envelope-reveal")).toExist()
        .expect(Locator.className("is-animated")).toBeAbsent()
    }))

  it.effect("offers a real calibration of catalog topics, and explains a session that couldn't open", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "real" })
      s.shared(Session, ada).loaded("setup", plainMember)
        .expect(HtmlLocator.role("heading", { name: "Calibration sessions", level: 1 })).toExist()
        .expect(heading("Set up a calibration session")).toExist()
        // Always blind: no choice to see the statement.
        .expect(HtmlLocator.role("button", { name: "Not blind, statement shown" })).toBeAbsent()
        .expect(Locator.text("at random from the topics with the fewest readings so far")).toExist()
        .click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
        .click("Begin the session")
        .resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" }))
        .resolve(OpenSession, PracticeMessage.FailedOpenSession({ session: 1, reason: "Offline" }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("The session is waiting to open")).toExist()
        .expect(HtmlLocator.role("alert")).toHaveText("Offline")
        .expect(HtmlLocator.role("button", { name: "Try again" })).toExist()
    }))

  it.effect("goes on after a failed baseline in a real session, and says the readings stay out of the community data", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "real" })
      s.shared(Session, ada).loaded("setup", plainMember)
        .click(HtmlLocator.role("button", { name: "1" }))
        .click("Begin the session")
        .resolve(HtmlCommand.Focus, focused)
      for (let i = 0; i < 4; i++) s.click(HtmlLocator.role("button", { name: "Weak" })).resolve(HtmlCommand.Focus, focused)
      s.expect(Locator.text("Your readings are kept on your dashboard, marked, and not added to the community data.")).toExist()
        .click("Continue anyway").resolve(HtmlCommand.Focus, focused)
        .expect(heading("Permission")).toExist()
        .expect(Locator.text("If it tests Weak: your readings are kept on your dashboard")).toExist()
        .click(HtmlLocator.role("button", { name: "Weak" }))
        .resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
        .childEmit(ReadingRun, "1-0", ReadingRunEvents.Finished({ reading: null }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(EndSession, PracticeMessage.SucceededEndSession({
          session: 1,
          readings: [{ thing: "Calm", reference: null, lo: 300, hi: 400, answered: 4 }]
        }))
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
        .expect(Locator.text("Baseline check: some answers didn't match.")).toExist()
        .expect(Locator.text("Your readings are kept on your dashboard, marked, and not added to the community data.")).toExist()
        // A marked reading isn't added, so it isn't called the contribution.
        .expect(Locator.text("No reference level for this one.")).toExist()
        .expect(Locator.text("your reading is the contribution")).toBeAbsent()
    }))

  it.effect("calls an unmarked real reading with no reference level the contribution", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "real" })
      s.shared(Session, ada).loaded("setup", plainMember)
        .click(HtmlLocator.role("button", { name: "1" }))
        .click(HtmlLocator.role("button", { name: "After each reading" }))
        .click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
        .click("Begin the session")
        .resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" }))
        .resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
        .childEmit(ReadingRun, "1-0", ReadingRunEvents.Finished({ reading: { thing: "Calm", reference: null, lo: 300, hi: 400, answered: 4 } }))
        .resolve(HtmlCommand.Focus, focused)
        .resolve(EndSession, PracticeMessage.SucceededEndSession({
          session: 1,
          readings: [{ thing: "Calm", reference: null, lo: 300, hi: 400, answered: 4 }]
        }))
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
        .expect(Locator.text("No reference level for this one: your reading is the contribution.")).toExist()
    }))

  it.effect("reveals a member only as a member: no name, no level, no range", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "real" })
      s.shared(Session, ada).loaded("setup", plainMember)
        .expect(Locator.text("A member is never named: you'll learn only that you calibrated a member.")).toExist()
        .click(HtmlLocator.role("button", { name: "2" }))
        .click(HtmlLocator.role("button", { name: "After each reading" }))
        .click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
        .click("Begin the session")
        .resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" }))
        .resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
        .childEmit(ReadingRun, "1-0", ReadingRunEvents.Finished({ reading: { _tag: "MemberReading" } }))
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Reading 1 of 2 recorded")).toExist()
        .expect(Locator.text("You calibrated a member.")).toExist()
        .expect(Locator.text("A member").pipe(Locator.inside(Locator.className("envelope-reveal")))).toExist()
        .expect(Locator.text("Your blind reading")).toBeAbsent()
        .expect(Locator.text("statements")).toBeAbsent()
        .expect(Locator.text("Who they are and their level stay private, to everyone, them included.")).toExist()
    }))

  it.effect("speaks of no envelope in not-blind practice, between readings and at the end", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "practice" })
      s.click(HtmlLocator.role("button", { name: "Not blind, statement shown" }))
        .click(HtmlLocator.role("checkbox", { name: "Start with a baseline check" }))
        .click("Begin the session")
        .resolve(HtmlCommand.Focus, focused)
        .click(HtmlLocator.role("button", { name: "Strong" }))
        .resolve(OpenSession, PracticeMessage.SucceededOpenSession({ session: 1, id: "s1" }))
        .childEmit(ReadingRun, "1-0", ReadingRunEvents.Finished({ reading: null }))
        .resolve(RefreshReadings, Component.noop)
        .resolve(HtmlCommand.Focus, focused)
        .expect(Locator.text("You'll see what you tested together at the end of the session.")).toExist()
        .expect(Locator.text("sealed")).toBeAbsent()
        .click(Locator.text("End session").pipe(Locator.inside(Locator.className("practice-end"))))
        .click(HtmlLocator.role("button", { name: "End session" }).pipe(Locator.inside(Locator.className("practice-dialog"))))
        .resolve(HtmlCommand.Focus, focused)
        .expect(Locator.text("Gathering your readings…")).toExist()
        .expect(Locator.text("envelope")).toBeAbsent()
        .resolve(EndSession, PracticeMessage.FailedEndSession({ session: 1, reason: "Offline" }))
        .resolve(HtmlCommand.Focus, focused)
        .expect(heading("Your readings are waiting")).toExist()
    }))

  it.effect("asks a signed-out visitor to sign in before calibrating, with practice one click away", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "real" })
      // Until it's known who is signed in, nothing to start.
      s.expect(Locator.text("Checking whether you're signed in…")).toExist()
        .expect(HtmlLocator.role("button", { name: "Begin the session" })).toBeAbsent()
        .shared(Session, SessionState.SignedOut())
        .expect(heading("Sign in to calibrate")).toExist()
        .expect(Locator.text("No approval is needed")).toExist()
        .expect(heading("Set up a calibration session")).toBeAbsent()
        .expect(HtmlLocator.role("button", { name: "Begin the session" })).toBeAbsent()
        .expect(HtmlLocator.role("link", { name: "start a practice session" })).toHaveAttribute("href", "/practice")
        .loaded("signIn", { available: true })
        .click(HtmlLocator.role("button", { name: "Sign in" }))
        .expectExact(OpenSignIn.make({}))
        .resolve(OpenSignIn, PracticeMessage.CompletedOpenSignIn())
        // Signed in, the setup is there.
        .shared(Session, ada)
        .loaded("setup", plainMember)
        .expect(heading("Set up a calibration session")).toExist()
        .expect(heading("Sign in to calibrate")).toBeAbsent()
    }))

  it.effect("says plainly when sign-in isn't switched on yet, and offers no sign-in button", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "real" })
      s.shared(Session, SessionState.SignedOut())
        .loaded("signIn", { available: false })
        .expect(heading("Sign-in opens soon")).toExist()
        .expect(Locator.text("Email sign-in isn't switched on yet")).toExist()
        .expect(HtmlLocator.role("button", { name: "Sign in" })).toBeAbsent()
        .expect(HtmlLocator.role("button", { name: "Begin the session" })).toBeAbsent()
        .expect(HtmlLocator.role("link", { name: "start a practice session" })).toHaveAttribute("href", "/practice")
    }))

  it.effect("keeps practice open to signed-out visitors", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "practice" })
      s.shared(Session, SessionState.SignedOut())
        .expect(heading("Set up a practice session")).toExist()
        .expect(heading("Sign in to calibrate")).toBeAbsent()
        .expect(HtmlLocator.role("button", { name: "Begin the session" })).toExist()
    }))

  it.effect("starts at exact, shows the session's steps, and offers a signed-in member to save the setup as their default", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(PracticePageNoDeps, { kind: "practice" })
      s.shared(Session, SessionState.SignedOut())
        .expect(HtmlLocator.role("button", { name: "Exact" })).toHaveAttribute("aria-pressed", "true")
        .expect(HtmlLocator.role("button", { name: "Within 100" })).toHaveAttribute("aria-pressed", "false")
        .expect(Locator.text(PRECISION_NOTE)).toExist()
        .expect(HtmlLocator.role("list", { name: "Steps of this session" })).toExist()
        .expect(Locator.attr("aria-current", "step")).toHaveText("Set up")
        // Signed out: nothing to save to.
        .expect(HtmlLocator.role("button", { name: DEFAULTS_COPY.button })).toBeAbsent()
        .shared(Session, ada)
        .loaded("setup", { ...plainMember, defaults: { precision: 100, length: 5, reveal: "each", blind: true, animate: true, withBaseline: true } })
        // The member's own default applies.
        .expect(HtmlLocator.role("button", { name: "Within 100" })).toHaveAttribute("aria-pressed", "true")
        .expect(HtmlLocator.role("button", { name: DEFAULTS_COPY.button })).toExist()
        .click(HtmlLocator.role("button", { name: DEFAULTS_COPY.button }))
        .resolve(SaveSessionDefaults, { defaults: null, approvedCalibrator: false, admin: false })
        .expect(Locator.text(DEFAULTS_COPY.saved)).toExist()
    }))
})
