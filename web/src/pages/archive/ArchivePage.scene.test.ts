import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { AppRoute } from "#routes"
import { ArchivePageNoDeps } from "./ArchivePage.ts"

const taxonomy = {
  categories: [
    {
      slug: "inner-world",
      name: "Inner World",
      description: "Feelings, states and the life within.",
      subcategories: [{ slug: "emotions", label: "Emotions" }, { slug: "archetypes", label: "Archetypes" }]
    },
    { slug: "practices", name: "Practices", description: "Things people do.", subcategories: [{ slug: "prayer", label: "Prayer" }] }
  ],
  counts: { topics: 3, categories: 2, relationships: 0 },
  topicsByCategory: { "inner-world": 2, practices: 1 }
}

const topic = (id: string, title: string, hasArticle: boolean) => ({
  id,
  slug: id,
  title,
  category: "inner-world",
  subcategory: "emotions",
  aliases: [],
  hasArticle
})

const heading = (name: string) => HtmlLocator.role("heading", { name, level: 1 })
const status = HtmlLocator.role("status")

describe("ArchivePage", () => {
  it.effect("lists every category with its counts", () =>
    Effect.gen(function*() {
      const route = AppRoute.Archive({ params: {}, search: { page: 1 } })
      const s = yield* HtmlScene.make(ArchivePageNoDeps, { route })
      s.expect(status).toHaveText("Loading the archive…")
        .loaded("taxonomy", taxonomy)
        .expect(heading("Archive")).toExist()
        .expect(Locator.text("3 topics in 2 categories. Some topics have a written article; every topic has its own record."))
        .toExist()
        .expect(HtmlLocator.role("link", { name: "Inner World" })).toHaveAttribute("href", "/archive/inner-world")
        .expect(Locator.text("2 topics · 2 subcategories")).toExist()
        .expect(Locator.text("1 topic · 1 subcategory")).toExist()
        .expect(HtmlLocator.role("searchbox", { name: "Find a topic in the archive" })).toHaveValue("")
        // Each category card leads with its line icon, decorative.
        .expect(Locator.and(Locator.className("category-icon"), Locator.attr("aria-hidden", "true"))).toHaveCount(2)
    }))

  it.effect("shows a category's subcategories and its topics, marking the ones with articles", () =>
    Effect.gen(function*() {
      const route = AppRoute.ArchiveCategory({ params: { category: "inner-world" }, search: { page: 1 } })
      const s = yield* HtmlScene.make(ArchivePageNoDeps, { route })
      s.loaded("taxonomy", taxonomy)
        .expect(heading("Inner World")).toExist()
        .expect(status).toHaveText("Finding topics…")
        .loaded("topics", { topics: [topic("awe", "Awe", true), topic("grief", "Grief", false)], total: 2, nextOffset: null })
        .expect(status).toHaveText("2 topics · showing 1–2")
        .expect(HtmlLocator.role("link", { name: "Emotions" })).toHaveAttribute("href", "/archive/inner-world/emotions")
        .expect(HtmlLocator.role("link", { name: "Awe" })).toHaveAttribute("href", "/archive/page/awe")
        .expect(Locator.text("Article")).toExist()
        .expect(Locator.text("Topic record")).toExist()
        .expect(HtmlLocator.role("link", { name: "All categories" })).toHaveAttribute("href", "/archive")
        .expect(HtmlLocator.role("navigation", { name: "Result pages" })).toBeAbsent()
    }))

  it.effect("names a subcategory under its category and links back to it", () =>
    Effect.gen(function*() {
      const route = AppRoute.ArchiveSubcategory({
        params: { category: "inner-world", subcategory: "emotions" },
        search: { page: 1 }
      })
      const s = yield* HtmlScene.make(ArchivePageNoDeps, { route })
      s.loaded("taxonomy", taxonomy)
        .expect(heading("Emotions")).toExist()
        .expect(HtmlLocator.role("link", { name: "All of Inner World" })).toHaveAttribute("href", "/archive/inner-world")
        .expect(HtmlLocator.role("navigation", { name: "Subcategories" })).toBeAbsent()
        .loaded("topics", { topics: [topic("awe", "Awe", true)], total: 1, nextOffset: null })
        .expect(status).toHaveText("1 topic · showing 1–1")
    }))

  it.effect("pages through many results", () =>
    Effect.gen(function*() {
      const route = AppRoute.Archive({ params: {}, search: { q: "a", page: 2 } })
      const s = yield* HtmlScene.make(ArchivePageNoDeps, { route })
      s.loaded("taxonomy", taxonomy)
        .loaded("topics", { topics: [topic("awe", "Awe", true)], total: 61, nextOffset: null })
        .expect(status).toHaveText("61 topics · showing 61–61")
        .expect(Locator.text("Page 2 of 2")).toExist()
        // The last page's Next stays focusable (no `disabled`), so focus isn't lost.
        .expect(HtmlLocator.role("button", { name: "Next" })).toHaveAttribute("aria-disabled", "true")
        .expect(HtmlLocator.role("button", { name: "Next" })).toBeDisabled(false)
        .expect(HtmlLocator.role("button", { name: "Previous" })).toHaveAttribute("aria-disabled", "false")
        .expect(HtmlLocator.role("searchbox", { name: "Find a topic in the archive" })).toHaveValue("a")
    }))

  it.effect("says when nothing matches", () =>
    Effect.gen(function*() {
      const route = AppRoute.Archive({ params: {}, search: { q: "zzz", page: 1 } })
      const s = yield* HtmlScene.make(ArchivePageNoDeps, { route })
      s.loaded("taxonomy", taxonomy)
        .loaded("topics", { topics: [], total: 0, nextOffset: null })
        .expect(status).toHaveText("No topics match “zzz”. Try another title or name.")
    }))

  it.effect("explains an unknown category", () =>
    Effect.gen(function*() {
      const route = AppRoute.ArchiveCategory({ params: { category: "nowhere" }, search: { page: 1 } })
      const s = yield* HtmlScene.make(ArchivePageNoDeps, { route })
      s.loaded("taxonomy", taxonomy)
        .expect(heading("Category not found")).toExist()
        .expect(HtmlLocator.role("link", { name: "Browse all categories" })).toHaveAttribute("href", "/archive")
        .loaded("topics", { topics: [], total: 0, nextOffset: null })
    }))

  it.effect("lists the Vipassana topic, whose page shows a full draft, as an article", () =>
    Effect.gen(function*() {
      const route = AppRoute.ArchiveSubcategory({ params: { category: "inner-world", subcategory: "emotions" }, search: { page: 1 } })
      const s = yield* HtmlScene.make(ArchivePageNoDeps, { route })
      s.loaded("taxonomy", taxonomy)
        .loaded("topics", { topics: [topic("ab6230c0-fd9d-4fc4-8cfc-012ecbe6b7ad", "Vipassana", false)], total: 1, nextOffset: null })
        .expect(Locator.text("Article")).toExist()
        .expect(Locator.text("Topic record")).toBeAbsent()
    }))
})
