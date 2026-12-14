import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { POOL_HINT } from "#account/components/PoolChoice"
import { SavePool } from "#account/queries/Profile"
import { Forbidden } from "#domain/Auth"
import { Session, SessionState } from "#session/components/Session"
import { WelcomeMessage, WelcomePageNoDeps } from "./WelcomePage.ts"

const pool = HtmlLocator.role("checkbox", { name: "Include me in calibration sessions" })
const signedIn = SessionState.SignedIn({ email: "new@example.com", readings: 0 })

describe("WelcomePage view", () => {
  it.effect("shows the calibration pool as on, and lets the member continue as it is", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(WelcomePageNoDeps, {})
      s.shared(Session, signedIn)
        .loaded("pool", { inPool: true })
        .expect(HtmlLocator.role("heading", { name: "Welcome to Simply Curious", level: 1 })).toExist()
        .expect(HtmlLocator.role("region", { name: "Calibration pool" })).toExist()
        .expect(pool).toBeChecked()
        .expect(Locator.text(POOL_HINT)).toExist()
        // Nothing of a level, ever: only that it rose.
        .expect(Locator.text("never the number")).toExist()
        .expect(HtmlLocator.role("link", { name: "Continue to your dashboard" })).toHaveAttribute("href", "/dashboard")
    }))

  it.effect("lets the member turn it off and still continue", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(WelcomePageNoDeps, {})
      s.shared(Session, signedIn)
        .loaded("pool", { inPool: true })
        .click(pool)
        // Saving: the checkbox stays enabled, so keyboard focus stays on it.
        .expect(pool).toBeDisabled(false)
        .resolve(SavePool, WelcomeMessage.SucceededSavePool({ inPool: false }))
        .expect(pool).toBeChecked(false)
        .expect(Locator.text("You're not in the calibration pool.")).toExist()
        .expect(HtmlLocator.role("link", { name: "Continue to your dashboard" })).toExist()
    }))

  it.effect("says when the choice couldn't be saved", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(WelcomePageNoDeps, {})
      s.shared(Session, signedIn)
        .loaded("pool", { inPool: true })
        .click(pool)
        .fail(SavePool, new Forbidden({ message: "No." }))
        .expect(HtmlLocator.role("alert")).toHaveText("Your choice couldn't be saved. Check your connection, then try again.")
        .expect(pool).toBeChecked()
    }))

  it.effect("asks a signed-out visitor to sign in", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(WelcomePageNoDeps, {})
      s.shared(Session, SessionState.SignedOut())
        .expect(HtmlLocator.role("heading", { name: "Sign in to get started" })).toExist()
        .expect(pool).toBeAbsent()
    }))
})
