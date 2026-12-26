import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { featureIds, featureImages, features } from "#domain/featured"
import { FeaturedIndex } from "./FeaturedIndex.ts"

const media = Locator.className("archive-card-media")

describe("FeaturedIndex", () => {
  it.effect("gives every card a fixed media box: the page's own picture where it has one, else its emblem", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturedIndex, {})
      const pictured = featureIds.filter((id) => featureImages[id] !== undefined)
      s.expect(media).toHaveCount(featureIds.length)
        .expect(Locator.tag("img")).toHaveCount(pictured.length)
        .expect(Locator.inside(media, Locator.className("feature-emblem"))).toHaveCount(featureIds.length - pictured.length)
        .expect(Locator.and(Locator.className("feature-emblem"), Locator.attr("aria-hidden", "true")))
        .toHaveCount(featureIds.length - pictured.length)
      // A picture is described, sized for its box, and loads lazily.
      for (const id of pictured) {
        s.expect(HtmlLocator.role("img", { name: featureImages[id]!.alt })).toHaveAttributes({
          src: featureImages[id]!.src,
          width: "480",
          height: "320",
          loading: "lazy",
          decoding: "async"
        })
      }
      for (const id of featureIds) {
        s.expect(HtmlLocator.role("link", { name: features[id].title })).toHaveAttribute("href", `/archive/featured/${id}`)
      }
    }))
})
