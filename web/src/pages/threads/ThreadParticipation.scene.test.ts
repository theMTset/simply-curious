import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import type { ThreadDetail } from "#domain/Threads"
import { Locator } from "effect/ui/testing"
import { Session, SessionState } from "#session/components/Session"
import { JoinThread } from "#threads/queries/Threads"
import { ThreadPageNoDeps } from "./ThreadPage.ts"
import { ThreadsPageNoDeps } from "./ThreadsPage.ts"

const signedIn = SessionState.SignedIn({ email: "reader@example.org", readings: 0 })
const reply = HtmlLocator.role("button", { name: "Reply" })
const join = HtmlLocator.role("button", { name: "Ask to join" })
const date = "2026-12-23T12:00:00Z"
const detail: ThreadDetail = {
  thread: {
    id: "one", title: "What did you notice?", topic: "practice", state: "open",
    author: "Sam", authorProfile: null, replies: 0, createdAt: date, lastActivity: date,
    about: null, access: "open", body: "Tell us about your practice.", aboutTitle: null, similarTo: null
  },
  viewer: { role: null, request: null, canRead: true },
  memberCount: 1, members: [], replies: [], proposals: [], requests: []
}
const restricted: ThreadDetail = {
  ...detail,
  thread: { ...detail.thread, access: "members", body: "" },
  viewer: { ...detail.viewer, canRead: false }
}

describe("Finding and participating in conversations", () => {
  it.effect("clears search and topic while keeping the article and offers a way off an empty page", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadsPageNoDeps, {
        route: { _tag: "Threads", params: {}, search: { topic: "media", q: "bird", about: "sky", page: 4 } }
      })
      s.shared(Session, signedIn).loaded("threads", { threads: [], total: 2, nextOffset: null })
        .expect(HtmlLocator.role("link", { name: "Clear search and topic" })).toHaveAttribute("href", "/threads?about=sky")
        .expect(Locator.text("Back to first page")).toExist()
    }))

  it.effect("lets a nonmember focus an open reply without losing text or joining", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadPageNoDeps, { id: "one" })
      const field = HtmlLocator.label("Your reply")
      s.shared(Session, signedIn).loaded("thread", detail)
        .expect(HtmlLocator.role("link", { name: "More conversations in Practice" })).toHaveAttribute("href", "/threads?topic=practice")
        .type(field, "I noticed").click(reply).resolve(HtmlCommand.Focus, { found: true })
        .expect(field).toHaveValue("I noticed")
    }))

  it.effect("lets a visitor ask once and keeps members-only replies hidden", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadPageNoDeps, { id: "one" })
      s.shared(Session, signedIn).loaded("thread", restricted)
        .expect(reply).toBeAbsent().expect(HtmlLocator.label("Your reply")).toBeAbsent()
        .click(join).resolve(JoinThread, { status: "pending" })
        .loaded("thread", { ...restricted, viewer: { ...restricted.viewer, request: "pending" } })
        .expect(join).toBeAbsent().expect(Locator.text("Your request to join is with the conversation's moderators.")).toExist()
    }))

  it.effect("offers a similar conversation after a declined request without inviting another request", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadPageNoDeps, { id: "one" })
      s.shared(Session, signedIn).loaded("thread", { ...restricted, viewer: { ...restricted.viewer, request: "declined" } })
        .expect(join).toBeAbsent().expect(reply).toBeAbsent()
        .expect(HtmlLocator.role("link", { name: "Start a similar thread" })).toHaveAttribute("href", /similar=one/)
    }))

  it.effect("shows the post and reply controls to an accepted member", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadPageNoDeps, { id: "one" })
      s.shared(Session, signedIn).loaded("thread", {
        ...restricted,
        thread: { ...restricted.thread, body: "Members can read this." },
        viewer: { role: "member", request: null, canRead: true }
      })
        .expect(join).toBeAbsent().expect(Locator.text("Members can read this.")).toExist()
        .click(reply).resolve(HtmlCommand.Focus, { found: true })
        .expect(HtmlLocator.label("Your reply")).toExist()
    }))

  for (const state of ["locked", "closed"] as const) {
    it.effect(`hides the reply shortcut when ${state}`, () =>
      Effect.gen(function*() {
        const s = yield* HtmlScene.make(ThreadPageNoDeps, { id: "one" })
        s.shared(Session, signedIn).loaded("thread", { ...detail, thread: { ...detail.thread, state } })
          .expect(reply).toBeAbsent().expect(HtmlLocator.label("Your reply")).toBeAbsent()
      }))
  }

  it.effect("only offers reply controls to signed-in readers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadPageNoDeps, { id: "one" })
      s.shared(Session, SessionState.SignedOut()).loaded("thread", detail)
        .expect(reply).toBeAbsent().expect(join).toBeAbsent()
    }))
})
