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
  }, {
    slug: "people",
    name: "People",
    description: "Real individual humans.",
    subcategories: [{ slug: "teachers", label: "Teachers" }]
  }],
  counts: { topics: 2, categories: 2, relationships: 0 },
  topicsByCategory: { practices: 1, people: 1 }
}

describe("CategoryPanel", () => {
  it.effect("says it is loading, then shows each category as a link to its page, with its description", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CategoryPanelNoDeps, {})
      s.expect(HtmlLocator.role("status")).toHaveText("Loading the categories…")
        .loaded("taxonomy", taxonomy)
        .expect(HtmlLocator.role("link", { name: "Practices" })).toHaveAttribute("href", "/archive/practices")
        .expect(HtmlLocator.role("link", { name: "People" })).toHaveAttribute("href", "/archive/people")
        .expect(Locator.text("Things people do.")).toExist()
        .expect(Locator.text("Real individual humans.")).toExist()
        // No expander: nothing to open before a category goes somewhere.
        .expect(Locator.tag("details")).toBeAbsent()
        .expect(Locator.tag("summary")).toBeAbsent()
        // The card stays calm: the category page carries the subcategories.
        .expect(Locator.text("Meditation")).toBeAbsent()
    }))
})
