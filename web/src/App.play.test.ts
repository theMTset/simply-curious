import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { TestClock } from "effect/testing"
import { Router } from "effect/ui"
import { HtmlLocator, HtmlPlay, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { App, NOTICE_DELAY_MS } from "./App.ts"
import { AppRoute } from "./routes.ts"
import taxonomy from "./server/catalog/seed/taxonomy.json" with { type: "json" }

// The whole app over the Worker handlers in memory, starting at `url`, with
// the history kept so the test can read the URL afterwards.
const start = (url: string) => {
  const history = Router.memoryHistory(url)
  const layer = Layer.mergeAll(Router.memory({ routes: AppRoute, history }), ServerHttpClient, TestMediaQueries.layer)
    .pipe(Layer.provideMerge(TestHost.layer()))
  return { history, layer }
}

const notice = HtmlLocator.role("button", { name: "Dismiss notice" })
const status = HtmlLocator.role("status").pipe(Locator.and(Locator.className("notice-slot")))

describe("App sign-in notice", () => {
  it.effect("says the link worked, then tidies the URL", () => {
    const { history, layer } = start("/?signed-in=1")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      // The live region mounts empty and fills a moment later, so screen
      // readers announce it.
      yield* play.expect(status).toHaveText("")
      yield* TestClock.adjust(NOTICE_DELAY_MS)
      yield* play.expect(status).toHaveText("You're signed in.Go to calibrationDismiss")
      yield* play.expect(Locator.text("You're signed in.")).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Go to calibration" })).toHaveAttribute("href", AppRoute.Sessions.href())
      assert.deepStrictEqual(history.entries(), ["/"])
      yield* play.click(notice)
      yield* play.expect(notice).toBeAbsent()
    }).pipe(Effect.provide(layer))
  })

  it.effect("explains an expired link, and keeps the notice until another page", () => {
    const { history, layer } = start("/?sign-in=expired")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(notice).toBeAbsent()
      yield* TestClock.adjust(NOTICE_DELAY_MS)
      yield* play.expect(notice).toExist()
      yield* play.expect(Locator.text("That sign-in link has expired or was already used. Choose Sign in to get a new one.")).toExist()
      assert.deepStrictEqual(history.entries(), ["/"])
      const router = yield* Router.Router
      yield* router.navigate(AppRoute.Archive.href())
      yield* play.expect(notice).toBeAbsent()
    }).pipe(Effect.provide(layer))
  })

  it.effect("shows nothing on a plain visit", () => {
    const { layer } = start("/")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(notice).toBeAbsent()
    }).pipe(Effect.provide(layer))
  })
})

describe("App archive", () => {
  it.effect("keeps the search in the URL and shows what it finds", () => {
    const { history, layer } = start("/archive/inner-world")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Inner World", level: 1 })).toExist()
      yield* play.type(HtmlLocator.role("searchbox", { name: "Find a topic in Inner World" }), "awe")
      yield* TestClock.adjust("300 millis")
      yield* play.expect(HtmlLocator.role("link", { name: "Awe" })).toHaveAttribute("href", "/archive/page/eb87fb92-b21c-46a8-910c-0171e7edd66a")
      assert.strictEqual(history.entries().at(-1), "/archive/inner-world?q=awe")
      assert.strictEqual(play.root.head().title, "“awe” in Inner World · Simply Curious")
    }).pipe(Effect.provide(layer))
  })
})

