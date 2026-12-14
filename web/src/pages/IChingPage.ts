// The I Ching resource page at /i-ching, as the old site had it: the
// resource's names and its scholarly reference. The record is the old site's
// resource.json, unchanged.
import "./IChing.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { iChingResource as resource } from "#domain/iChing"
import { AppRoute } from "#routes"

export const IChingPage = Html.component({
  name: "IChingPage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(resource.feature)],
  view: (h) =>
    h.div.class("i-ching").children(
      h.p.class("eyebrow").children("Resource"),
      h.h1(resource.feature),
      h.section.class("i-ching-card").attr("aria-label", "Resource identity").children(
        h.h2(resource.identity.title),
        h.h3("Also known as"),
        h.ul.class("i-ching-aliases").attr("aria-label", "Aliases").children(
          resource.identity.aliases.map((alias) => h.li.key(alias).children(alias))
        )
      ),
      h.section.class("i-ching-card").attr("aria-label", "Scholarly reference").children(
        h.h2("Scholarly reference"),
        h.a.attrs({ href: resource.identity.identitySourceUrl, target: "_blank", rel: "noopener noreferrer" }).children(
          "Stanford Encyclopedia of Philosophy reference",
          h.span.class("visually-hidden").children(" (opens in a new tab)")
        )
      ),
      h.section.class("i-ching-notice").attr("aria-label", "Article availability").children(
        h.h2("Article availability"),
        h.p(
          "The full I Ching article is still being written. Meanwhile, its ",
          h.a.attr("href", AppRoute.ArchiveTopic.href({ params: { id: resource.identity.id } })).children("catalog record"),
          " is in the archive."
        )
      )
    )
})
