import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Component } from "effect/ui"
import { Locator } from "effect/ui/testing"
import type { Article } from "#domain/Article"
import { RetryArticleBody } from "../queries/ArticleBody.ts"
import { ArticleUnavailable } from "../services/ArticleFiles.ts"
import { ArticleReaderNoDeps } from "./ArticleReader.ts"

const file = { asset: "/article-data/awe.json", hash: "abc" }

const article: Article = {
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

describe("ArticleReader", () => {
  it.effect("says it is loading, then shows the article's blocks and figures", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ArticleReaderNoDeps, { file })
      s.expect(HtmlLocator.role("status")).toHaveText("Loading the article…")
        .loaded("body", article)
        .expect(HtmlLocator.role("heading", { name: "Looking again", level: 2 })).toExist()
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
        // The image links to its source in a new tab, and says so.
        .expect(HtmlLocator.role("link", { name: "A woman works at a lace pillow. (opens in a new tab)" }))
        .toHaveAttribute("target", "_blank")
        // The diagram's description is read once, through aria-describedby.
        .expect(HtmlLocator.role("img", { name: "One cup, two frames." })).toHaveAttribute(
          "aria-describedby",
          "iw-awe-awe-frames-desc"
        )
        .expect(Locator.attr("id", "iw-awe-awe-frames-desc")).toHaveAttribute("aria-hidden", "true")
        .expect(Locator.text("Attention widens.")).toExist()
        .expect(HtmlLocator.role("link", { name: "Public domain (opens in a new tab)" })).toExist()
    }))

  it.effect("offers to try again when the body can't be loaded", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(ArticleReaderNoDeps, { file })
      s.loadFailed("body", new ArticleUnavailable({ reason: "Network" }))
        .expect(HtmlLocator.role("alert")).toHaveText(
          "The article couldn't be loaded. Check your connection, then try again.Try again"
        )
        .click(HtmlLocator.role("button", { name: "Try again" }))
        .expectExact(RetryArticleBody)
        .resolve(RetryArticleBody, Component.noop)
    }))
})
