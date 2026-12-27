import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HtmlLocator, HtmlPlay, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { homeSections, mobiusManySidesText, mobiusText } from "#domain/home"
import { Home } from "./Home.ts"

// Home over the real Worker handlers in memory, as the browser would see it.
const HomeTest = Layer.mergeAll(ServerHttpClient, TestMediaQueries.layer).pipe(Layer.provideMerge(TestHost.layer()))

const regionNames = (container: Parameters<typeof HtmlLocator.queryAllByRole>[0]) =>
  HtmlLocator.queryAllByRole(container, "region").map((n) => HtmlLocator.nameOf(container, n))

layer(HomeTest, { buildPerTest: true })("Home", (it) => {
  it.effect("has one h1 and never skips a heading level", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      yield* play.expect(HtmlLocator.role("heading", { name: "Explore by category" })).toExist()
      const levels = HtmlLocator.queryAllByRole(play.root.container, "heading").map((n) => Number(n.tag?.slice(1)))
      assert.strictEqual(levels[0], 1)
      assert.strictEqual(levels.filter((l) => l === 1).length, 1)
      levels.forEach((level, i) => {
        if (i > 0) assert.isAtMost(level - levels[i - 1]!, 1, `heading ${i} jumps from h${levels[i - 1]} to h${level}`)
      })
      assert.isAtLeast(levels.filter((l) => l === 2).length, 9)
    }))

  it.effect("gets to the point in order: the message, where it's at, how it works, deciding, a featured page, the Map, the archive, the rings, Jump Start Your Life, how to help", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      yield* play.expect(HtmlLocator.role("heading", { name: "Explore by category" })).toExist()
      assert.deepStrictEqual(regionNames(play.root.container), [
        "Simply Curious",
        "Don't believe. Don't dismiss. Be Simply Curious.",
        "Early, open, and being built together",
        "How blind testing works",
        "What the community decides",
        "A page to explore",
        "One scale, from force to power",
        "A searchable archive, built together",
        "One side, one whole",
        "Jump Start Your Life",
        "How you can help"
      ])
      // The old sections that repeated the rest are gone.
      for (const name of ["Read Power vs. Force", "Testing blind", "Let the practice build the site", "Explore what's here", "Who can contribute"]) {
        yield* play.expect(HtmlLocator.role("region", { name })).toBeAbsent()
      }
    }))

  it.effect("shows the demo in its section, the Map, the categories and the rings", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      const demo = HtmlLocator.role("region", { name: "How blind testing works" })
      yield* play.expect(Locator.attr("id", "demo")).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Sealed", level: 3 }).pipe(Locator.inside(demo))).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Begin a blind reading" }).pipe(Locator.inside(demo))).toExist()
      yield* play.expect(HtmlLocator.role("img", { name: /^A ring with a 4-sided cross-section/ })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Read more about Möbius strips on their featured page" })).toHaveAttribute("href", "/archive/featured/mobius")
      yield* play.expect(Locator.text(mobiusText)).toExist()
      yield* play.expect(Locator.text(mobiusManySidesText)).toExist()
      yield* play.expect(Locator.text("Whole first, then one")).toBeAbsent()
      yield* play.expect(Locator.text("a page of their own")).toBeAbsent()
      yield* play.expect(Locator.attr("href", "/archive/people")).toHaveText("People")
      yield* play.expect(HtmlLocator.role("list", { name: "The Map of Consciousness, by calibration" })).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: /^Courage/ })).toExist()
    }))

  it.effect("says what the community decides and how to help, with links to what exists", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      const decide = HtmlLocator.role("region", { name: "What the community decides" })
      yield* play.expect(HtmlLocator.role("link", { name: "How edits work →" }).pipe(Locator.inside(decide))).toHaveAttribute("href", "/editor")
      yield* play.expect(HtmlLocator.role("link", { name: "See the threads →" }).pipe(Locator.inside(decide))).toHaveAttribute("href", "/threads")
      yield* play.expect(HtmlLocator.role("link", { name: "Where it's at →" }).pipe(Locator.inside(decide))).toHaveAttribute("href", "/about")
      const help = HtmlLocator.role("region", { name: "How you can help" })
      yield* play.expect(HtmlLocator.role("link", { name: "Start practicing →" }).pipe(Locator.inside(help))).toHaveAttribute("href", "/practice")
      yield* play.expect(HtmlLocator.role("link", { name: "Calibrate →" }).pipe(Locator.inside(help))).toHaveAttribute("href", "/sessions")
      yield* play.expect(HtmlLocator.role("link", { name: "Threads →" }).pipe(Locator.inside(help))).toHaveAttribute("href", "/threads")
      // The build card stands where "Builders and curators are welcome too" was.
      yield* play.expect(HtmlLocator.role("link", { name: /^Builders and curators are welcome too/ })).toBeAbsent()
      // No Discord link while DISCORD_INVITE_URL is empty.
      yield* play.expect(HtmlLocator.role("link", { name: /Discord/ })).toBeAbsent()
    }))

  it.effect("picks a featured page in the browser and links to it and to all of them", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      const featured = HtmlLocator.role("region", { name: "A page to explore" })
      yield* play.expect(HtmlLocator.role("article").pipe(Locator.inside(featured))).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "See all featured pages →" }).pipe(Locator.inside(featured))).toHaveAttribute("href", "/archive/featured")
      const links = HtmlLocator.queryAllByRole(play.root.container, "link")
        .map((n) => n.attrs?.["href"])
        .filter((href): href is string => typeof href === "string" && href.startsWith("/archive/featured/"))
      assert.isAtLeast(links.length, 2)
    }))

  it.effect("opens on the opening screen, then the message, then where Simply Curious is", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      const opening = HtmlLocator.role("region", { name: "Simply Curious" })
      yield* play.expect(HtmlLocator.role("heading", { name: "Simply Curious", level: 1 }).pipe(Locator.inside(opening))).toExist()
      yield* play.expect(HtmlLocator.role("button", { name: "Enter the animation" }).pipe(Locator.inside(opening))).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Scroll" })).toHaveAttribute("href", "#message")
      yield* play.expect(Locator.text("Life is an Experiment. Let's test it.")).toExist()
      const sections = regionNames(play.root.container)
      assert.deepStrictEqual(sections.slice(0, 3), [
        "Simply Curious",
        "Don't believe. Don't dismiss. Be Simply Curious.",
        "Early, open, and being built together"
      ])
      assert.notInclude(sections, "At a glance")
      const where = HtmlLocator.role("region", { name: "Early, open, and being built together" })
      for (const name of ["What it is", "Where it's at", "How you can help", "The vision"]) {
        yield* play.expect(HtmlLocator.role("heading", { name, level: 3 }).pipe(Locator.inside(where))).toExist()
      }
      yield* play.expect(HtmlLocator.role("link", { name: "Read the whole story →" })).toHaveAttribute("href", "/about")
      // Under "How you can help" (Matt, 2026-12-24).
      yield* play.expect(HtmlLocator.role("link", { name: "See bugs and features to build →" }).pipe(Locator.inside(where))).toHaveAttribute("href", "/contribute")
    }))

  it.effect("offers Jump Start Your Life in Matt's words, with a button to his page", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      const section = HtmlLocator.role("region", { name: "Jump Start Your Life" })
      yield* play.expect(HtmlLocator.role("heading", { name: "Jump Start Your Life", level: 2 }).pipe(Locator.inside(section))).toExist()
      yield* play.expect(Locator.text(homeSections.jumpStart.lede).pipe(Locator.inside(section))).toExist()
      yield* play.expect(Locator.text(homeSections.jumpStart.text).pipe(Locator.inside(section))).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "Talk with Matt" }).pipe(Locator.inside(section))).toHaveAttribute("href", "/talk-with-matt")
    }))

  it.effect("invites people to build the site with their own AI, linking to the board", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      const help = HtmlLocator.role("region", { name: "How you can help" })
      yield* play.expect(Locator.text("You can build parts of this site with your own AI assistant. Pick something that needs fixing or building, copy the prompt into your AI, and send in what you make for review. Not building? Report a bug or suggest an idea.").pipe(Locator.inside(help))).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "See bugs and features to build →" }).pipe(Locator.inside(help))).toHaveAttribute("href", "/contribute")
    }))

  it.effect("asks what excites you most, with practice in the demo first, sign-in on or not", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Home, {})
      const message = HtmlLocator.role("region", { name: "Don't believe. Don't dismiss. Be Simply Curious." })
      yield* play.expect(HtmlLocator.role("link", { name: "Practice muscle testing" }).pipe(Locator.inside(message))).toHaveAttribute("href", "/practice/start")
      yield* play.expect(HtmlLocator.role("link", { name: "Explore the archive" }).pipe(Locator.inside(message))).toHaveAttribute("href", "/archive")
      yield* play.expect(HtmlLocator.role("link", { name: "Future ideas" }).pipe(Locator.inside(message))).toHaveAttribute("href", "/future-ideas")
    }))
})
