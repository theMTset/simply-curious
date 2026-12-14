// The illustrated Sacred Geometry article. Its text and figures are the old
// site's (data/sacred-geometry-data.ts, unchanged); its diagrams are the
// `sg-` vector diagrams. Only the featured page (loaded on demand) imports it.
import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { articleBlocks, articleMetadata, type Block, type Inline } from "../data/sacred-geometry-data.ts"
import { figureFor } from "../figures.ts"
import { ExternalLink, FigureView } from "./articleViews.ts"

type Content<Msg> = View.Content<Msg>

const inline = <Msg>(h: Html.H<Msg>, nodes: ReadonlyArray<Inline>): Array<Content<Msg> | string> =>
  nodes.map((node) => {
    switch (node.kind) {
      case "text":
        return node.text
      case "em":
        return h.em.children(...inline(h, node.children))
      case "link":
        return ExternalLink(h, node.url, ...inline(h, node.children))
    }
  })

const block = <Msg>(h: Html.H<Msg>, node: Block, index: number) => {
  const key = String(index)
  switch (node.kind) {
    case "heading":
      return h.h2.key(key).children(node.text)
    case "paragraph":
      return h.p.key(key).children(...inline(h, node.children))
    case "list":
      return h.ul.key(key).children(node.items.map((item, i) => h.li.key(String(i)).children(...inline(h, item))))
    case "figure": {
      const figure = figureFor(`sg-${node.id}`)
      return h.figure.key(key).children(
        figure === undefined ? h.p.class("muted").children(node.alt) : FigureView(h, `sg-${node.id}`, node.alt, figure),
        h.figcaption.children(h.em.children(node.caption))
      )
    }
  }
}

export const SacredGeometryArticle = <Msg>(h: Html.H<Msg>) =>
  h.article.class("article-body sg-article").attrs({
    "data-catalog-id": articleMetadata.id,
    "data-slug": articleMetadata.slug
  }).children(...articleBlocks.map((node, i) => block(h, node, i)))
