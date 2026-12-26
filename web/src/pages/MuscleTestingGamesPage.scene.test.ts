import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { MuscleTestingGamesPage } from "./MuscleTestingGamesPage.ts"

describe("MuscleTestingGamesPage", () => {
  it.effect("shows Matt's coming soon text, its sections, lists and the email link", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(MuscleTestingGamesPage, {})
      s.expect(HtmlLocator.role("heading", { name: "Muscle Testing Games", level: 1 })).toExist()
        .expect(Locator.className("lede")).toHaveText("An idea in the works")
      for (const name of ["The idea", "How a game works", "Play with other people", "Games it could be", "Make your own", "Where it's at", "Want to help?"]) {
        s.expect(HtmlLocator.role("heading", { name, level: 2 })).toExist()
      }
      s.expect(Locator.tag("li").pipe(Locator.inside(HtmlLocator.role("list", { name: "How a game works" })))).toHaveCount(5)
        .expect(Locator.tag("li").pipe(Locator.inside(HtmlLocator.role("list", { name: "Games it could be" })))).toHaveCount(4)
        .expect(Locator.tag("li").pipe(Locator.inside(HtmlLocator.role("list", { name: "Two ways to make one" })))).toHaveCount(2)
        .expect(Locator.className("discovery-help")).toHaveText(
          "If you want to help build it, test it, add it to a game you've made or dream up a new one, email contribute@iamsimplycurious.com and say you'd like to help with the muscle testing games."
        )
        .expect(HtmlLocator.role("link", { name: "contribute@iamsimplycurious.com" }))
        .toHaveAttribute("href", "mailto:contribute@iamsimplycurious.com")
    }))
})
