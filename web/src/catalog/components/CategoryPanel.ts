// The archive's categories on Home, each a card that goes to its category
// page (Matt, 2026-12-18: tapping a category should take you there). The
// card shows the category's line icon (components/categoryIcon.ts,
// decorative), its name and its one-line description; the category page
// carries the subcategories. The name is the link, and its ::after covers
// the card, so a tap anywhere on the card follows it while the link's
// accessible name stays the category's name.
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component } from "effect/ui"
import { Html } from "effect/ui/html"
import { CategoryIcon } from "#components/categoryIcon"
import { AppRoute } from "#routes"
import { Taxonomy } from "../queries/Taxonomy.ts"
import { CatalogClient } from "../services/CatalogClient.ts"

export const CategoryPanelNoDeps = Html.component({
  name: "CategoryPanel",
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: { taxonomy: { query: Taxonomy, args: () => ({}) } }
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.div.class("category-panel").children(
      h.h3.class("category-panel-title").children("Explore by category"),
      AsyncResult.match(h.queries.taxonomy, {
        onInitial: () => h.p.class("muted").attr("role", "status").children("Loading the categories…"),
        onFailure: () => h.p.class("muted").attr("role", "alert").children("The categories couldn't be loaded right now."),
        onSuccess: ({ value }) =>
          h.ul.class("category-list").children(
            value.categories.map((category) =>
              h.li.key(category.slug).class("category").children(
                CategoryIcon(h, category.slug),
                h.div.class("category-text").children(
                  h.a.class("category-name")
                    .attr("href", AppRoute.ArchiveCategory.href({ params: { category: category.slug } }))
                    .children(category.name),
                  h.p.class("category-description").children(category.description)
                )
              )
            )
          )
      })
    )
})

export const CategoryPanel = CategoryPanelNoDeps.pipe(
  Component.provide(Taxonomy.layer.pipe(Layer.provide(CatalogClient.layer)))
)
