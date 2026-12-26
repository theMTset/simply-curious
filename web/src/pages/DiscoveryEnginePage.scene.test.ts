import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { DiscoveryEnginePage } from "./DiscoveryEnginePage.ts"

describe("DiscoveryEnginePage", () => {
  it.effect("shows Matt's coming soon text with the three kinds and the email link", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(DiscoveryEnginePage, {})
      s.expect(HtmlLocator.role("heading", { name: "Human Design Discovery Engine", level: 1 })).toExist()
        .expect(Locator.text("An idea in the works")).toExist()
        .expect(Locator.className("lede")).toHaveText("An idea in the works")
        .expect(Locator.tag("li")).toHaveCount(3)
        .expect(Locator.tag("strong")).toHaveCount(3)
        .expect(Locator.text("Dating matches could be a feature too")).toExist()
        .expect(HtmlLocator.role("link", { name: "contribute@iamsimplycurious.com" }))
        .toHaveAttribute("href", "mailto:contribute@iamsimplycurious.com")
        .expect(Locator.className("discovery-help")).toHaveText(
          "Want to help build it? Email contribute@iamsimplycurious.com and say you'd like to help with the Human Design Discovery Engine."
        )
    }))
})
