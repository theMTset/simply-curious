import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HttpClient, HttpClientRequest } from "effect/http"
import { Router } from "effect/ui"
import { HtmlLocator, HtmlPlay, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { App } from "#App"
import { AppRoute } from "#routes"
import { ServerHttpClient, signInAs } from "#testing/ServerHttpClient"

// The whole app over the Worker handlers in memory, starting at `url`.
const start = (url: string) => {
  const history = Router.memoryHistory(url)
  const layer = Layer.mergeAll(Router.memory({ routes: AppRoute, history }), ServerHttpClient, TestMediaQueries.layer)
    .pipe(Layer.provideMerge(TestHost.layer()))
  return { history, layer }
}

// The in-memory D1 answers each query a macrotask later, which outlasts a
// settle's grace: wait in real time until `found` holds.
const waitFor = (found: () => boolean) =>
  Effect.gen(function*() {
    for (let i = 0; i < 300 && !found(); i++) {
      yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 2)))
      yield* TestHost.settle
    }
  })

// Calls the API as whoever is signed in, for what other people do first.
const api = (method: "POST" | "PUT", path: string, body: unknown) =>
  Effect.gen(function*() {
    const client = yield* HttpClient.HttpClient
    const request = method === "POST" ? HttpClientRequest.post(path) : HttpClientRequest.put(path)
    const response = yield* client.execute(request.pipe(HttpClientRequest.bodyJsonUnsafe(body)))
    return (yield* response.json) as Record<string, unknown>
  }).pipe(Effect.orDie)
const signInWithName = (username: string) =>
  Effect.gen(function*() {
    yield* signInAs(`${username}@example.com`)
    yield* api("PUT", "/api/account/profile", { firstName: "", username, location: "", bio: "" })
  })
const newThread = (extra: Record<string, unknown> = {}) =>
  api("POST", "/api/threads", { title: "Morning practice", body: "What do you start the day with?", topic: "practice", about: null, ...extra })
    .pipe(Effect.map((r) => r["id"] as string))

