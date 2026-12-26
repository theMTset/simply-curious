import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator, Scene } from "effect/ui/testing"
import { LazyCalibrationHistogram } from "#stats/components/LazyCalibrationHistogram"
import { RetryArticleBody } from "#articles/queries/ArticleBody"
import { ArticleUnavailable } from "#articles/services/ArticleFiles"
import type { Article } from "#domain/Article"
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

// The article file's body, with a figure and links.
const body: Article = {
  id: "awe",
  slug: "awe",
  title: "Awe",
  summary: "Wonder.",
  category: "inner-world",
  subcategory: "emotions",
  aliases: "[]",
  kind: "ordinary",
  blocks: [
    { kind: "paragraph", children: [{ kind: "text", text: "A night sky " }, { kind: "em", children: [{ kind: "text", text: "opens" }] }] },
    { kind: "heading", level: 2, children: [{ kind: "text", text: "Looking again" }] },
    {
      kind: "list",
      items: [[{ kind: "link", url: "#/archive/page/gratitude", children: [{ kind: "text", text: "Gratitude" }] }], [{
        kind: "link",
        url: "https://example.org/wonder",
        children: [{ kind: "text", text: "A study" }]
      }]]
    },
    { kind: "figure", id: "awe-frames", path: "awe-frames.svg", alt: "One cup, two frames.", caption: "Attention widens." },
    {
      kind: "figure",
      id: "cloud20-diligent-lacemaker",
      path: "x",
      alt: "A woman works at a lace pillow.",
      caption: "Vermeer’s The Lacemaker."
    }
  ]
}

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
        .expect(HtmlLocator.role("status")).toHaveText("Loading the article…")
        .loaded("current", { body: null })
        .expect(HtmlLocator.role("status")).toHaveText("Loading the article…")
        .expect(heading("Awe")).toExist()
        .expect(Locator.text("Wonder, looked at again.")).toExist()
        // Nothing below the article shows until it's in, so nothing moves.
        .expect(HtmlLocator.role("link", { name: "Suggest an edit" })).toBeAbsent()
        .expect(HtmlLocator.role("link", { name: "Wonder" })).toBeAbsent()
        .check(({ view }) => assert.isUndefined(histogramIn(view())))
        .loaded("body", body)
        .expect(HtmlLocator.role("status")).toBeAbsent()
        .expect(HtmlLocator.role("heading", { name: "Looking again", level: 2 })).toExist()
        .expect(HtmlLocator.role("link", { name: "Suggest an edit" })).toHaveAttribute("href", "/editor/awe")
        .expect(HtmlLocator.role("navigation", { name: "Breadcrumb" })).toExist()
        .expect(HtmlLocator.role("link", { name: "Emotions" })).toHaveAttribute("href", "/archive/inner-world/emotions")
        .expect(HtmlLocator.role("link", { name: "Wonder" })).toHaveAttribute("href", "/archive/page/wonder")
        .expect(Locator.text(" (this topic · related to)")).toExist()
        .check(({ view }) => {
          const histogram = histogramIn(view())
          assert.deepStrictEqual(histogram?.props, { item: { kind: "topic", ref: "awe" }, title: "Awe" })
        })
    }))

  it.effect("holds the article's shape with a skeleton while it loads", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "awe" })
      // While the topic loads: a breadcrumb row, the title and the skeleton.
      s.expect(Locator.className("archive-crumbs-placeholder")).toExist()
        .expect(Locator.className("article-skeleton")).toExist()
        .loaded("taxonomy", taxonomy)
        .loaded("topic", { topic: topic("awe", "Awe"), relationships: [], article })
        // While the current description is looked up, the summary already
        // sits above the skeleton, as it will while the file loads: the
        // skeleton doesn't move down when the lookup lands.
        .expect(Locator.className("lede")).toHaveText("Wonder, looked at again.")
        .expect(Locator.className("article-skeleton").pipe(Locator.and(Locator.attr("aria-busy", "true")))).toExist()
        .expect(Locator.className("article-skeleton-lines").pipe(Locator.inside(Locator.className("article-skeleton")))).toHaveAttribute("aria-hidden", "true")
        .loaded("current", { body: null })
        .expect(Locator.className("article-skeleton")).toExist()
        .loaded("body", body)
        .expect(Locator.className("article-skeleton")).toBeAbsent()
    }))

  it.effect("loads the article's file alongside the current-description lookup, not after it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "awe" })
      s.loaded("taxonomy", taxonomy)
        .loaded("topic", { topic: topic("awe", "Awe"), relationships: [], article })
        // The file comes in first: the skeleton stays until the lookup says
        // no approved edit replaces it.
        .loaded("body", body)
        .expect(Locator.className("article-skeleton")).toExist()
        .expect(HtmlLocator.role("heading", { name: "Looking again", level: 2 })).toBeAbsent()
        .loaded("current", { body: null })
        .expect(Locator.className("article-skeleton")).toBeAbsent()
        .expect(HtmlLocator.role("heading", { name: "Looking again", level: 2 })).toExist()
    }))

  it.effect("shows the article's blocks and figures once its file loads", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "awe" })
      s.loaded("taxonomy", taxonomy)
        .loaded("topic", { topic: topic("awe", "Awe"), relationships: [], article })
        .loaded("current", { body: null })
        .loaded("body", body)
        .expect(Locator.tag("em")).toHaveText("opens")
        // An old `#/archive/...` link becomes a real path.
        .expect(HtmlLocator.role("link", { name: "Gratitude" })).toHaveAttribute("href", "/archive/page/gratitude")
        .expect(HtmlLocator.role("link", { name: "A study (opens in a new tab)" })).toHaveAttribute("target", "_blank")
        .expect(HtmlLocator.role("img", { name: "One cup, two frames." })).toHaveAttribute("viewBox", "0 0 360 480")
        .expect(HtmlLocator.role("img", { name: "A woman works at a lace pillow." })).toHaveAttributes({
          width: "500",
          height: "573",
          loading: "lazy"
        })
        .expect(HtmlLocator.role("link", { name: "A woman works at a lace pillow. (opens in a new tab)" }))
        .toHaveAttribute("target", "_blank")
        .expect(HtmlLocator.role("img", { name: "One cup, two frames." })).toHaveAttribute(
          "aria-describedby",
          "iw-awe-awe-frames-desc"
        )
        .expect(Locator.attr("id", "iw-awe-awe-frames-desc")).toHaveAttribute("aria-hidden", "true")
        .expect(Locator.text("Attention widens.")).toExist()
        .expect(HtmlLocator.role("link", { name: "Public domain (opens in a new tab)" })).toExist()
    }))

  it.effect("offers to try again when the article's file can't be loaded, and shows the rest", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(TopicPageNoDeps, { id: "awe" })
      s.loaded("taxonomy", taxonomy)
        .loaded("topic", { topic: topic("awe", "Awe"), relationships: [], article })
        .loaded("current", { body: null })
        .loadFailed("body", new ArticleUnavailable({ reason: "Network" }))
        .expect(HtmlLocator.role("alert")).toHaveText(
          "The article couldn't be loaded. Check your connection, then try again.Try again"
        )
        .expect(HtmlLocator.role("link", { name: "Talk about this topic in Threads" })).toExist()
        .click(HtmlLocator.role("button", { name: "Try again" }))
        .expectExact(RetryArticleBody.make({ asset: article.asset, hash: article.hash }))
        .resolve(RetryArticleBody, Component.noop)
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
        .expect(HtmlLocator.role("link", { name: "Suggest an edit" })).toExist()
    }))
})
