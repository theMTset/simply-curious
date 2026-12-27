import { BuildCard } from "#components/BuildCard"
// About Simply Curious: what it is, where it's at now, how to help and the
// larger vision. Static content. The copy is a DRAFT for Matt's review; it
// lives in domain/about.ts, so he can edit it there. Loaded on demand.
import "./About.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { about } from "#domain/about"
import { AppRoute } from "#routes"

type H = Html.H<never>

const Section = (h: H, id: string, title: string) =>
  h.section.class("about-section").attr("aria-labelledby", `about-${id}`).children(
    h.h2.id(`about-${id}`).children(title)
  )

export const AboutPage = Html.component({
  name: "AboutPage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(about.title)],
  view: (h) =>
    h.div.class("page about").children(
      h.h1(about.title),
      h.p.class("lede about-lede").children(about.lede),
      Section(h, "what", about.what.title).children(
        about.what.paragraphs.map((text, i) => h.p.key(String(i)).children(text)),
        h.p.class("about-motto").children(about.what.motto)
      ),
      Section(h, "status", about.status.title).children(
        h.p.class("about-eyebrow").children(
          "As of ",
          h.time.attr("datetime", about.status.asOf.datetime).children(about.status.asOf.label)
        ),
        about.status.groups.map((group) =>
          h.div.key(group.id).class(`about-group about-group-${group.id}`).children(
            h.h3.id(`about-status-${group.id}`).children(group.title),
            h.ul.attr("aria-labelledby", `about-status-${group.id}`).children(
              group.items.map((item, i) => h.li.key(String(i)).children(item))
            )
          )
        )
      ),
      Section(h, "help", about.help.title).children(
        BuildCard(h),
        h.ul.class("about-help").children(about.help.items.map((item, i) => h.li.key(String(i)).children(item)))
      ),
      Section(h, "vision", about.vision.title).children(
        about.vision.paragraphs.map((text, i) => h.p.key(String(i)).children(text)),
        h.p.class("about-closing").children(about.vision.closing),
        h.p.class("about-ctas").children(
          h.a.class("button").attr("href", `${AppRoute.Home.href()}#demo`).children("Practice muscle testing"),
          h.a.class("button secondary").attr("href", AppRoute.Archive.href()).children("Explore the archive")
        )
      ),
      h.footer.class("about-footer").children(h.p.class("fine").children(about.footer))
    )
})
