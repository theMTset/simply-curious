import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlCommand } from "effect/ui/html"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Session, SessionState } from "#session/components/Session"
import { ThreadsPageNoDeps, type ThreadsRoute } from "./ThreadsPage.ts"

const route = (topic: string): ThreadsRoute => ({ _tag: "Threads", params: {}, search: { page: 1, topic } })
const start = HtmlLocator.role("button", { name: "Start a conversation" })
const topic = HtmlLocator.role("combobox", { name: "Topic" })
const access = HtmlLocator.label("Who can read it?")
const signedIn = SessionState.SignedIn({ email: "reader@example.org", readings: 0 })

describe("Thread composer", () => {
  it.effect("uses the current filter for a new conversation and preserves a resumed draft", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadsPageNoDeps, { route: route("media") })
      s.shared(Session, signedIn).props({ route: route("practice") })
        .keepPending("threads").click(start).resolve(HtmlCommand.Focus, { found: true })
        .expect(topic).toHaveValue("practice")
        .change(topic, { value: "meta" })
        .type(HtmlLocator.label("Title"), "A question")
        .click("Cancel").resolve(HtmlCommand.Focus, { found: true })
        .props({ route: route("questions") })
        .keepPending("threads").click(start).resolve(HtmlCommand.Focus, { found: true })
        .expect(topic).toHaveValue("meta")
        .expect(HtmlLocator.label("Title")).toHaveValue("A question")
    }))

  it.effect("falls back to Questions when a filter is unknown", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadsPageNoDeps, { route: route("media") })
      s.shared(Session, signedIn).props({ route: route("unknown") })
        .keepPending("threads").click(start).resolve(HtmlCommand.Focus, { found: true })
        .expect(topic).toHaveValue("questions")
    }))

  it.effect("keeps a members-only draft private when reopened under another filter", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadsPageNoDeps, { route: route("practice") })
      s.shared(Session, signedIn).keepPending("threads").click(start).resolve(HtmlCommand.Focus, { found: true })
        .change(access, { value: "members" })
        .click("Cancel").resolve(HtmlCommand.Focus, { found: true })
        .props({ route: route("media") })
        .keepPending("threads").click(start).resolve(HtmlCommand.Focus, { found: true })
        .expect(access).toHaveValue("members")
        .expect(topic).toHaveValue("practice")
    }))

  it.effect("describes who can see the post as access changes", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ThreadsPageNoDeps, { route: route("questions") })
      s.shared(Session, signedIn).keepPending("threads").click(start).resolve(HtmlCommand.Focus, { found: true })
        .change(access, { value: "members" })
        .expect(HtmlLocator.role("status", { name: "Visibility" })).toHaveText(
          "Only members can read the post and replies. Everyone can see its title, topic and what it's about, your public name, when it started and was last active, and how many members and replies it has."
        )
        .change(access, { value: "open" })
        .expect(HtmlLocator.role("status", { name: "Visibility" })).toHaveText(
          "Anyone can read the post and replies. Anyone signed in can reply."
        )
    }))
})
