import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { NAVIGATION_STATEMENT } from "#domain/Navigation"
import { categories, topics } from "#server/catalog/catalog"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { columnAlt, NavigatePage } from "./NavigatePage.ts"

// The in-memory D1 answers each query a macrotask later, as D1 would, which
// outlasts a settle's grace: wait in real time until `found` holds.
const waitFor = (found: () => boolean) =>
  Effect.gen(function*() {
    for (let i = 0; i < 200 && !found(); i++) {
      yield* Effect.promise(() => new Promise((resolve) => setTimeout(resolve, 2)))
      yield* TestHost.settle
    }
  })

const PageTest = ServerHttpClient.pipe(Layer.provideMerge(TestHost.layer()))

layer(PageTest, { buildPerTest: true })("NavigatePage over the Worker", (it) => {
  it.effect("navigates to one article, with both columns sealed until it's found", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(NavigatePage, {})
      const has = (locator: Locator.Locator) => () => play.root.query(locator) !== undefined
      yield* play.type(HtmlLocator.role("textbox", { name: "What would you like help with?" }), "Finding patience at work")
      // The page's own copy, to tell a title that is also an ordinary word apart.
      const copy = `${play.root.text()} ${NAVIGATION_STATEMENT} Finding patience at work`
      yield* play.click("Begin navigating")

      const ready = HtmlLocator.role("button", { name: "Strong" }).pipe(Locator.and(Locator.attr("aria-disabled", "false")))
      const done = has(HtmlLocator.role("heading", { name: "Your article" }))
      const pages: Array<string> = []
      for (let step = 0; ; step++) {
        assert.isBelow(step, 30, "a run takes a few steps per stage")
        yield* waitFor(() => has(ready)() || done())
        if (done()) break
        yield* play.expect(HtmlLocator.role("heading", { name: `Step ${step + 1}` })).toExist()
        yield* play.expect(HtmlLocator.role("img", { name: columnAlt("A") })).toExist()
        yield* play.expect(HtmlLocator.role("img", { name: columnAlt("B") })).toExist()
        pages.push(play.root.text())
        // Strong and Weak by turns.
        yield* play.click(step % 2 === 0 ? ready : HtmlLocator.role("button", { name: "Weak" }))
      }
      assert.isAbove(pages.length, 2)
      yield* play.expect(HtmlLocator.role("heading", { name: "Your article" })).toBeFocused()
      const link = play.root.get(HtmlLocator.role("link", { name: /./ }).pipe(Locator.inside(Locator.className("reveal-thing"))))
      const title = Locator.textOf(link)
      const topic = topics.find((t) => t.title === title)
      assert.isDefined(topic)
      yield* play.expect(HtmlLocator.role("link", { name: title })).toHaveAttribute("href", `/archive/page/${topic!.id}`)
      // Nothing named the article or a category while the columns were sealed.
      for (const text of pages) {
        if (!copy.includes(title)) assert.notInclude(text, title)
        for (const c of categories) assert.notMatch(text, new RegExp(`\\b${c.name}\\b`))
      }
    }))
})
