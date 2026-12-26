// The Opinion category in the whole app, over the Worker handlers in
// memory: browsing by subcategory, Matt's writings, writing and publishing
// an article, and proposing an edit of someone else's.
import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Router } from "effect/ui"
import { HtmlLocator, HtmlPlay, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { App } from "#App"
import { AppRoute } from "#routes"
import { serverHttpClient, signInAs } from "#testing/ServerHttpClient"
import { formatDay } from "./OpinionListPage.ts"

// A member's article, beside Matt's writings from their migration.
const seed = `INSERT INTO users (id, email, created_at) VALUES ('u-ada', 'ada@example.com', '2026-12-01T00:00:00Z');
INSERT INTO profiles (user_id, username, show_username, keep_navigation_runs, updated_at) VALUES ('u-ada', 'ada', 1, 1, '');
INSERT INTO opinion_articles (id, author_id, subcategory, title, body, status, calibrate, created_at, updated_at, published_at)
  VALUES ('ada1', 'u-ada', 'health-and-healing', 'Rest is a practice', 'Rest asks for **courage**.

## Why

Because stopping is hard.', 'published', 0, '2026-12-10T00:00:00Z', '2026-12-10T00:00:00Z', '2026-12-10T00:00:00Z');`

const start = (url: string) => {
  const history = Router.memoryHistory(url)
  const layer = Layer.mergeAll(Router.memory({ routes: AppRoute, history }), serverHttpClient(seed), TestMediaQueries.layer)
    .pipe(Layer.provideMerge(TestHost.layer()))
  return { history, layer }
}

const waitFor = (found: () => boolean) =>
  Effect.gen(function*() {
    for (let i = 0; i < 400 && !found(); i++) {
      yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 2)))
      yield* TestHost.settle
    }
  })

