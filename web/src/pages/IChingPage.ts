// The I Ching featured page at /archive/featured/i-ching (the old /i-ching
// redirects), as the old site had it: the resource's names and its scholarly
// reference. The record is the old site's resource.json, unchanged. It opens
// with Home's animation, inline and held still on the two hexagrams, Qian and
// Kun, with the same controls (no opening screen, no close).
import "./IChing.css"
import { Equilibrium, GESTURES_MOUSE, GESTURES_TOUCH } from "./Equilibrium.ts"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { iChingResource as resource } from "#domain/iChing"
import { AppRoute } from "#routes"
import { CLOSE, HELP, Icon, PAUSE, PLAY, RESET, StarAnimation } from "#star-animation/StarAnimation"

// The 64-hexagram animation's own icons, in the star's set: next stage, full
// screen.
const NEXT = ["M7 5.5l8 6.5-8 6.5", "M18.5 5.5v13"] as const
const EXPAND = ["M4 9V4h5", "M15 4h5v5", "M20 15v5h-5", "M9 20H4v-5"] as const

// The 64-hexagram animation, driven by Equilibrium.ts. Its controls take the
// star's look (StarAnimation.css): small round icon buttons in one pill, and
// full screen the star's corner ("?" and Close) and gestures card.
const EquilibriumPanel = <M>(h: Html.H<M>) => {
  const iconButton = (name: string, label: string, ...paths: ReadonlyArray<string>) =>
    h.button.class(`star-button eq-${name}`).attrs({ type: "button", "aria-label": label, title: label })
      .children(Icon(h, ...paths))
  return h.section.class("i-ching-card equilibrium").onMount(Equilibrium()).children(
    h.h2("From 64 hexagrams to vector equilibrium"),
    h.p("Each line becomes an edge. Pair each hexagram with its opposite and watch the 32 stars come together."),
    h.dialog.attrs({ open: "", "aria-label": "The 64 hexagrams" }).children(
      h.output.attr("aria-live", "polite").children("64 hexagrams"),
      h.canvas.attrs({ tabindex: "0", role: "button", "aria-label": "Next stage of the 64 hexagrams" })
        .children("Six lines become six edges of a tetrahedron."),
      h.div.class("star-corner").children(
        iconButton("help", "Show the gestures", ...HELP),
        iconButton("close", "Close full screen", ...CLOSE)
      ),
      h.aside.class("star-help").attrs({ hidden: "", role: "note", "aria-label": "Gestures" }).children(
        h.ul.class("star-help-touch").children(GESTURES_TOUCH.map((g) => h.li.key(g).children(g))),
        h.ul.class("star-help-mouse").children(GESTURES_MOUSE.map((g) => h.li.key(g).children(g))),
        iconButton("dismiss star-help-close", "Close the tips", ...CLOSE)
      ),
      h.div.class("star-controls eq-bar").attrs({ role: "group", "aria-label": "Animation controls" }).children(
        h.button.class("star-button eq-play").attrs({ type: "button", "aria-label": "Play", title: "Play" }).children(
          h.span.class("eq-play-icon").children(Icon(h, PLAY)),
          h.span.class("eq-pause-icon").children(Icon(h, ...PAUSE))
        ),
        h.input.class("star-scrub").attrs({ type: "range", min: "0", max: "4", step: "0.01", value: "0", "aria-label": "Animation position" }),
        iconButton("next", "Next stage", ...NEXT),
        iconButton("reset", "Reset view", ...RESET),
        iconButton("full", "Full screen", ...EXPAND)
      )
    )
  )
}

// Back to the featured index, as on every featured page.
export const FeaturedBackLink = <M>(h: Html.H<M>) =>
  h.nav.attr("aria-label", "Featured pages").children(
    h.ul.class("archive-links").children(
      h.li(h.a.class("archive-chip").attr("href", AppRoute.ArchiveFeatured.href()).children("All featured articles"))
    )
  )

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
      FeaturedBackLink(h),
      h.p.class("eyebrow").children("Featured reference"),
      h.h1(resource.feature),
      StarAnimation(h, { key: "star", props: { variant: "inline", id: "i-ching-star" } }),
      EquilibriumPanel(h),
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
