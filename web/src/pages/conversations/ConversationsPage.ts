// Conversations with Matt: the ways he hopes to talk with people, and where
// to keep exploring. Static content, carried over from the old site.
// Loaded on demand.
import "./Conversations.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { AppRoute } from "#routes"

export const ways = [
  {
    id: "one-to-one",
    eyebrow: "One to one",
    title: "Inquiry, together",
    text: "An inquiry-based conversation with Matt: questions rather than promised answers.",
    status: "Duration and price are still being worked out."
  },
  {
    id: "hike",
    eyebrow: "Proposed · Maui",
    title: "A conversation on a hike",
    text: "A proposed Maui hike with room for inquiry and conversation.",
    status: "The arrangements are still being worked out, so it isn't bookable yet."
  },
  {
    id: "weekly",
    eyebrow: "Weekly",
    title: "A group conversation",
    text: "A weekly group conversation is a proposed way to explore questions together.",
    status: "The schedule and the place to meet are still to be chosen."
  },
  {
    id: "live",
    eyebrow: "Spontaneous live",
    title: "Room for the unplanned",
    text: "Spontaneous live conversations are a direction under consideration.",
    status: "When one happens, it will be announced here and in Events."
  }
] as const

export const ConversationsPage = Html.component({
  name: "ConversationsPage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title("Conversations with Matt")],
  view: (h) =>
    h.div.class("page conversations").children(
      h.p.class("conversations-eyebrow").children("Simply Curious · conversations"),
      h.h1("Conversations with Matt"),
      h.p.class("lede").children(
        "A place for asking questions, exploring assumptions and connections, and allowing disagreement."
      ),
      h.p("Conversations here are inquiry: no promised answers, therapy or Inner Law reports, just questions worth staying with."),
      h.ul.class("conversations-grid").attr("aria-label", "Ways to talk").children(
        ways.map((way) =>
          h.li.key(way.id).children(
            h.article.class("conversations-card").attr("aria-labelledby", `conversations-${way.id}`).children(
              h.p.class("conversations-eyebrow").children(way.eyebrow),
              h.h2.id(`conversations-${way.id}`).children(way.title),
              h.p(way.text),
              h.p.class("conversations-status").children(way.status)
            )
          )
        )
      ),
      h.section.class("conversations-section").attr("aria-labelledby", "conversations-reflections").children(
        h.p.class("conversations-eyebrow").children("Reflections · coming"),
        h.h2.id("conversations-reflections").children("Möbius and consciousness"),
        h.p(
          "An account of the Möbius strip and what it suggests about consciousness is on its way, with an essay on consciousness as primary. Until then, the ",
          h.a.attr("href", AppRoute.Mobius.href()).children("Möbius rings"),
          " are here to explore."
        )
      ),
      h.section.class("conversations-section").attr("aria-labelledby", "conversations-explore").children(
        h.p.class("conversations-eyebrow").children("Keep exploring"),
        h.h2.id("conversations-explore").children("A conversation, not a requirement"),
        h.p("Common Ground keeps its own identity. Browsing and taking part in discussions are open to everyone, no calibration needed."),
        h.nav.attr("aria-label", "Related pages").children(
          h.ul.class("conversations-links").children(
            h.li(h.a.attr("href", AppRoute.CommonGround.href()).children("Explore Common Ground")),
            h.li(h.a.attr("href", AppRoute.Threads.href({ search: { page: 1 } })).children("Join a conversation in Threads")),
            h.li(h.a.attr("href", AppRoute.Events.href({ search: {} })).children("See upcoming events"))
          )
        )
      )
    )
})
