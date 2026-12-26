import { VoiceSetting } from "#readings/VoiceAnswers"
import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { POOL_HINT } from "#account/components/PoolChoice"
import { SaveNavigationRunsChoice, SavePool, SaveProfileVisibility, SaveReadingsVisibility } from "#account/queries/Profile"
import { Session, SessionState } from "#session/components/Session"
import { HtmlCommand } from "effect/ui/html"
import { APPROVED_CALIBRATOR_NOTE, FORGET_RUNS_WARNING, KEEP_RUNS_HINT, KEEP_RUNS_LABEL, SettingsMessage, SettingsPageNoDeps, VISIBILITY_HINT } from "./SettingsPage.ts"

const toggle = HtmlLocator.role("checkbox", { name: "Show my readings publicly" })
const profile = { firstName: "", username: "", location: "", bio: "" }
const visibility = { firstName: true, username: true, location: false, bio: false }
const signedIn = SessionState.SignedIn({ email: "di@example.com", readings: 0 })

describe("SettingsPage view", () => {
  it.effect("keeps the public-readings checkbox enabled while it saves, so keyboard focus stays on it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(SettingsPageNoDeps, {})
      s.expectMount(VoiceSetting()).shared(Session, SessionState.SignedIn({ email: "di@example.com", readings: 0 })).expectMount(VoiceSetting())
        .loaded("profile", profile)
        .loaded("readingsVisibility", { public: false })
        .loaded("pool", { inPool: true })
        .loaded("setup", { defaults: null, approvedCalibrator: false, admin: false })
        .loaded("visibility", visibility)
        .loaded("keepRuns", { keep: false })
        .expect(toggle).toBeChecked(false)
        .click(toggle)
        // Saving: a disabled control would lose keyboard focus.
        .expect(toggle).toBeDisabled(false)
        .resolve(SaveReadingsVisibility, SettingsMessage.SucceededSaveReadingsVisibility({ public: true }))
        .expect(toggle).toBeChecked()
        .expect(Locator.text("Your readings are public.")).toExist()
    }))
  it.effect("says what making readings public shows, past readings included", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(SettingsPageNoDeps, {})
      s.expectMount(VoiceSetting()).shared(Session, SessionState.SignedIn({ email: "di@example.com", readings: 0 })).expectMount(VoiceSetting())
        .loaded("profile", profile)
        .loaded("readingsVisibility", { public: false })
        .loaded("pool", { inPool: true })
        .loaded("setup", { defaults: null, approvedCalibrator: false, admin: false })
        .loaded("visibility", visibility)
        .loaded("keepRuns", { keep: false })
        .expect(toggle).toHaveAttribute("aria-describedby", "readings-public-hint")
        .expect(Locator.text(
          "Lists your real readings, the ones you've already made too, on each item's calibration data: the range, precision and day of each, under the name you show others (see Who sees what; otherwise \"A member\"). You can turn it off any time to make them private again."
        )).toExist()
    }))

  it.effect("shows the calibration pool on by default, and saves turning it off", () =>
    Effect.gen(function*() {
      const pool = HtmlLocator.role("checkbox", { name: "Include me in calibration sessions" })
      const s = yield* HtmlScene.make(SettingsPageNoDeps, {})
      s.expectMount(VoiceSetting()).shared(Session, SessionState.SignedIn({ email: "di@example.com", readings: 0 })).expectMount(VoiceSetting())
        .loaded("profile", profile)
        .loaded("readingsVisibility", { public: false })
        .loaded("pool", { inPool: true })
        .loaded("setup", { defaults: null, approvedCalibrator: false, admin: false })
        .loaded("visibility", visibility)
        .loaded("keepRuns", { keep: false })
        .expect(HtmlLocator.role("region", { name: "Calibration pool" })).toExist()
        .expect(pool).toBeChecked()
        .expect(pool).toHaveAttribute("aria-describedby", "in-pool-hint")
        .expect(Locator.text(POOL_HINT)).toExist()
        .click(pool)
        .expect(pool).toBeDisabled(false)
        .resolve(SavePool, SettingsMessage.SucceededSavePool({ inPool: false }))
        .expect(pool).toBeChecked(false)
        .expect(Locator.text("You're not in the calibration pool.")).toExist()
    }))

  it.effect("lets the member choose which fields others see, names shown and the rest hidden by default", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(SettingsPageNoDeps, {})
      const showUsername = HtmlLocator.role("checkbox", { name: "Show my username" })
      const showLocation = HtmlLocator.role("checkbox", { name: "Show my location" })
      s.expectMount(VoiceSetting()).shared(Session, signedIn).expectMount(VoiceSetting())
        .loaded("profile", { ...profile, username: "di_d", location: "Leeds" })
        .loaded("readingsVisibility", { public: false })
        .loaded("pool", { inPool: true })
        .loaded("setup", { defaults: null, approvedCalibrator: false, admin: false })
        .loaded("visibility", visibility)
        .loaded("keepRuns", { keep: false })
        .expect(HtmlLocator.role("group", { name: "What others can see" })).toExist()
        .expect(Locator.text(VISIBILITY_HINT)).toExist()
        .expect(HtmlLocator.role("checkbox", { name: "Show my first name" })).toBeChecked()
        .expect(showUsername).toBeChecked()
        .expect(showLocation).toBeChecked(false)
        .expect(HtmlLocator.role("checkbox", { name: "Show my about you" })).toBeChecked(false)
        // The member still sees their own location in the form.
        .expect(HtmlLocator.role("textbox", { name: "Location" })).toHaveValue("Leeds")
        .expect(HtmlLocator.role("link", { name: "See your public profile" })).toHaveAttribute("href", "/profiles/di_d")
        .click(showLocation)
        .expect(showLocation).toBeDisabled(false)
        .resolve(SaveProfileVisibility, { ...visibility, location: true })
        .expect(showLocation).toBeChecked()
        .expect(Locator.text("Your choices are saved.")).toExist()
        .click(showUsername)
        .resolve(SaveProfileVisibility, { ...visibility, location: true, username: false })
        .expect(showUsername).toBeChecked(false)
        // No public profile without a shown username.
        .expect(HtmlLocator.role("link", { name: "See your public profile" })).toBeAbsent()
    }))

  it.effect("keeps navigations on by default, asks before turning it off, and turns it back on at once", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(SettingsPageNoDeps, {})
      const keep = HtmlLocator.role("checkbox", { name: KEEP_RUNS_LABEL })
      s.expectMount(VoiceSetting()).shared(Session, signedIn).expectMount(VoiceSetting())
        .loaded("profile", profile)
        .loaded("readingsVisibility", { public: false })
        .loaded("pool", { inPool: true })
        .loaded("setup", { defaults: null, approvedCalibrator: false, admin: false })
        .loaded("visibility", visibility)
        .loaded("keepRuns", { keep: true })
        .expect(HtmlLocator.role("region", { name: "Your navigations" })).toExist()
        .expect(keep).toBeChecked()
        .expect(keep).toHaveAttribute("aria-describedby", "keep-runs-hint")
        .expect(Locator.text(KEEP_RUNS_HINT)).toExist()
        // Off deletes kept issues: it asks first, and says so.
        .click(keep)
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(keep).toBeChecked()
        .expect(Locator.text(FORGET_RUNS_WARNING)).toExist()
        .click(HtmlLocator.role("button", { name: "Keep them" }))
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(Locator.text(FORGET_RUNS_WARNING)).toBeAbsent()
        .expect(keep).toBeChecked()
        .click(keep)
        .resolve(HtmlCommand.Focus, { found: true })
        .click(HtmlLocator.role("button", { name: "Turn off and delete" }))
        .resolve(HtmlCommand.Focus, { found: true })
        .resolve(SaveNavigationRunsChoice, { keep: false })
        .expect(keep).toBeChecked(false)
        .expect(Locator.text("Your past navigations aren't kept.")).toExist()
        // On again at once: nothing is deleted by turning it on.
        .click(keep)
        .resolve(SaveNavigationRunsChoice, { keep: true })
        .expect(keep).toBeChecked()
        .expect(Locator.text("Your past navigations are kept on your dashboard.")).toExist()
    }))

  it.effect("tells a member their own session default and approval, and links a site admin to approving calibrators", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(SettingsPageNoDeps, {})
      s.expectMount(VoiceSetting()).shared(Session, SessionState.SignedIn({ email: "ada@example.com", readings: 0 })).expectMount(VoiceSetting())
        .loaded("profile", { firstName: "", username: "", location: "", bio: "" })
        .loaded("readingsVisibility", { public: false })
        .loaded("pool", { inPool: true })
        .loaded("setup", { defaults: null, approvedCalibrator: false, admin: false })
        .loaded("visibility", { firstName: true, username: true, location: false, bio: false })
        .loaded("keepRuns", { keep: true })
        .expect(Locator.text("New sessions start with the site's settings: exact, 3 readings, revealed at the end, with a baseline check.")).toExist()
        .expect(Locator.text(APPROVED_CALIBRATOR_NOTE)).toBeAbsent()
        .expect(HtmlLocator.role("link", { name: "approve calibrators" })).toBeAbsent()
        .loaded("setup", {
          defaults: { precision: 10, length: 1, reveal: "each", blind: true, animate: true, withBaseline: false },
          approvedCalibrator: true,
          admin: true
        })
        .expect(Locator.text("Your own default for new sessions: within 10, 1 reading, revealed after each reading, without a baseline check.")).toExist()
        .expect(Locator.text(APPROVED_CALIBRATOR_NOTE)).toExist()
        .expect(HtmlLocator.role("link", { name: "approve calibrators" })).toHaveAttribute("href", "/admin/calibrators")
    }))
})
