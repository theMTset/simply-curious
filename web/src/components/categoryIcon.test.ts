import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { assert } from "vitest"
import { CategoryPanelNoDeps } from "#catalog/components/CategoryPanel"
import taxonomy from "../server/catalog/seed/taxonomy.json" with { type: "json" }
import { categoryIconPath, categoryIcons } from "./categoryIcon.ts"

describe("category icons", () => {
  it("has its own icon for every category in the archive, and a plain ring for any other", () => {
    for (const category of taxonomy) assert.property(categoryIcons, category.slug)
    assert.strictEqual(new Set(Object.values(categoryIcons)).size, Object.keys(categoryIcons).length)
    assert.match(categoryIconPath("not-a-category"), /^M\d/)
  })

  it.effect("shows each category on Home with its icon, hidden from screen readers", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(CategoryPanelNoDeps, {})
      s.loaded("taxonomy", {
        categories: taxonomy.slice(0, 3),
        counts: { topics: 3, categories: 3, relationships: 0 },
        topicsByCategory: {}
      })
        .expect(Locator.className("category-icon")).toHaveCount(3)
        .expect(Locator.and(Locator.className("category-icon"), Locator.attr("aria-hidden", "true"))).toHaveCount(3)
        .expect(Locator.inside(Locator.className("category"), Locator.className("category-icon"))).toHaveCount(3)
        .expect(Locator.text("People")).toExist()
    }))
})
