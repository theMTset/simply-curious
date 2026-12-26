import { BuildCard } from "#components/BuildCard"
// The home page: the opening screen (the title over the 3D animation, which
// the visitor can enter), then, in order (PORT-PLAN.md, "Look and feel"
// step 4): what Simply Curious is and its two ways in, where it's at, how
// blind testing works (with the demo), what the community decides, a
// featured page picked at random, the Map, the archive's categories, the
// Möbius rings and how to help. The words are DRAFT copy for Matt, in
// domain/about.ts (the message, "Where we are") and domain/home.ts (the rest).
import "./Home.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { CategoryPanel } from "#catalog/components/CategoryPanel"
import { FeaturedCard } from "#components/FeaturedCard"
import { HomeMessage } from "#components/HomeMessage"
import { MapBars } from "#components/MapBars"
import { Reveal } from "#components/reveal"
import { homeSummary } from "#domain/about"
import { homeSections, mobiusManySidesText, mobiusText } from "#domain/home"
import { DISCORD_INVITE_URL, DISCORD_LABEL, discordOpen } from "#domain/nav"
import { MobiusRings } from "#mobius-rings/MobiusRings"
import { BlindTest } from "#readings/components/BlindTest"
import { demoDeck } from "#readings/services/demoDeck"
import { StarAnimation } from "#star-animation/StarAnimation"
import { AppRoute } from "#routes"

type H = Html.H<never>

// A section with its small-caps eyebrow and heading. `wide` uses the wide
// measure (1120px) instead of the reading one (680px). Each fades in as it
// first scrolls into view (components/reveal.ts), unless motion is reduced.
// A section with no eyebrow (Jump Start Your Life) leaves it out.
const Section = (h: H, id: string, copy: { readonly eyebrow?: string; readonly title: string }, wide = false) =>
  h.section.id(id).class(wide ? "home-section is-wide" : "home-section").attr("aria-labelledby", `${id}-title`).onMount(Reveal()).children(
    copy.eyebrow !== undefined && h.p.class("eyebrow").children(copy.eyebrow),
    h.h2.id(`${id}-title`).children(copy.title)
  )

const LinkCard = (
  h: H,
  item: { readonly title: string; readonly text: string; readonly status?: string; readonly link: { readonly label: string; readonly href: string } }
) =>
  h.li.key(item.title).class("card home-card").children(
    item.status !== undefined && h.p.class("home-card-status").children(item.status),
    h.h3(item.title),
    h.p(item.text),
    h.p.class("home-card-link").children(h.a.attr("href", item.link.href).children(`${item.link.label} →`))
  )

const { demo, decide, featured, jumpStart, map, archive, contribute } = homeSections

export const Home = Html.component({
  name: "Home",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title("Blind muscle testing, together")],
  view: (h) =>
    h.div.class("home").children(
      StarAnimation(h, { key: "opening", props: { variant: "opening", id: "opening" } }),
      // Everything below the opening sits on the ring background (Home.css).
      h.div.key("below").class("home-below").children(
      HomeMessage(h, { key: "message" }),

      Section(h, "where", homeSummary).children(
        h.div.class("summary").children(
          homeSummary.blocks.map((block) =>
            h.div.key(block.title).class("summary-block").children(
              h.h3(block.title),
              h.p(block.text),
              "link" in block && h.p.class("summary-block-link").children(h.a.attr("href", block.link.href).children(block.link.label))
            )
          )
        ),
        h.p.class("summary-more").children(h.a.attr("href", AppRoute.About.href()).children(homeSummary.link))
      ),

      Section(h, "demo", demo).children(
        h.p.class("home-lede").children(demo.intro),
        h.ol.class("steps").children(
          demo.steps.map((step) => h.li.key(step.title).class("step").children(h.h3(step.title), h.p(step.text)))
        ),
        h.p.class("demo-note").children(h.strong("Demo: "), `${demoDeck.blurb} ${demo.demoNote}`),
        BlindTest(h, { key: "demo" })
      ),

      Section(h, "decide", decide, true).children(
        h.p.class("home-lede").children(decide.intro),
        h.ul.class("home-cards").children(decide.items.map((item) => LinkCard(h, item)))
      ),

      Section(h, "featured", featured, true).children(
        FeaturedCard(h, { key: "featured-card" })
      ),

      Section(h, "map", map, true).children(
        h.div.class("map-grid").children(
          h.div.children(
            h.blockquote.class("quote").children(
              h.p(map.quote),
              h.footer("— David R. Hawkins, ", h.cite("Power vs. Force"))
            ),
            map.paragraphs.map((text, i) => h.p.key(String(i)).children(text))
          ),
          MapBars(h, { key: "map-bars" })
        )
      ),

      Section(h, "archive", archive, true).children(
        h.p.class("home-lede").children(archive.text),
        CategoryPanel(h, { key: "categories" })
      ),

      // The Möbius section: Matt's words (2026-12-18), then the rings.
      Section(h, "whole", { eyebrow: "The symbol", title: "One side, one whole" }).children(
        h.p(mobiusText),
        h.p(mobiusManySidesText),
        MobiusRings(h, { key: "rings", props: { id: "home-rings" } }),
        h.p.children(
          h.a.attr("href", AppRoute.ArchiveFeature.href({ params: { feature: "mobius" } })).children(
            "Read more about Möbius strips on their featured page"
          )
        )
      ),

      // Matt's coaching, after the Möbius strip and before how to help (Matt, 2026-12-24).
      Section(h, "jump-start", jumpStart).children(
        h.p.class("home-lede").children(h.strong(jumpStart.lede)),
        h.p(jumpStart.text),
        h.p.class("jump-start-action").children(h.a.class("button").attr("href", AppRoute.TalkWithMatt.href()).children(jumpStart.button))
      ),

      Section(h, "contribute", contribute, true).children(
        BuildCard(h),
        h.ul.class("home-cards is-four").children(contribute.items.map((item) => LinkCard(h, item))),
        discordOpen(DISCORD_INVITE_URL) &&
          h.p.class("home-discord").children(
            `${contribute.discord} `,
            h.a.attrs({ href: DISCORD_INVITE_URL, target: "_blank", rel: "noopener noreferrer" }).children(
              DISCORD_LABEL,
              h.span.class("visually-hidden").children(" (opens in a new tab)")
            )
          )
      )
      )
    )
})
