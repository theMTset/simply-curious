import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { HtmlCommand } from "effect/ui/html"
import { Locator } from "effect/ui/testing"
import { SetCalibrator } from "#admin/queries/Calibrators"
import { AdminOnly } from "#domain/Admin"
import { Session, SessionState } from "#session/components/Session"
import { CALIBRATORS_COPY, CalibratorsPageNoDeps } from "./CalibratorsPage.ts"

const focused = { found: true }
const admin = SessionState.SignedIn({ email: "admin@example.com", readings: 0 })
const members = {
  members: [
    { id: "u1", name: "Ada", email: "ada@example.com", approved: true },
    { id: "u2", name: "A member", email: "bo@example.com", approved: false }
  ]
}

describe("CalibratorsPage view", () => {
  it.effect("lists members with their address and status, and approves one", () =>
    Effect.gen(function*() {
      const approveBo = HtmlLocator.role("button", { name: "Approve: A member, bo@example.com" })
      const s = yield* HtmlScene.make(CalibratorsPageNoDeps, {})
      s.resolve(HtmlCommand.Focus, focused)
        .shared(Session, admin)
        .loaded("members", members)
        .expect(HtmlLocator.role("heading", { name: CALIBRATORS_COPY.title })).toExist()
        .expect(Locator.text(CALIBRATORS_COPY.lede)).toExist()
        .expect(Locator.text("ada@example.com")).toExist()
        .expect(HtmlLocator.role("button", { name: "Remove approval: Ada, ada@example.com" })).toExist()
        .click(approveBo)
        .expect(Locator.text("Saving…")).toExist()
        .resolve(SetCalibrator, { members: members.members.map((m) => ({ ...m, approved: true })) })
        .expect(Locator.text("A member (bo@example.com) is now an approved calibrator.")).toExist()
    }))

  it.effect("filters by name or address", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibratorsPageNoDeps, {})
      s.resolve(HtmlCommand.Focus, focused)
        .shared(Session, admin)
        .loaded("members", members)
        .type(HtmlLocator.role("searchbox", { name: CALIBRATORS_COPY.filter }), "bo@")
        .expect(Locator.text("ada@example.com")).toBeAbsent()
        .expect(Locator.text("bo@example.com")).toExist()
        .type(HtmlLocator.role("searchbox", { name: CALIBRATORS_COPY.filter }), "zzz")
        .expect(Locator.text("No members match.")).toExist()
    }))

  it.effect("tells anyone but an admin only that the page is for site admins", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibratorsPageNoDeps, {})
      s.resolve(HtmlCommand.Focus, focused)
        .shared(Session, SessionState.SignedIn({ email: "bo@example.com", readings: 0 }))
        .loadFailed("members", new AdminOnly({ message: CALIBRATORS_COPY.adminsOnly }))
        .expect(Locator.text(CALIBRATORS_COPY.adminsOnly)).toExist()
        .expect(HtmlLocator.role("table")).toBeAbsent()
    }))

  it.effect("asks anyone signed out to sign in as a site admin", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CalibratorsPageNoDeps, {})
      s.resolve(HtmlCommand.Focus, focused)
        .shared(Session, SessionState.SignedOut())
        .expect(Locator.text(CALIBRATORS_COPY.signIn)).toExist()
        .expect(HtmlLocator.role("table")).toBeAbsent()
    }))
})
