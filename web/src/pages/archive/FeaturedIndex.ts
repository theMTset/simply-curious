// The featured collections: reference pages and editorial explorations.
import "./Archive.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { featureIds, features } from "#domain/featured"
import { AppRoute } from "#routes"

export const FeaturedIndex = Html.component({
  name: "FeaturedIndex",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title("Featured articles")],
  view: (h) =>
    h.section.class("archive").children(
      h.h1("Featured articles"),
      h.p.class("lede").children("Longer explorations and reference pages, each a doorway into part of the archive."),
      h.nav.attr("aria-label", "Archive").children(
        h.ul.class("archive-links").children(
          h.li(h.a.class("archive-chip").attr("href", AppRoute.Archive.href()).children("All categories"))
        )
      ),
      h.ul.class("archive-grid").attr("aria-label", "Featured articles").children(
        featureIds.map((id) =>
          h.li.key(id).class("archive-card").children(
            h.h2.class("archive-card-title").children(
              h.a.attr("href", AppRoute.ArchiveFeature.href({ params: { feature: id } })).children(features[id].title)
            ),
            h.p(features[id].summary)
          )
        )
      )
    )
})