describe("App archive entry points", () => {
  // Matt (2026-12-18): tapping a category on Home has to take you there.
  it.effect("follows each of Home's category cards to its category page, then on to a subcategory", () => {
    const { history, layer } = start("/")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const panel = Locator.className("category-panel")
      const router = yield* Router.Router
      for (const category of taxonomy) {
        const href = `/archive/${category.slug}`
        yield* play.expect(HtmlLocator.role("link", { name: category.name }).pipe(Locator.inside(panel)))
          .toHaveAttribute("href", href)
      }
      for (const category of taxonomy) {
        const href = `/archive/${category.slug}`
        // The browser Router follows a link's click; in memory the test follows it.
        yield* router.navigate(href)
        yield* play.expect(HtmlLocator.role("heading", { name: category.name, level: 1 })).toExist()
        assert.strictEqual(history.entries().at(-1), href)
        const sub = category.subcategories[0]!
        yield* play.expect(
          HtmlLocator.role("link", { name: sub.label }).pipe(Locator.inside(HtmlLocator.role("navigation", { name: "Subcategories" })))
        ).toHaveAttribute("href", `${href}/${sub.slug}`)
      }
      const people = taxonomy.find((c) => c.slug === "people")!
      const first = people.subcategories[0]!
      yield* router.navigate(`/archive/people/${first.slug}`)
      yield* play.expect(HtmlLocator.role("heading", { name: first.label, level: 1 })).toExist()
    }).pipe(Effect.provide(layer))
  })

  it.effect("links every card on /archive to its category page", () => {
    const { layer } = start("/archive")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const grid = HtmlLocator.role("list", { name: "Categories" })
      for (const category of taxonomy) {
        yield* play.expect(HtmlLocator.role("link", { name: category.name }).pipe(Locator.inside(grid)))
          .toHaveAttribute("href", `/archive/${category.slug}`)
      }
    }).pipe(Effect.provide(layer))
  })
})

describe("App topic pages", () => {
  it.effect("opens a topic's article from its subcategory, from its own chunk", () => {
    const { history, layer } = start("/archive/inner-world/emotions")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Emotions", level: 1 })).toExist()
      // The browser Router follows a link's click; in memory the test follows it.
      const awe = "/archive/page/eb87fb92-b21c-46a8-910c-0171e7edd66a"
      yield* play.expect(HtmlLocator.role("link", { name: "Awe" })).toHaveAttribute("href", awe)
      yield* (yield* Router.Router).navigate(awe)
      yield* play.expect(HtmlLocator.role("heading", { name: "Awe", level: 1 })).toExist()
      assert.strictEqual(history.entries().at(-1), awe)
      assert.strictEqual(play.root.head().title, "Awe · Simply Curious")
      // The body comes from its static file, checked against the catalog's hash.
      yield* play.expect(HtmlLocator.role("heading", { name: "When the frame grows", level: 2 })).toExist()
      yield* play.expect(HtmlLocator.role("img", { name: /^An upper frame holds a cup alone/ })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Emotions" })).toHaveAttribute("href", "/archive/inner-world/emotions")
    }).pipe(Effect.provide(layer))
  })

  it.effect("finds a topic by its old slug", () => {
    const { layer } = start("/archive/page/awe")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Awe", level: 1 })).toExist()
    }).pipe(Effect.provide(layer))
  })
})

describe("App topic editor", () => {
  it.effect("opens a copy of a topic's article from the topic page", () => {
    const awe = "/archive/page/eb87fb92-b21c-46a8-910c-0171e7edd66a"
    const { history, layer } = start(awe)
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const edit = HtmlLocator.role("link", { name: "Suggest an edit" })
      yield* play.expect(edit).toHaveAttribute("href", "/editor/eb87fb92-b21c-46a8-910c-0171e7edd66a")
      yield* (yield* Router.Router).navigate("/editor/eb87fb92-b21c-46a8-910c-0171e7edd66a")
      yield* play.expect(HtmlLocator.role("heading", { name: "Editing Awe", level: 1 })).toExist()
      assert.strictEqual(history.entries().at(-1), "/editor/eb87fb92-b21c-46a8-910c-0171e7edd66a")
      assert.strictEqual(play.root.head().title, "Editing Awe · Simply Curious")
      yield* play.expect(HtmlLocator.role("textbox", { name: "Summary" })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Return to the article" })).toHaveAttribute("href", awe)
    }).pipe(Effect.provide(layer))
  })

  it.effect("explains an address that names no topic", () => {
    const { layer } = start("/editor/nope")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* play.expect(HtmlLocator.role("heading", { name: "Article not found", level: 1 })).toExist()
    }).pipe(Effect.provide(layer))
  })
})
