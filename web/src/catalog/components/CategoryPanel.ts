// The archive's categories, each opening to its subcategories and a link
// into the archive. Native <details>, so keyboard and screen readers get the
// disclosure behaviour with no state here.
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Component } from "effect/ui"
import { Html } from "effect/ui/html"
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
              h.li.key(category.slug).children(
                h.details.class("category").children(
                  h.summary.children(category.name),
                  h.p.class("category-subs").children(category.subcategories.map((sub) => sub.label).join(" · ")),
                  h.a.attr("href", AppRoute.ArchiveCategory.href({ params: { category: category.slug } }))
                    .children(`Explore ${category.name} →`)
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
