import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Router } from "effect/ui"
import { HtmlLocator, HtmlPlay, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { App } from "#App"
import { AppRoute } from "#routes"
import { serverHttpClient, signInAs } from "#testing/ServerHttpClient"

const now = Math.floor(Date.now() / 1000)
const seed = `INSERT INTO events (id, title, description, type, is_virtual, starts_at, ends_at, status) VALUES
  ('walk', 'A curious walk', 'Notice what you notice, together.', 'Meetup', 0, ${now + 86400}, NULL, 'active'),
  ('circle', 'Study circle', 'Reading the archive aloud.', 'study_group', 1, ${now + 172800}, ${now + 176400}, 'active'),
  ('gone', 'Last week', '', 'Workshop', 1, ${now - 86400}, NULL, 'active');`

// The whole app over the Worker handlers in memory, starting at `url`.
const start = (url: string, admins: ReadonlyArray<string> = []) => {
  const history = Router.memoryHistory(url)
  const layer = Layer.mergeAll(Router.memory({ routes: AppRoute, history }), serverHttpClient(seed, admins), TestMediaQueries.layer)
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

describe("Events in the app", () => {
  it.effect("lists upcoming events and filters them in the URL", () => {
    const { history, layer } = start("/events")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(Locator.text("2 events")))
      yield* play.expect(HtmlLocator.role("heading", { name: "Upcoming events", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "A curious walk" })).toHaveAttribute("href", "/events/walk")
      yield* play.expect(Locator.text("Last week")).toBeAbsent()
      // An older type label is offered as it is.
      yield* play.expect(HtmlLocator.role("option", { name: "study_group" })).toExist()

      yield* play.change(HtmlLocator.role("checkbox", { name: "Virtual only" }), { checked: true })
      yield* waitFor(has(Locator.text("1 event")))
      assert.strictEqual(history.entries().at(-1), "/events?virtual=1")
      yield* play.expect(HtmlLocator.role("link", { name: "A curious walk" })).toBeAbsent()

      yield* play.change(HtmlLocator.role("combobox", { name: "Event type" }), "Meetup")
      yield* waitFor(has(Locator.text("No events match. Try another type, or include in-person events.")))
      assert.strictEqual(history.entries().at(-1), "/events?type=Meetup&virtual=1")
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets a signed-in member say they're going, and change their mind", () => {
    const { layer } = start("/events/walk")
    return Effect.gen(function*() {
      yield* signInAs("ada@example.com")
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(Locator.text("Be the first to say you're going.")))
      yield* play.expect(HtmlLocator.role("heading", { name: "A curious walk", level: 1 })).toExist()
      yield* waitFor(has(HtmlLocator.role("button", { name: "I'll be there" })))
      yield* play.click(HtmlLocator.role("button", { name: "I'll be there" }))
      yield* waitFor(has(Locator.text("You're going.")))
      yield* play.expect(HtmlLocator.role("button", { name: "I'm going" })).toHaveAttribute("aria-pressed", "true")
      yield* play.click(HtmlLocator.role("button", { name: "I'm going" }))
      yield* waitFor(has(Locator.text("Be the first to say you're going.")))
      yield* play.expect(HtmlLocator.role("button", { name: "I'll be there" })).toHaveAttribute("aria-pressed", "false")
    }).pipe(Effect.provide(layer))
  })

  it.effect("invites a signed-out visitor to sign in, and explains past and missing events", () => {
    const { layer } = start("/events/circle")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(Locator.text("Sign in to say you're going.")))
      yield* play.expect(HtmlLocator.role("button", { name: "I'll be there" })).toBeAbsent()
      const router = yield* Router.Router
      yield* router.navigate("/events/gone")
      yield* waitFor(has(Locator.text("This event has begun, so the guest list is settled. The events page has what's next.")))
      yield* play.expect(HtmlLocator.role("heading", { name: "Last week", level: 1 })).toExist()
      yield* router.navigate("/events/nope")
      const missing = HtmlLocator.role("heading", { name: "Event not found" })
      yield* waitFor(has(missing))
      yield* play.expect(missing).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "All events" })).toHaveAttribute("href", "/events")
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets a signed-in member add an event, see it, and remove it", () => {
    const { history, layer } = start("/events")
    return Effect.gen(function*() {
      yield* signInAs("ada@example.com")
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(Locator.text("2 events")))
      yield* play.expect(HtmlLocator.role("link", { name: "Add an event" })).toHaveAttribute("href", "/events/new")
      const router = yield* Router.Router
      yield* router.navigate("/events/new")
      const heading = HtmlLocator.role("heading", { name: "Add an event", level: 1 })
      yield* waitFor(has(HtmlLocator.role("button", { name: "Add event" })))
      yield* play.expect(heading).toExist()

      // An empty submit lists the problems and focuses the summary.
      yield* play.click(HtmlLocator.role("button", { name: "Add event" }))
      const summary = HtmlLocator.role("heading", { name: "There's a problem with the event" })
      yield* play.expect(summary).toBeFocused()
      yield* play.expect(HtmlLocator.role("textbox", { name: "Title" })).toHaveAttribute("aria-invalid", "true")
      yield* play.click(HtmlLocator.role("button", { name: "Choose the date and time it starts." }))
      yield* play.expect(HtmlLocator.label("Starts")).toBeFocused()

      const d = new Date(Date.now() + 3 * 86400_000)
      const pad = (n: number) => String(n).padStart(2, "0")
      const starts = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T18:30`
      yield* play.type(HtmlLocator.role("textbox", { name: "Title" }), "<b>Tea</b> and questions")
      yield* play.click(HtmlLocator.role("radio", { name: "Workshop" }))
      yield* play.type(HtmlLocator.label("Starts"), starts)
      yield* play.type(HtmlLocator.role("textbox", { name: "Link (optional)" }), "javascript:alert(1)")
      yield* play.type(HtmlLocator.role("textbox", { name: "Description (optional)" }), "Bring a cup.\nAnd a question.")
      yield* play.click(HtmlLocator.role("button", { name: "Add event" }))
      yield* play.expect(summary).toBeFocused()
      yield* play.expect(HtmlLocator.role("button", { name: "Give a full web address starting with https:// or http://, or leave it empty." })).toExist()
      yield* play.type(HtmlLocator.role("textbox", { name: "Link (optional)" }), "https://example.org/tea")
      yield* play.click(HtmlLocator.role("button", { name: "Add event" }))

      // The new event opens, its markup shown as text.
      const title = HtmlLocator.role("heading", { name: "<b>Tea</b> and questions", level: 1 })
      yield* waitFor(has(title))
      assert.match(history.entries().at(-1)!, /^\/events\/[0-9a-f]{24}$/)
      yield* play.expect(Locator.text("You added this event.")).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Join or read more on example.org" })).toHaveAttribute("href", "https://example.org/tea")
      yield* play.expect(Locator.text("Workshop")).toExist()

      // Removing asks first.
      yield* play.click(HtmlLocator.role("button", { name: "Remove this event" }))
      yield* play.expect(HtmlLocator.role("button", { name: "Yes, remove it" })).toBeFocused()
      yield* play.click(HtmlLocator.role("button", { name: "Keep it" }))
      yield* play.expect(HtmlLocator.role("button", { name: "Remove this event" })).toBeFocused()
      yield* play.click(HtmlLocator.role("button", { name: "Remove this event" }))
      yield* play.click(HtmlLocator.role("button", { name: "Yes, remove it" }))
      yield* waitFor(() => history.entries().at(-1) === "/events")
      yield* waitFor(has(Locator.text("2 events")))
      yield* play.expect(HtmlLocator.role("link", { name: "<b>Tea</b> and questions" })).toBeAbsent()
    }).pipe(Effect.provide(layer))
  })

  it.effect("asks a signed-out visitor to sign in before adding an event", () => {
    const { layer } = start("/events/new")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(Locator.text("Sign in to add an event. Choose Sign in at the top of the page and we'll email you a link. No password needed.")))
      yield* play.expect(HtmlLocator.role("button", { name: "Add event" })).toBeAbsent()
      const router = yield* Router.Router
      yield* router.navigate("/events/walk")
      yield* waitFor(has(Locator.text("Sign in to say you're going.")))
      yield* play.expect(HtmlLocator.role("button", { name: "Remove this event" })).toBeAbsent()
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets the creator change their event: the form opens filled in, checks it, and saves", () => {
    const { history, layer } = start("/events/new")
    return Effect.gen(function*() {
      yield* signInAs("ada@example.com")
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Add event" })))
      const d = new Date(Date.now() + 3 * 86400_000)
      const pad = (n: number) => String(n).padStart(2, "0")
      const starts = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T18:30`
      yield* play.type(HtmlLocator.role("textbox", { name: "Title" }), "Tea and questions")
      yield* play.type(HtmlLocator.label("Starts"), starts)
      yield* play.click(HtmlLocator.role("button", { name: "Add event" }))
      yield* waitFor(has(HtmlLocator.role("link", { name: "Change this event" })))
      const id = history.entries().at(-1)!.split("/").at(-1)!
      yield* play.expect(HtmlLocator.role("link", { name: "Change this event" })).toHaveAttribute("href", `/events/${id}/edit`)

      const router = yield* Router.Router
      yield* router.navigate(`/events/${id}/edit`)
      yield* waitFor(has(HtmlLocator.role("button", { name: "Save changes" })))
      yield* play.expect(HtmlLocator.role("heading", { name: "Change this event", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("textbox", { name: "Title" })).toHaveValue("Tea and questions")
      yield* play.expect(HtmlLocator.label("Starts")).toHaveValue(starts)
      yield* play.expect(HtmlLocator.role("radio", { name: "Meetup" })).toBeChecked()

      // A problem shows in the summary, which takes focus.
      yield* play.type(HtmlLocator.role("textbox", { name: "Title" }), "x")
      yield* play.click(HtmlLocator.role("button", { name: "Save changes" }))
      const summary = HtmlLocator.role("heading", { name: "There's a problem with the event" })
      yield* play.expect(summary).toBeFocused()
      yield* play.click(HtmlLocator.role("button", { name: "Give the event a title of at least 3 characters." }))
      yield* play.expect(HtmlLocator.role("textbox", { name: "Title" })).toBeFocused()

      yield* play.type(HtmlLocator.role("textbox", { name: "Title" }), "Tea, questions and cake")
      yield* play.click(HtmlLocator.role("radio", { name: "Workshop" }))
      yield* play.click(HtmlLocator.role("button", { name: "Save changes" }))
      const title = HtmlLocator.role("heading", { name: "Tea, questions and cake", level: 1 })
      yield* waitFor(has(title))
      assert.strictEqual(history.entries().at(-1), `/events/${id}`)
      yield* play.expect(Locator.text("Workshop")).toExist()
    }).pipe(Effect.provide(layer))
  })

  it.effect("tells a member who didn't add an event that they can't change it", () => {
    const { layer } = start("/events/walk/edit")
    return Effect.gen(function*() {
      yield* signInAs("bo@example.com")
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(Locator.text("Only the member who added this event can change it.")))
      yield* play.expect(HtmlLocator.role("button", { name: "Save changes" })).toBeAbsent()
      const router = yield* Router.Router
      yield* router.navigate("/events/walk")
      yield* waitFor(has(HtmlLocator.role("button", { name: "I'll be there" })))
      yield* play.expect(HtmlLocator.role("link", { name: "Change this event" })).toBeAbsent()
      yield* play.expect(HtmlLocator.role("button", { name: "Remove this event" })).toBeAbsent()
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets a site admin remove any event, after confirming", () => {
    const { history, layer } = start("/events/walk", ["admin@example.com"])
    return Effect.gen(function*() {
      yield* signInAs("admin@example.com")
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("button", { name: "Remove this event" })))
      yield* play.expect(HtmlLocator.role("heading", { name: "Manage this event" })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Change this event" })).toBeAbsent()
      yield* play.click(HtmlLocator.role("button", { name: "Remove this event" }))
      yield* play.click(HtmlLocator.role("button", { name: "Yes, remove it" }))
      yield* waitFor(() => history.entries().at(-1) === "/events")
      yield* waitFor(has(Locator.text("1 event")))
      yield* play.expect(HtmlLocator.role("link", { name: "A curious walk" })).toBeAbsent()
    }).pipe(Effect.provide(layer))
  })
})
