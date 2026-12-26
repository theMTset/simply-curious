// Home's first section below the opening screen: what Simply Curious is,
// with its two ways in, in the order of Matt's funnel (2026-12-26): practice
// blind muscle testing in the demo on the page, then explore the archive.
// The words are in domain/about.ts (`homeMessage`).
import { Schema } from "effect"
import { Html } from "effect/ui/html"
import { homeMessage } from "#domain/about"
import { AppRoute } from "#routes"

export const HomeMessage = Html.component({
  name: "HomeMessage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.section.id("message").class("home-section home-message").attr("aria-labelledby", "message-title").children(
      h.p.class("eyebrow").children(homeMessage.eyebrow),
      h.h2.id("message-title").children(homeMessage.title),
      homeMessage.paragraphs.map((text, i) => h.p.key(String(i)).children(text)),
      h.p.class("home-ctas").children(
        h.a.class("button").attr("href", "#demo").children(homeMessage.tryIt),
        h.a.class("button secondary").attr("href", AppRoute.Archive.href()).children(homeMessage.explore)
      )
    )
})
