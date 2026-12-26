// Home's featured page, picked at random in the browser on each visit, from
// the nine featured pages in domain/featured.ts only (static menu data, so
// nothing under test can reach it). The pick is a Command (PickFeature), so
// the first paint shows a placeholder card of the same size, and the card
// fills in without moving the page. Words are DRAFT copy in domain/home.ts.
import { Effect, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { type FeatureId, featureIds, featureImages, features } from "#domain/featured"
import { homeSections, pickFeature } from "#domain/home"
import { FeatureEmblem } from "./featureEmblem.ts"

const FeatureIdSchema = Schema.Literals(featureIds)

export const FeaturedCardMessage = UiSchema.TaggedEnum({
  PickedFeature: { feature: FeatureIdSchema }
})

export class PickFeature extends Command.Service<PickFeature>()("home/PickFeature", {
  args: {},
  success: FeaturedCardMessage
}) {
  static readonly layer = this.toLayer(() =>
    Effect.sync(() => FeaturedCardMessage.PickedFeature({ feature: pickFeature(Math.random) }))
  )
}

export { featureImages }

export const featureHref = (id: FeatureId) => `/archive/featured/${id}`

const copy = homeSections.featured

export const FeaturedCardNoDeps = Html.component({
  name: "FeaturedCard",
  model: Schema.Struct({ feature: Schema.NullOr(FeatureIdSchema) }),
  message: FeaturedCardMessage
}).make({
  init: ($) => $.set({ feature: null }).run(PickFeature.make({})),
  update: {
    PickedFeature: ($, { feature }) => $.evolve({ feature })
  },
  view: (h, { feature }) => {
    const card = feature === null
      // Same shape and size as the card, before the pick lands.
      ? h.div.key("placeholder").class("featured-card is-placeholder").attr("aria-hidden", "true").children(
        h.div.class("featured-media"),
        h.div.class("featured-body").children(
          h.p.class("eyebrow").children("Featured page"),
          h.p.class("featured-title").children(h.span.class("skeleton-line")),
          h.p.class("featured-blurb").children(h.span.class("skeleton-line")),
          h.p.class("featured-open").children(h.span.class("skeleton-line short"))
        )
      )
      : h.article.key(feature).class("featured-card").attr("aria-labelledby", "featured-card-title").children(
        h.div.class("featured-media").children(
          featureImages[feature] === undefined
            ? FeatureEmblem(h, feature)
            : h.img.attrs({
              src: featureImages[feature]!.src,
              alt: featureImages[feature]!.alt,
              width: "480",
              height: "320",
              loading: "lazy",
              decoding: "async"
            })
        ),
        h.div.class("featured-body").children(
          h.p.class("eyebrow").children("Featured page"),
          h.h3.class("featured-title").id("featured-card-title").children(
            h.a.attr("href", featureHref(feature)).children(features[feature].title)
          ),
          h.p.class("featured-blurb").children(features[feature].blurb),
          h.p.class("featured-open").attr("aria-hidden", "true").children(`${copy.open} →`)
        )
      )
    return h.div.class("featured").children(
      card,
      h.p.class("featured-all").children(h.a.attr("href", "/archive/featured").children(`${copy.all} →`))
    )
  }
})

export const FeaturedCard = FeaturedCardNoDeps.pipe(Component.provide(PickFeature.layer))
