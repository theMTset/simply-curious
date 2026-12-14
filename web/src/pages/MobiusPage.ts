// The Twisted Polygon Rings at /mobius, the page the landing prototype kept at
// reference/blind-test-landing/public/mobius.html (deleted in phase 6; see git history): the ring, its controls and
// the story, under that page's title.
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { MobiusRings } from "#mobius-rings/MobiusRings"

export const MobiusPage = Html.component({
  name: "MobiusPage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title("Twisted polygon rings")],
  view: (h) =>
    h.section.class("mobius-page").attr("aria-labelledby", "mobius-title").children(
      h.h1.id("mobius-title").children("Twisted polygon rings"),
      h.p.class("lede").children(
        "Twist an n-sided ring before closing it, and its faces merge into gcd(n, k) faces. Follow the pink line, which runs along one face."
      ),
      MobiusRings(h, { key: "rings", props: { id: "mobius-rings" } }),
      h.p.class("muted").children(
        "Why a Möbius strip? It's the symbol for integration on ",
        h.a.attr("href", "/#whole").children("the home page"),
        ": many sides joining into one."
      )
    )
})
