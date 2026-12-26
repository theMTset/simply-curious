import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator, Story } from "effect/ui/testing"
import { featureIds, features } from "#domain/featured"
import { FeaturedCardMessage, FeaturedCardNoDeps, featureImages, PickFeature } from "./FeaturedCard.ts"

const link = (name: string) => HtmlLocator.role("link", { name })

describe("FeaturedCard", () => {
  it.effect("picks once, in the browser, as it starts", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(FeaturedCardNoDeps, {})
      assert.isNull(s.model.feature)
      s.expectExact(PickFeature)
        .resolve(PickFeature, FeaturedCardMessage.PickedFeature({ feature: "kabbalah" }))
      assert.strictEqual(s.model.feature, "kabbalah")
    }))

  it.effect("holds the card's place before the pick, then links to the page picked and to all of them", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturedCardNoDeps, {})
      // The placeholder has the card's shape, hidden from screen readers.
      s.expect(Locator.className("is-placeholder")).toHaveAttribute("aria-hidden", "true")
        .expect(Locator.className("featured-media")).toExist()
        .expect(HtmlLocator.role("article")).toBeAbsent()
        .expect(link("See all featured pages →")).toHaveAttribute("href", "/archive/featured")
        .resolve(PickFeature, FeaturedCardMessage.PickedFeature({ feature: "i-ching" }))
        .expect(Locator.className("is-placeholder")).toBeAbsent()
        .expect(HtmlLocator.role("heading", { name: "I Ching", level: 3 })).toExist()
        .expect(link("I Ching")).toHaveAttribute("href", "/archive/featured/i-ching")
        .expect(Locator.text(features["i-ching"].blurb)).toExist()
        // No picture of its own: a decorative emblem.
        .expect(Locator.className("feature-emblem")).toHaveAttribute("aria-hidden", "true")
        .expect(link("See all featured pages →")).toHaveAttribute("href", "/archive/featured")
    }))

  it.effect("shows Sacred Geometry's own picture, described", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturedCardNoDeps, {})
      s.resolve(PickFeature, FeaturedCardMessage.PickedFeature({ feature: "sacred-geometry" }))
        .expect(HtmlLocator.role("img", { name: featureImages["sacred-geometry"]!.alt })).toHaveAttributes({
          src: "/articles/sacred-geometry/seven-circles.svg",
          width: "480",
          height: "320"
        })
        .expect(link("Sacred Geometry")).toHaveAttribute("href", "/archive/featured/sacred-geometry")
    }))

  it.effect("draws a card for every featured page", () =>
    Effect.gen(function*() {
      for (const feature of featureIds) {
        const s = yield* HtmlScene.make(FeaturedCardNoDeps, {})
        s.resolve(PickFeature, FeaturedCardMessage.PickedFeature({ feature }))
          .expect(link(features[feature].title)).toHaveAttribute("href", `/archive/featured/${feature}`)
      }
    }))
})