describe("Threads in the app", () => {
  it.effect("starts a conversation, opens it, and takes a reply", () => {
    const { history, layer } = start("/threads")
    return Effect.gen(function*() {
      yield* signInAs("ada@example.com")
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(Locator.text("No conversations yet. Yours could be the first.")))
      yield* waitFor(has(HtmlLocator.role("button", { name: "Start a conversation" })))
      yield* play.click(HtmlLocator.role("button", { name: "Start a conversation" }))
      yield* play.expect(HtmlLocator.role("textbox", { name: "Title" })).toBeFocused()
      yield* play.click("Post")
      yield* play.expect(HtmlLocator.role("alert")).toHaveText("Give the conversation a title of at least 3 characters.")
      yield* play.type(HtmlLocator.role("textbox", { name: "Title" }), "What did you notice today?")
      yield* play.type(HtmlLocator.role("textbox", { name: "What's on your mind?" }), "The light on the wall.\n\nAnd a quiet bird.")
      yield* play.click("Post")
      const title = HtmlLocator.role("heading", { name: "What did you notice today?", level: 1 })
      yield* waitFor(has(title))
      yield* play.expect(title).toExist()
      assert.match(history.entries().at(-1)!, /^\/threads\/[0-9a-f]+$/)
      yield* play.expect(Locator.text("And a quiet bird.")).toExist()

      yield* play.type(HtmlLocator.role("textbox", { name: "Your reply" }), "I noticed it too.")
      yield* play.click("Post reply")
      yield* waitFor(has(Locator.text("I noticed it too.")))
      yield* play.expect(HtmlLocator.role("heading", { name: "1 reply" })).toExist()
      yield* play.expect(Locator.text("Your reply is posted.")).toExist()
      yield* play.expect(HtmlLocator.role("textbox", { name: "Your reply" })).toHaveValue("")
    }).pipe(Effect.provide(layer))
  })

  it.effect("links an author who shows their username to their public profile, with only the fields they show", () => {
    const { history, layer } = start("/threads")
    return Effect.gen(function*() {
      yield* signInAs("ana@example.com")
      yield* api("PUT", "/api/account/profile", { firstName: "Ana", username: "ana_a", location: "Porto", bio: "Walks by the river." })
      yield* api("PUT", "/api/account/profile-visibility", { firstName: false, username: true, location: true, bio: false })
      const id = yield* newThread()
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      const router = yield* Router.Router
      yield* router.navigate(`/threads/${id}`)
      const author = HtmlLocator.role("link", { name: "ana_a" })
      yield* waitFor(has(author))
      yield* play.expect(author).toHaveAttribute("href", "/profiles/ana_a")
      yield* router.navigate("/profiles/ana_a")
      const heading = HtmlLocator.role("heading", { name: "ana_a", level: 1 })
      yield* waitFor(has(heading))
      yield* play.expect(Locator.text("Porto")).toExist()
      assert.notInclude(play.root.text(), "Walks by the river.")
      assert.notInclude(play.root.text(), "Ana")
      assert.strictEqual(history.entries().at(-1), "/profiles/ana_a")
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets a signed-out visitor read, and invites them to sign in", () => {
    const { layer } = start("/threads/nope")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const missing = HtmlLocator.role("heading", { name: "Conversation not found" })
      yield* waitFor(() => play.root.query(missing) !== undefined)
      yield* play.expect(missing).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "All conversations" })).toHaveAttribute("href", "/threads")
      const router = yield* Router.Router
      yield* router.navigate("/threads")
      yield* waitFor(() => play.root.query(Locator.text("Sign in to start a conversation or reply. Reading is open to everyone.")) !== undefined)
      yield* play.expect(HtmlLocator.role("heading", { name: "Threads", level: 1 })).toExist()
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets a moderator welcome a request, add, change and remove members, and propose a statement", () => {
    const { layer } = start("/threads")
    return Effect.gen(function*() {
      yield* signInWithName("cyd_c")
      yield* signInWithName("bo_b")
      yield* signInWithName("ada_a")
      const id = yield* newThread({ access: "members" })
      yield* signInAs("bo_b@example.com")
      yield* api("POST", `/api/threads/${id}/join`, {})
      yield* signInAs("ada_a@example.com")
      const router = yield* Router.Router
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* router.navigate(`/threads/${id}`)
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Accept bo_b" })))
      yield* play.expect(Locator.text("You started this conversation and moderate it.")).toExist()
      yield* play.click(HtmlLocator.role("button", { name: "Accept bo_b" }))
      yield* waitFor(has(HtmlLocator.role("combobox", { name: "Role of bo_b" })))
      yield* play.expect(HtmlLocator.role("heading", { name: "Members (2)" })).toExist()

      // Add someone by username, as an admin.
      yield* play.type(HtmlLocator.role("textbox", { name: "Add someone by username" }), "cyd_c")
      yield* play.change(HtmlLocator.role("combobox", { name: "As" }), "admin")
      yield* play.click(HtmlLocator.role("button", { name: "Add" }))
      yield* waitFor(has(HtmlLocator.role("combobox", { name: "Role of cyd_c" })))
      yield* play.expect(HtmlLocator.role("combobox", { name: "Role of cyd_c" })).toHaveValue("admin")

      // Change a role, then remove someone, after confirming.
      // Picking a role changes nothing until it's confirmed.
      yield* play.change(HtmlLocator.role("combobox", { name: "Role of bo_b" }), "moderator")
      assert.strictEqual(play.root.query(Locator.text("Role changed to moderator.")), undefined)
      yield* play.click(HtmlLocator.role("button", { name: "Make bo_b moderator" }))
      yield* waitFor(has(Locator.text("Role changed to moderator.")))
      // Removing asks first, with focus on the question; keeping returns it.
      yield* play.click(HtmlLocator.role("button", { name: "Remove cyd_c" }))
      yield* play.expect(HtmlLocator.role("button", { name: "Yes, remove cyd_c" })).toBeFocused()
      yield* play.click(HtmlLocator.role("button", { name: "Keep cyd_c" }))
      yield* play.expect(HtmlLocator.role("button", { name: "Remove cyd_c" })).toBeFocused()
      yield* play.click(HtmlLocator.role("button", { name: "Remove cyd_c" }))
      yield* play.click(HtmlLocator.role("button", { name: "Yes, remove cyd_c" }))
      yield* waitFor(has(Locator.text("Removed from the conversation.")))
      yield* waitFor(() => play.root.query(HtmlLocator.role("combobox", { name: "Role of cyd_c" })) === undefined)
      yield* play.expect(HtmlLocator.role("heading", { name: "Members (2)" })).toExist()

      // Propose a statement: sealed, its words shown to its proposer.
      yield* play.click(HtmlLocator.role("button", { name: "Propose" }))
      yield* play.expect(HtmlLocator.role("alert")).toHaveText("Write a statement of at least 3 characters.")
      yield* play.type(HtmlLocator.role("textbox", { name: "Statement" }), "A slow breakfast settles the mind.")
      yield* play.type(HtmlLocator.role("spinbutton", { name: "Open it after this many readings by other members" }), "2")
      yield* play.click(HtmlLocator.role("button", { name: "Propose" }))
      yield* waitFor(has(Locator.text("“A slow breakfast settles the mind.”")))
      yield* play.expect(Locator.text("Your proposal is sealed and waiting for readings.")).toExist()
      yield* play.expect(Locator.text("Sealed: 0 of 2 readings so far")).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Calibrate this conversation's proposals" }))
        .toHaveAttribute("href", `/sessions?thread=${id}`)
    }).pipe(Effect.provide(layer))
  })

  it.effect("shows a member a proposal sealed, its words kept from them", () => {
    const { layer } = start("/threads")
    return Effect.gen(function*() {
      yield* signInWithName("bo_b")
      yield* signInWithName("ada_a")
      const id = yield* newThread()
      yield* api("POST", `/api/threads/${id}/members`, { username: "bo_b", role: "member" })
      yield* api("POST", `/api/threads/${id}/proposals`, { statement: "Cold water wakes the mind.", threshold: 3 })
      yield* signInAs("bo_b@example.com")
      const router = yield* Router.Router
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* router.navigate(`/threads/${id}`)
      yield* waitFor(() => play.root.query(Locator.text("A sealed proposal")) !== undefined)
      yield* play.expect(Locator.text("You're a member of this conversation.")).toExist()
      yield* play.expect(Locator.text("Sealed: 0 of 3 readings so far")).toExist()
      assert.isUndefined(play.root.query(Locator.text("Cold water")))
      yield* play.expect(HtmlLocator.role("link", { name: "Calibrate this conversation's proposals" }))
        .toHaveAttribute("href", `/sessions?thread=${id}`)
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets someone outside a members-only conversation ask to join, or start a similar one", () => {
    const { history, layer } = start("/threads")
    return Effect.gen(function*() {
      yield* signInWithName("ada_a")
      const id = yield* newThread({ access: "members", title: "Members circle", body: "Our private notes." })
      yield* signInWithName("bo_b")
      const router = yield* Router.Router
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* router.navigate(`/threads/${id}`)
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Ask to join" })))
      assert.isUndefined(play.root.query(Locator.text("Our private notes.")))
      yield* play.expect(Locator.text("This conversation is shared among its members.", {})).toExist()
      yield* play.click(HtmlLocator.role("button", { name: "Ask to join" }))
      yield* waitFor(has(Locator.text("Your request to join is with the conversation's moderators.")))

      const similar = HtmlLocator.role("link", { name: "Start a similar thread" })
      yield* play.expect(similar).toHaveAttribute("href", `/threads?topic=practice&similar=${id}`)
      yield* router.navigate(`/threads?topic=practice&similar=${id}`)
      const composer = HtmlLocator.role("heading", { name: "Start a similar conversation" })
      yield* waitFor(has(composer))
      assert.match(history.entries().at(-1)!, new RegExp(`similar=${id}`))
      yield* play.expect(HtmlLocator.role("combobox", { name: "Topic" })).toHaveValue("practice")
      yield* play.type(HtmlLocator.role("textbox", { name: "Title" }), "An open circle")
      yield* play.type(HtmlLocator.role("textbox", { name: "What's on your mind?" }), "Anyone is welcome.")
      yield* play.click("Post")
      yield* waitFor(has(HtmlLocator.role("heading", { name: "An open circle", level: 1 })))
      yield* play.expect(HtmlLocator.role("link", { name: "Members circle" })).toHaveAttribute("href", `/threads/${id}`)
      yield* play.expect(Locator.text("You started this conversation and moderate it.")).toExist()
    }).pipe(Effect.provide(layer))
  })
})
