import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { CategoryPanelNoDeps } from "./CategoryPanel.ts"

const taxonomy = {
  categories: [{
    slug: "practices",
    name: "Practices",
    description: "Things people do.",
    subcategories: [{ slug: "meditation", label: "Meditation" }, { slug: "prayer", label: "Prayer" }]
  }],
  counts: { topics: 1, categories: 1, relationships: 0 },
  topicsByCategory: { practices: 1 }
}

describe("CategoryPanel", () => {
  it.effect("says it is loading, then lists each category with its subcategories and link", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CategoryPanelNoDeps, {})
      s.expect(HtmlLocator.role("status")).toHaveText("Loading the categories…")
        .loaded("taxonomy", taxonomy)
        .expect(Locator.tag("summary")).toHaveText("Practices")
        .expect(Locator.text("Meditation · Prayer")).toExist()
        .expect(Locator.attr("href", "/archive/practices")).toHaveText("Explore Practices →")
    }))
})
