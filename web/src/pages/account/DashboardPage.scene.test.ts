import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { DeleteNavigationRun, ReadNotifications } from "#account/queries/Profile"
import { RunNotFound } from "#domain/Account"
import { Session, SessionState } from "#session/components/Session"
import { DashboardPageNoDeps, LEVEL_ROSE, LEVEL_ROSE_NOTE } from "./DashboardPage.ts"

const profile = { firstName: "", username: "", location: "", bio: "" }
const signedIn = SessionState.SignedIn({ email: "di@example.com", readings: 2 })
const tags = { precision: 50, finishedAt: "2026-12-05T10:00:00.000Z", blind: true, baselineFailed: false, permissionNo: false, byHand: false }
const readings = {
  real: {
    readings: [
      { _tag: "MemberReading" as const, id: "m1", ...tags },
      { id: "t1", thing: "Calm", reference: null, lo: 300, hi: 350, answered: 6, ...tags }
    ],
    total: 2
  },
  practice: { readings: [], total: 0 }
}

describe("DashboardPage view", () => {
  it.effect("lists a member reading only as a member: no name, no range", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DashboardPageNoDeps, {})
      s.shared(Session, signedIn)
        .loaded("readings", readings)
        .loaded("profile", profile)
        .loaded("notifications", { notifications: [] })
        .loaded("runs", { runs: [] })
        .loaded("keepRuns", { keep: false })
        .expect(HtmlLocator.role("rowheader", { name: "A member" })).toExist()
        .expect(HtmlLocator.role("cell", { name: "Kept private" })).toExist()
        .expect(HtmlLocator.role("rowheader", { name: "Calm" })).toExist()
        .expect(HtmlLocator.role("cell", { name: "300–350" })).toExist()
        // No notices, no notices section.
        .expect(HtmlLocator.role("region", { name: "Notices" })).toBeAbsent()
    }))

  it.effect("tells the member their level rose, never the number, and marks it read", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DashboardPageNoDeps, {})
      s.shared(Session, signedIn)
        .loaded("readings", readings)
        .loaded("profile", profile)
        .loaded("notifications", { notifications: [{ id: "n1", kind: "levelRose", createdOn: "2026-12-10", read: false }] })
        .loaded("runs", { runs: [] })
        .loaded("keepRuns", { keep: false })
        .expect(HtmlLocator.role("region", { name: "Notices" })).toExist()
        .expect(Locator.text(LEVEL_ROSE)).toExist()
        .expect(Locator.text("Dec 10, 2026")).toExist()
        .expect(Locator.text("New")).toExist()
        .expect(Locator.text(LEVEL_ROSE_NOTE)).toExist()
        .click(HtmlLocator.role("button", { name: "Mark as read" }))
        // Saving: the button stays focusable, marked unavailable.
        .expect(HtmlLocator.role("button", { name: "Marking as read…" })).toHaveAttribute("aria-disabled", "true")
        .resolve(ReadNotifications, { notifications: [{ id: "n1", kind: "levelRose", createdOn: "2026-12-10", read: true }] })
        .loaded("notifications", { notifications: [{ id: "n1", kind: "levelRose", createdOn: "2026-12-10", read: true }] })
        .loaded("runs", { runs: [] })
        .loaded("keepRuns", { keep: false })
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(Locator.text("New")).toBeAbsent()
        .expect(HtmlLocator.role("button", { name: "Mark as read" })).toBeAbsent()
        .expect(Locator.text(LEVEL_ROSE)).toExist()
    }))

  it.effect("shows no navigations section while navigations aren't kept", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DashboardPageNoDeps, {})
      s.shared(Session, signedIn)
        .loaded("readings", readings)
        .loaded("profile", profile)
        .loaded("notifications", { notifications: [] })
        .loaded("runs", { runs: [] })
        .loaded("keepRuns", { keep: false })
        .expect(HtmlLocator.role("region", { name: "Your navigations" })).toBeAbsent()
    }))

  it.effect("lists kept navigations, each deletable whole once confirmed", () =>
    Effect.gen(function*() {
      const run = { id: "n1", issue: "Patience with my sister", article: { id: "sc-patience", title: "Patience" }, finishedAt: "2026-12-06T10:00:00.000Z" }
      const s = yield* HtmlScene.make(DashboardPageNoDeps, {})
      const remove = HtmlLocator.role("button", { name: "Delete the navigation from Dec 6, 2026: Patience with my sister" })
      s.shared(Session, signedIn)
        .loaded("readings", readings)
        .loaded("profile", profile)
        .loaded("notifications", { notifications: [] })
        .loaded("runs", { runs: [run] })
        .loaded("keepRuns", { keep: true })
        .expect(HtmlLocator.role("region", { name: "Your navigations" })).toExist()
        .expect(Locator.text("Patience with my sister")).toExist()
        .expect(HtmlLocator.role("link", { name: "Patience" })).toHaveAttribute("href", "/archive/page/sc-patience")
        .click(remove)
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(HtmlLocator.role("group", { name: "Delete this navigation?" })).toExist()
        // Keeping it asks nothing more.
        .click(HtmlLocator.role("button", { name: "Keep it" }))
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(HtmlLocator.role("group", { name: "Delete this navigation?" })).toBeAbsent()
        .click(remove)
        .resolve(HtmlCommand.Focus, { found: true })
        .click(HtmlLocator.role("button", { name: "Yes, delete it" }))
        .expect(HtmlLocator.role("button", { name: "Deleting…" })).toHaveAttribute("aria-disabled", "true")
        .resolve(DeleteNavigationRun, { runs: [] })
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(HtmlLocator.role("group", { name: "Delete this navigation?" })).toBeAbsent()
    }))

  it.effect("says when a kept navigation can't be deleted", () =>
    Effect.gen(function*() {
      const run = { id: "n1", issue: "Rest", article: { id: "sc-patience", title: "Patience" }, finishedAt: "2026-12-06T10:00:00.000Z" }
      const s = yield* HtmlScene.make(DashboardPageNoDeps, {})
      s.shared(Session, signedIn)
        .loaded("readings", readings)
        .loaded("profile", profile)
        .loaded("notifications", { notifications: [] })
        .loaded("runs", { runs: [run] })
        .loaded("keepRuns", { keep: true })
        .click(HtmlLocator.role("button", { name: "Delete the navigation from Dec 6, 2026: Rest" }))
        .resolve(HtmlCommand.Focus, { found: true })
        .click(HtmlLocator.role("button", { name: "Yes, delete it" }))
        .fail(DeleteNavigationRun, new RunNotFound({ message: "That navigation run isn't on your dashboard." }))
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(HtmlLocator.role("alert")).toHaveText("That navigation run isn't on your dashboard.")
    }))
})
