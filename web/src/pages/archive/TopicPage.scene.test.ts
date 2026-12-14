import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator, Scene } from "effect/ui/testing"
import { LazyCalibrationHistogram } from "#stats/components/LazyCalibrationHistogram"
import { ArticleReader } from "#articles/components/ArticleReader"
import { TopicNotFound } from "#domain/Catalog"
import { HttpApiClientError } from "effect/http-api"
import { Component } from "effect/ui"
import { RetryTopicDetail } from "#catalog/queries/TopicDetail"
import { TopicPageNoDeps } from "./TopicPage.ts"

// The community calibrations a page shows, loaded on demand.
const histogramIn = (view: Parameters<typeof Scene.children>[0]) =>
  Scene.children(view).find((child) => (child.component as unknown) === LazyCalibrationHistogram)

const offline = new HttpApiClientError.HttpApiClientError({ kind: "TransportError" })

const taxonomy = {
  categories: [{
    slug: "inner-world",
    name: "Inner World",
    description: "Feelings.",
    subcategories: [{ slug: "emotions", label: "Emotions" }]
  }],
  counts: { topics: 2, categories: 1, relationships: 1 },
  topicsByCategory: { "inner-world": 2 }
}

const topic = (id: string, title: string) => ({
  id,
  slug: id,
  title,
  category: "inner-world",
  subcategory: "emotions",
  aliases: []
})

const article = { id: "awe", slug: "awe", title: "Awe", summary: "Wonder, looked at again.", asset: "/article-data/awe.h.json", hash: "h" }

const heading = (name: string) => HtmlLocator.role("heading", { name, level: 1 })

describe("TopicPage", () => {
  it.effect("shows a topic's article under its title, with the way back and related topics", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "awe" })
      s.expect(HtmlLocator.role("status")).toHaveText("Loading the topic…")
        .loaded("taxonomy", taxonomy)
        .loaded("topic", {
          topic: topic("awe", "Awe"),
          relationships: [{ direction: "outgoing", predicate: "related_to", topic: topic("wonder", "Wonder") }],
          article
        })
        .expect(Locator.text("Loading the article…")).toExist()
        .loaded("current", { body: null })
        .expect(heading("Awe")).toExist()
        .expect(Locator.text("Wonder, looked at again.")).toExist()
        .expect(HtmlLocator.role("link", { name: "Suggest an edit" })).toHaveAttribute("href", "/editor/awe")
        .expect(HtmlLocator.role("navigation", { name: "Breadcrumb" })).toExist()
        .expect(HtmlLocator.role("link", { name: "Emotions" })).toHaveAttribute("href", "/archive/inner-world/emotions")
        .expect(HtmlLocator.role("link", { name: "Wonder" })).toHaveAttribute("href", "/archive/page/wonder")
        .expect(Locator.text(" (this topic · related to)")).toExist()
        .check(({ view }) => {
          const [reader] = Scene.children(view(), ArticleReader)
          assert.deepStrictEqual(reader?.props, { file: { asset: article.asset, hash: article.hash } })
          const histogram = histogramIn(view())
          assert.deepStrictEqual(histogram?.props, { item: { kind: "topic", ref: "awe" }, title: "Awe" })
        })
    }))

  it.effect("says when a topic has no article yet", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "grief" })
      s.loaded("taxonomy", taxonomy)
        .loaded("topic", { topic: topic("grief", "Grief"), relationships: [], article: null })
        .expect(heading("Grief")).toExist()
        .expect(Locator.text("This topic has its own record in the archive. Its article is still to be written.")).toExist()
        .expect(HtmlLocator.role("heading", { name: "Related topics" })).toBeAbsent()
        .check(({ view }) => {
          const histogram = histogramIn(view())
          assert.deepStrictEqual(histogram?.props, { item: { kind: "topic", ref: "grief" }, title: "Grief" })
        })
    }))

  it.effect("explains a topic that isn't in the archive", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "nothing" })
      s.loaded("taxonomy", taxonomy)
        .loadFailed("topic", new TopicNotFound({ identity: "nothing" }))
        .expect(heading("Topic not found")).toExist()
        .expect(HtmlLocator.role("link", { name: "Go to the archive" })).toHaveAttribute("href", "/archive")
    }))

  it.effect("offers to try again when the topic can't be loaded", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "awe" })
      s.loaded("taxonomy", taxonomy)
        .loadFailed("topic", offline)
        .expect(HtmlLocator.role("alert")).toHaveText("The topic couldn't be loaded. Check your connection, then try again.Try again")
        .click(HtmlLocator.role("button", { name: "Try again" }))
        .expectExact(RetryTopicDetail.make({ identity: "awe" }))
        .resolve(RetryTopicDetail, Component.noop)
    }))

  it.effect("shows the current approved description in place of the original article", () =>
    Effect.gen(function*() {
      const approved = {
        id: "awe",
        slug: "awe",
        title: "Awe",
        summary: "Awe, described better.",
        category: "inner-world",
        subcategory: "emotions",
        aliases: "",
        kind: "ordinary" as const,
        blocks: [{ kind: "paragraph" as const, children: [{ kind: "text" as const, text: "An approved paragraph." }] }]
      }
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "awe" })
      s.loaded("taxonomy", taxonomy)
        .loaded("topic", { topic: topic("awe", "Awe"), relationships: [], article })
        .loaded("current", { body: approved })
        .expect(Locator.text("Awe, described better.")).toExist()
        .expect(Locator.text("An approved paragraph.")).toExist()
        .expect(Locator.text("Wonder, looked at again.")).toBeAbsent()
        .expect(Locator.text("This text is an edit the community proposed, approved because it calibrated higher than the text before it.")).toExist()
        .check(({ view }) => {
          assert.strictEqual(Scene.children(view(), ArticleReader).length, 0)
        })
    }))
})