describe("Opinion in the app", () => {
  it.effect("lists the articles, and one subcategory's from its chip", () => {
    const { history, layer } = start("/archive/opinion")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(Locator.text("5 articles")))
      yield* play.expect(HtmlLocator.role("heading", { name: "Opinion", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Nothing really matters" }))
        .toHaveAttribute("href", "/archive/opinion/article/nothing-really-matters")
      yield* play.expect(HtmlLocator.role("link", { name: "Rest is a practice" })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Health and healing" }))
        .toHaveAttribute("href", "/archive/opinion/health-and-healing")
      // The browser Router follows a link's click; in memory the test follows it.
      yield* (yield* Router.Router).navigate("/archive/opinion/health-and-healing")
      yield* waitFor(has(Locator.text("1 article")))
      assert.strictEqual(history.entries().at(-1), "/archive/opinion/health-and-healing")
      yield* play.expect(HtmlLocator.role("heading", { name: "Health and healing", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Nothing really matters" })).toBeAbsent()
    }).pipe(Effect.provide(layer))
  })

  it.effect("shows Matt's article as written, with its headings and emphasis, and invites sign-in", () => {
    const { layer } = start("/archive/opinion/article/nothing-really-matters")
    return Effect.gen(function*() {
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("heading", { name: "Nothing really matters", level: 1 })))
      yield* play.expect(Locator.text("By Matt Titchenal · 18 December 2026")).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "The first time I heard it", level: 2 })).toExist()
      yield* play.expect(Locator.and(Locator.tag("em"), Locator.text("really matters"))).toExist()
      yield* play.expect(Locator.text("Being calibrated")).toExist()
      yield* waitFor(has(HtmlLocator.role("heading", { name: "Comments", level: 2 })))
      yield* play.expect(Locator.text("Sign in to comment, propose an edit or start a conversation about this article.")).toExist()
    }).pipe(Effect.provide(layer))
  })

  it.effect("sends a moved featured page's old address to its Opinion article", () => {
    const { history, layer } = start("/archive/featured/mapping-emotions")
    return Effect.gen(function*() {
      yield* HtmlPlay.make(App, Router.props(AppRoute))
      yield* waitFor(() => history.entries().at(-1) === "/archive/opinion/article/mapping-emotions")
      assert.strictEqual(history.entries().at(-1), "/archive/opinion/article/mapping-emotions")
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets a member write an article, see the problems first, then publish it", () => {
    const { history, layer } = start("/archive/opinion/write")
    return Effect.gen(function*() {
      yield* signInAs("grace@example.com")
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("textbox", { name: "Title" })))
      yield* play.click(HtmlLocator.role("button", { name: "Publish" }))
      yield* waitFor(has(HtmlLocator.role("heading", { name: "There's a problem with the article" })))
      yield* play.expect(HtmlLocator.role("button", { name: "Choose a subcategory." })).toExist()
      yield* play.type(HtmlLocator.role("textbox", { name: "Title" }), "Curiosity first")
      yield* play.change(HtmlLocator.role("combobox", { name: "Subcategory" }), "personal-growth")
      yield* play.type(HtmlLocator.role("textbox", { name: "Article" }), "Being *curious* comes before knowing.\n\n<b>No HTML</b> here.")
      yield* play.click(HtmlLocator.role("checkbox", { name: /Have this article calibrated/ }))
      yield* play.click(HtmlLocator.role("button", { name: "Publish" }))
      yield* waitFor(() => (history.entries().at(-1) ?? "").startsWith("/archive/opinion/article/"))
      yield* waitFor(has(HtmlLocator.role("heading", { name: "Curiosity first", level: 1 })))
      yield* play.expect(Locator.and(Locator.tag("em"), Locator.text("curious"))).toExist()
      yield* play.expect(Locator.text("<b>No HTML</b> here.")).toExist()
      yield* play.expect(Locator.tag("b")).toBeAbsent()
      yield* play.expect(Locator.text("Being calibrated")).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Edit this article" })).toExist()
    }).pipe(Effect.provide(layer))
  })

  it.effect("lets another member propose an edit, which only they see, decided by calibration", () => {
    const { history, layer } = start("/archive/opinion/article/ada1")
    return Effect.gen(function*() {
      yield* signInAs("grace@example.com")
      const play = yield* HtmlPlay.make(App, Router.props(AppRoute))
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* waitFor(has(HtmlLocator.role("link", { name: "Propose an edit" })))
      yield* play.expect(HtmlLocator.role("link", { name: "Edit this article" })).toBeAbsent()
      yield* play.expect(HtmlLocator.role("link", { name: "Start a conversation about it" }))
        .toHaveAttribute("href", "/threads?topic=consciousness&about=opinion%3Aada1")
      yield* play.expect(HtmlLocator.role("link", { name: "Propose an edit" })).toHaveAttribute("href", "/archive/opinion/article/ada1/edit")
      yield* (yield* Router.Router).navigate("/archive/opinion/article/ada1/edit")
      yield* waitFor(has(HtmlLocator.role("textbox", { name: "Article" })))
      yield* play.expect(HtmlLocator.role("combobox", { name: "Subcategory" })).toBeAbsent()
      yield* play.type(HtmlLocator.role("textbox", { name: "Article" }), "Rest asks for courage, and for trust.")
      yield* play.click(HtmlLocator.role("button", { name: "Propose this edit" }))
      yield* waitFor(() => history.entries().at(-1) === "/archive/opinion/article/ada1")
      yield* waitFor(has(HtmlLocator.role("heading", { name: "Your proposed edits", level: 3 })))
      const today = formatDay(new Date().toISOString())
      yield* play.expect(Locator.text(`“Rest is a practice”, ${today}: Being calibrated (0 of 5 readings). Withdraw it`)).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Withdraw it" })).toExist()
      yield* play.expect(Locator.text("1 proposed edit is being calibrated. Calibration decides each one.")).toExist()
    }).pipe(Effect.provide(layer))
  })
})
