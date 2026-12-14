import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator, Scene } from "effect/ui/testing"
import { LazyCalibrationHistogram } from "#stats/components/LazyCalibrationHistogram"
import { ArticleReader } from "#articles/components/ArticleReader"
import { FeaturedIndex } from "./FeaturedIndex.ts"
import { HttpApiClientError } from "effect/http-api"
import { Component } from "effect/ui"
import { RetryArticleRef } from "#catalog/queries/ArticleRef"
import { FeaturePageNoDeps } from "./FeaturePage.ts"

// The community calibrations a page shows, loaded on demand.
const histogramIn = (view: Parameters<typeof Scene.children>[0]) =>
  Scene.children(view).find((child) => (child.component as unknown) === LazyCalibrationHistogram)

const heading = (name: string) => HtmlLocator.role("heading", { name, level: 1 })

describe("FeaturedIndex", () => {
  it.effect("links every featured article", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturedIndex, {})
      s.expect(heading("Featured articles")).toExist()
        .expect(HtmlLocator.role("link", { name: "Mapping Emotions" })).toHaveAttribute(
          "href",
          "/archive/featured/mapping-emotions"
        )
        .expect(Locator.tag("h2")).toHaveCount(9)
    }))
})

describe("FeaturePage", () => {
  it.effect("shows a reference page with its sources", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature: "hawkins" })
      s.expect(heading("David R. Hawkins")).toExist()
        .expect(HtmlLocator.role("heading", { name: "Primary references", level: 2 })).toExist()
        .expect(HtmlLocator.role("link", { name: "Veritas Publishing — Map of Consciousness (opens in a new tab)" }))
        .toHaveAttribute("href", "https://veritaspub.com/map-of-consciousness/")
        .expect(HtmlLocator.role("link", { name: "All featured articles" })).toHaveAttribute("href", "/archive/featured")
        .expect(Locator.text("we retest what he found, together and in the open")).toExist()
        .expect(Locator.text("does not adopt")).toHaveCount(0)
        .expect(HtmlLocator.role("link", { name: "Start a practice session" })).toHaveAttribute("href", "/practice")
    }))

  it.effect("shows Muscle Testing as the way Simply Curious asks, tested blind", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature: "muscle-testing" })
      s.expect(heading("Muscle Testing")).toExist()
        .expect(Locator.text("the statement stays sealed in an envelope until your reading is done")).toExist()
        .expect(Locator.text("not established proof")).toHaveCount(0)
        .expect(HtmlLocator.role("link", { name: "Start a practice session" })).toHaveAttribute("href", "/practice")
    }))

  it.effect("shows Human Design's draft, BodyGraph and inventory", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature: "human-design" })
      s.expect(heading("Human Design")).toExist()
        .expect(HtmlLocator.role("heading", { name: "The BodyGraph", level: 2 })).toExist()
        .expect(HtmlLocator.role("img", { name: /^Illustrative BodyGraph guide/ })).toExist()
        .expect(HtmlLocator.role("link", { name: "Astrology" })).toHaveAttribute("href", "/archive/featured/astrology")
        .expect(HtmlLocator.role("heading", { name: "Human Design — Projector Type", level: 4 })).toExist()
        .expect(Locator.text("No calibration data or measurements are drawn from it")).toHaveCount(0)
        .expect(Locator.text("validated measurements")).toHaveCount(0)
    }))

  it.effect("shows Astrology and Kabbalah without a note that they aren't calibrated", () =>
    Effect.gen(function*() {
      for (const [feature, title] of [["astrology", "Astrology"], ["kabbalah", "Kabbalah"]] as const) {
        const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature })
        s.expect(heading(title)).toExist()
          .expect(HtmlLocator.role("heading", { name: "Primary references", level: 2 })).toExist()
          .expect(Locator.text("validated measurements")).toHaveCount(0)
          .expect(HtmlLocator.role("complementary", { name: "About these pages" })).toBeAbsent()
      }
    }))

  it.effect("loads a written feature's article, with the emotion resources after it", () =>
    Effect.gen(function*() {
      const ref = {
        id: "sc-feature-mapping-emotions",
        slug: "mapping-emotions",
        title: "Mapping Emotions",
        summary: "Families and wheels.",
        asset: "/article-data/sc-feature-mapping-emotions.h.json",
        hash: "h"
      }
      const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature: "mapping-emotions" })
      s.expect(heading("Mapping Emotions")).toExist()
        .expect(HtmlLocator.role("status")).toHaveText("Loading the article…")
        .loaded("article", ref)
        .check(({ view }) => {
          const [reader] = Scene.children(view(), ArticleReader)
          assert.deepStrictEqual(reader?.props, { file: { asset: ref.asset, hash: ref.hash } })
        })
        .expect(HtmlLocator.role("heading", { name: "Explore the frameworks in their own form", level: 2 })).toExist()
    }))

  it.effect("offers to try again when a written feature's article can't be found", () =>
    Effect.gen(function*() {
      const offline = new HttpApiClientError.HttpApiClientError({ kind: "TransportError" })
      const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature: "chakra-system" })
      s.loadFailed("article", offline)
        .expect(HtmlLocator.role("alert")).toHaveText(
          "The article couldn't be loaded. Check your connection, then try again.Try again"
        )
        .click(HtmlLocator.role("button", { name: "Try again" }))
        .expectExact(RetryArticleRef.make({ id: "3756af1b-a3a7-473f-9850-41ee1f3f3168" }))
        .resolve(RetryArticleRef, Component.noop)
    }))

  it.effect("shows the illustrated Sacred Geometry article with its diagrams", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature: "sacred-geometry" })
      s.expect(heading("Sacred Geometry")).toExist()
        .expect(Locator.text("Featured article")).toExist()
        .expect(HtmlLocator.role("heading", { name: "1. A circle becomes a relationship", level: 2 })).toExist()
        .expect(Locator.tag("h2")).toHaveCount(9)
        .expect(Locator.tag("figure")).toHaveCount(5)
        .expect(HtmlLocator.role("img", { name: /^Two equal circles have centers A and B/ })).toExist()
        .expect(HtmlLocator.role("link", { name: "School of Traditional Arts (opens in a new tab)" }))
        .toHaveAttribute("href", "https://schooloftraditionalarts.org/about/why-we-teach-geometry/")
        .expect(Locator.text("Two circles, one shared measure.")).toExist()
    }))

  it.effect("shows the community calibrations of each reference and article page, filed under its catalog record", () =>
    Effect.gen(function*() {
      const cases = [
        ["human-design", { kind: "topic", ref: "b28c4f81-127d-48ce-a0d8-1f665ac88599" }, "Human Design"],
        ["kabbalah", { kind: "topic", ref: "sc-kabbalah" }, "Kabbalah"],
        ["astrology", { kind: "topic", ref: "sc-astrology-the-system" }, "Astrology"],
        ["chakra-system", { kind: "topic", ref: "3756af1b-a3a7-473f-9850-41ee1f3f3168" }, "Chakra System"],
        ["sacred-geometry", { kind: "topic", ref: "fecc75d9-891e-41f2-81dd-fbd51eca9370" }, "Sacred Geometry"],
        ["mapping-emotions", null, "Mapping Emotions"]
      ] as const
      const ref = { id: "a", slug: "a", title: "A", summary: "S.", asset: "/article-data/a.h.json", hash: "h" }
      for (const [feature, item, title] of cases) {
        const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature })
        if (feature === "chakra-system" || feature === "mapping-emotions") s.loaded("article", ref)
        s.check(({ view }) => {
          const histogram = histogramIn(view())
          assert.deepStrictEqual(histogram?.props, { item, title }, feature)
        })
      }
      for (const feature of ["hawkins", "muscle-testing"]) {
        const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature })
        s.check(({ view }) => assert.isUndefined(histogramIn(view()), feature))
      }
    }))

  it.effect("explains an unknown feature", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(FeaturePageNoDeps, { feature: "nothing" })
      s.expect(heading("Featured article not found")).toExist()
    }))
})
