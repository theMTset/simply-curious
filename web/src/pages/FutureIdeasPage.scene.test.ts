import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { futureIdeas } from "#domain/futureIdeas"
import { FutureIdeasPage } from "./FutureIdeasPage.ts"

describe("FutureIdeasPage", () => {
  it.effect("lists every idea with Help make this real, naming the idea on the contribute page", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FutureIdeasPage, {})
      s.expect(HtmlLocator.role("heading", { name: "Future ideas", level: 1 })).toExist()
      assert.deepStrictEqual(
        futureIdeas.map((idea) => idea.title),
        ["Currency Bypass", "The Discovery Engine", "Muscle testing games", "A social feed ranked by calibration", "The frequency scale", "Human Design and accuracy"]
      )
      for (const idea of futureIdeas) {
        s.expect(HtmlLocator.role("heading", { name: idea.title, level: 2 })).toExist()
          .expect(Locator.text(idea.line)).toExist()
          .expect(HtmlLocator.role("link", { name: "Help make this real" }).pipe(Locator.and(Locator.attr("aria-describedby", `idea-${idea.slug}`))))
          .toHaveAttribute("href", `/contribute?idea=${idea.slug}`)
      }
      // Ideas with their own coming soon page link to it.
      assert.strictEqual(HtmlLocator.queryAllByRole(s.root, "link", { name: "Read more →" }).length, 3)
      s.expect(HtmlLocator.role("link", { name: "contribute@iamsimplycurious.com" })).toHaveAttribute("href", "mailto:contribute@iamsimplycurious.com")
        .expect(HtmlLocator.role("link", { name: "Learn to muscle test, step by step →" })).toHaveAttribute("href", "/practice/start")
    }))
})
