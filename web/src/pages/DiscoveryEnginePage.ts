// The Human Design Discovery Engine: a coming soon page at /human-design-discovery-engine
// (Matt, 2026-12-24, test site only; going live not yet approved). The text
// is Matt's, word for word. It sits under Featured in the menu for now; where
// it belongs is undecided.
import "./DiscoveryEngine.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"

export const DISCOVERY_TITLE = "Human Design Discovery Engine"
export const DISCOVERY_EMAIL = "contribute@iamsimplycurious.com"

export const discoveryKinds: ReadonlyArray<{ readonly label: string; readonly text: string }> = [
  { label: "Pairs:", text: " meet someone whose chart completes a channel neither of you has alone." },
  { label: "Small groups:", text: " gather with a few people who share parts of your design." },
  { label: "Breakouts:", text: " split a whole gathering into groups that work well together, with new faces each round." }
]

export const DiscoveryEnginePage = Html.component({
  name: "DiscoveryEnginePage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(DISCOVERY_TITLE)],
  view: (h) =>
    h.div.class("page discovery").children(
      h.h1(DISCOVERY_TITLE),
      // The site's lede under the heading, so Matt's line reads as he wrote
      // it (not in capitals).
      h.p.class("lede").children("An idea in the works"),
      h.p(
        "Some of the best moments at a gathering come from meeting the right person at the right time. The Human Design Discovery Engine is an idea for using people's charts to help that happen."
      ),
      h.ul.class("discovery-kinds").children(
        discoveryKinds.map((kind) => h.li.key(kind.label).children(h.strong(kind.label), kind.text))
      ),
      h.p(
        "The facilitator would pick the kind of experience, and the engine would find the matches and show why they fit."
      ),
      h.p(
        "Dating matches could be a feature too, using the same pair matching to help people find a partner whose chart completes theirs."
      ),
      h.p.class("discovery-help").children(
        "Want to help build it? Email ",
        h.a.attr("href", `mailto:${DISCOVERY_EMAIL}`).children(DISCOVERY_EMAIL),
        " and say you'd like to help with the Human Design Discovery Engine."
      )
    )
})
