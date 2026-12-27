import { assert, layer } from "@effect/vitest"
import { vi } from "vitest"
import { Effect, Layer } from "effect"
import { Component, Router } from "effect/ui"
import { HtmlLocator, HtmlPlay, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { AppRoute } from "#routes"
import { Session, SessionLayer } from "#session/components/Session"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { Contributions, HD_EXPERIMENTS, HD_INTRO } from "./Contributions.ts"

// The page reads the origin for its prompts (Prepare).
vi.stubGlobal("location", { origin: "http://localhost" })

const Board = Contributions.pipe(Component.provide([Session, SessionLayer]))

// The board over the real Worker handlers in memory.
const BoardTest = Layer.mergeAll(ServerHttpClient, TestMediaQueries.layer, Router.memory({ routes: AppRoute, url: "/contribute" }))
  .pipe(Layer.provideMerge(TestHost.layer()))

const h2Names = (container: Parameters<typeof HtmlLocator.queryAllByRole>[0]) =>
  HtmlLocator.queryAllByRole(container, "heading").filter((n) => n.tag === "h2").map((n) => HtmlLocator.nameOf(container, n))

layer(BoardTest, { buildPerTest: true })("the contribute board", (it) => {
  it.effect("lists the ways to test Human Design between Build something and Imagine something, each with a prompt", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Board, { id: null, idea: null })
      yield* play.expect(HtmlLocator.role("heading", { name: "Ways to test Human Design", level: 2 })).toExist()
      assert.deepStrictEqual(h2Names(play.root.container), ["Fix something", "Build something", "Ways to test Human Design", "Imagine something"])
      yield* play.expect(Locator.text(HD_INTRO)).toExist()
      for (const e of HD_EXPERIMENTS) {
        yield* play.expect(HtmlLocator.role("heading", { name: e.title, level: 3 })).toExist()
        yield* play.expect(Locator.text(e.text)).toExist()
      }
      yield* play.expect(Locator.text("03  /  Human Design")).toExist()
      yield* play.expect(Locator.text("04  /  A new direction")).toExist()
      assert.strictEqual(HtmlLocator.queryAllByRole(play.root.container, "button", { name: "Copy prompt for my AI" }).length, 4)
    }))

  it.effect("names each experiment's prompt button after it, and shows the copied prompt under that one", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Board, { id: null, idea: null })
      for (const [i, e] of HD_EXPERIMENTS.entries()) {
        yield* play.expect(HtmlLocator.role("heading", { name: e.title, level: 3 }).pipe(Locator.and(Locator.attr("id", "hd-" + i + "-title")))).toExist()
        yield* play.expect(HtmlLocator.role("button", { name: "Copy prompt for my AI" }).pipe(Locator.and(Locator.attr("aria-describedby", "hd-" + i + "-title")))).toExist()
      }
      yield* play.click(Locator.attr("aria-describedby", "hd-1-title"))
      const prompts = Locator.all(play.root.container, HtmlLocator.label("Prompt for my AI"))
      assert.strictEqual(prompts.length, 1)
      const second = Locator.all(play.root.container, Locator.inside(Locator.className("build-experiments"), Locator.tag("li")))[1]!
      assert.strictEqual(Locator.all(second, HtmlLocator.label("Prompt for my AI")).length, 1)
      const text = HtmlLocator.value(prompts[0]) ?? ""
      assert.include(text, HD_EXPERIMENTS[1]!.title)
      assert.notInclude(text, HD_EXPERIMENTS[0]!.title)
    }))

  it.effect("names the future idea someone came to help with, and points on to the future ideas", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Board, { id: null, idea: "currency-bypass" })
      yield* play.expect(HtmlLocator.role("heading", { name: "Help make Currency Bypass real", level: 2 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "See the future ideas →" })).toHaveAttribute("href", "/future-ideas")
      yield* play.expect(HtmlLocator.role("link", { name: "donate to support the site →" })).toHaveAttribute("href", "/donate")
    }))

  it.effect("shows no idea for an unknown one", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(Board, { id: null, idea: "nonsense" })
      yield* play.expect(HtmlLocator.role("heading", { name: "Ways to test Human Design", level: 2 })).toExist()
      yield* play.expect(HtmlLocator.role("region", { name: "The idea you chose" })).toBeAbsent()
    }))
})
