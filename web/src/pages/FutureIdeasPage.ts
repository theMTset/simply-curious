// Future ideas (/future-ideas): the fourth path of Home's chooser (Matt's
// funnel plan, 2026-12-26). Each idea is one line with "Help make this real",
// which opens the contribute page with that idea named; an idea with its own
// coming soon page links to it too. People who don't code can email instead.
// It ends with a soft pointer to practice. The ideas are in
// domain/futureIdeas.ts.
import "./DiscoveryEngine.css"
import "./FutureIdeas.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { FUTURE_IDEAS_EMAIL, futureIdeas } from "#domain/futureIdeas"
import { AppRoute } from "#routes"

export const FUTURE_IDEAS_TITLE = "Future ideas"

export const FutureIdeasPage = Html.component({
  name: "FutureIdeasPage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(FUTURE_IDEAS_TITLE)],
  view: (h) =>
    h.div.class("page discovery future-ideas").children(
      h.h1(FUTURE_IDEAS_TITLE),
      h.p.class("lede").children(
        "Simply Curious is more than calibrating. These are ideas we could build next. Each one needs people to help make it real."
      ),
      h.ul.class("future-list").children(
        futureIdeas.map((idea) =>
          h.li.key(idea.slug).class("card future-idea").children(
            h.h2.id(`idea-${idea.slug}`).children(idea.title),
            h.p(idea.line),
            h.p.class("future-actions").children(
              h.a.class("button").attr("href", AppRoute.Contribute.href({ search: { idea: idea.slug } }))
                .attr("aria-describedby", `idea-${idea.slug}`).children("Help make this real"),
              idea.page !== undefined &&
                h.a.attr("href", idea.page).attr("aria-describedby", `idea-${idea.slug}`).children("Read more →")
            )
          )
        )
      ),
      h.p.class("discovery-help").children(
        "Don’t code? You can still help. Email ",
        h.a.attr("href", `mailto:${FUTURE_IDEAS_EMAIL}`).children(FUTURE_IDEAS_EMAIL),
        " and say which idea you’d like to help with."
      ),
      h.p.class("path-next").children(
        "New to muscle testing? ",
        h.a.attr("href", AppRoute.PracticeStart.href()).children("Learn to muscle test, step by step →")
      )
    )
})
