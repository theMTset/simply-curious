// View functions for an article's blocks and figures, shared by the topic
// and featured pages. Text always goes through `h`, so it is escaped.
import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import type { Article, Block, Inline } from "#domain/Article"
import { legacyHashToPath } from "#domain/legacyRoutes"
import { type Diagram, type Figure, figureFor, type RemoteImage, type VectorNode } from "../figures.ts"

type Content<Msg> = View.Content<Msg>

// A link that leaves the site opens in a new tab, and says so.
export const ExternalLink = <Msg>(h: Html.H<Msg>, url: string, ...label: ReadonlyArray<Content<Msg> | string>) =>
  h.a.attrs({ href: url, target: "_blank", rel: "noopener noreferrer" }).children(
    ...label,
    h.span.class("visually-hidden").children(" (opens in a new tab)")
  )

// The old site linked inside the archive with `#/archive/...`; those become
// the real paths the Router handles.
const inline = <Msg>(h: Html.H<Msg>, nodes: ReadonlyArray<Inline>): Array<Content<Msg> | string> =>
  nodes.map((node) => {
    switch (node.kind) {
      case "text":
        return node.text
      case "em":
        return h.em.children(...inline(h, node.children))
      case "strong":
        return h.strong.children(...inline(h, node.children))
      case "link": {
        const internal = node.url.startsWith("#/") ? legacyHashToPath(node.url) : null
        return internal !== null
          ? h.a.attr("href", internal).children(...inline(h, node.children))
          : ExternalLink(h, node.url, ...inline(h, node.children))
      }
    }
  })

// SVG builders by tag. The tags and attributes come from the closed set the
// old site's diagram compiler allowed.
interface SvgBuilder<Msg> {
  attrs(attributes: Readonly<Record<string, string>>): { children(...nodes: ReadonlyArray<Content<Msg> | string>): Content<Msg> }
}
const svgBuilder = <Msg>(h: Html.H<Msg>, tag: VectorNode["tag"] | "svg"): SvgBuilder<Msg> =>
  (h as unknown as Record<string, SvgBuilder<Msg>>)[tag === "text" ? "svgText" : tag]!

const definedAttrs = (attrs: Readonly<Record<string, string | undefined>>): Record<string, string> =>
  Object.fromEntries(Object.entries(attrs).filter((entry): entry is [string, string] => entry[1] !== undefined))

const vector = <Msg>(h: Html.H<Msg>, node: VectorNode | string): Content<Msg> | string =>
  typeof node === "string"
    ? node
    : svgBuilder(h, node.tag).attrs(definedAttrs(node.attrs)).children(...node.children.map((child) => vector(h, child)))

// A diagram reads as one image named by `alt`, described by its title and
// description. Wide diagrams scroll inside their frame on narrow screens, so
// the frame takes focus for keyboard scrolling.
export const DiagramView = <Msg>(
  h: Html.H<Msg>,
  instance: string,
  alt: string,
  diagram: Diagram & { readonly attrs?: Readonly<Record<string, string>> }
) =>
  h.div.class("article-diagram-frame").attrs({
    tabindex: "0",
    role: "region",
    "aria-label": `${diagram.title}; scroll sideways on a narrow screen to read every label`
  }).children(
    svgBuilder(h, "svg").attrs({
      ...(diagram.attrs ?? {}),
      class: "article-diagram",
      viewBox: diagram.viewBox,
      role: "img",
      "aria-label": alt,
      "aria-describedby": `${instance}-desc`
    }).children(...diagram.nodes.map((node) => vector(h, node))),
    // Read once, as the image's description, not again in reading order.
    h.p.id(`${instance}-desc`).class("visually-hidden").attr("aria-hidden", "true").children(
      alt === diagram.description ? diagram.title : `${diagram.title}. ${diagram.description}`
    )
  )

// A reviewed image from another site: shown at its own size when known, so
// the page doesn't jump as it loads, with its credit and license.
export const RemoteImageView = <Msg>(h: Html.H<Msg>, instance: string, alt: string, image: RemoteImage) =>
  h.div.class("remote-media").children(
    image.showTitle && h.p.class("remote-media-title").children(image.title),
    h.a.id(instance).class("remote-media-preview").attrs({
      href: image.sourceURL,
      target: "_blank",
      rel: "noopener noreferrer"
    }).children(
      h.img.attrs({
        src: image.url,
        alt,
        loading: "lazy",
        referrerpolicy: "no-referrer",
        ...(image.size === undefined
          ? {}
          : {
            width: String(image.size.width),
            height: String(image.size.height),
            style: `aspect-ratio: ${image.size.width} / ${image.size.height}`
          })
      }),
      h.span.class("visually-hidden").children(" (opens in a new tab)")
    ),
    h.p.class("remote-media-credit").children(
      image.credit,
      " ",
      ExternalLink(h, image.licenseURL, image.licenseLabel),
      image.sourceURL !== image.licenseURL && " ",
      image.sourceURL !== image.licenseURL && ExternalLink(h, image.sourceURL, "Source")
    )
  )

export const FigureView = <Msg>(h: Html.H<Msg>, instance: string, alt: string, figure: Figure) =>
  figure._tag === "Remote"
    ? RemoteImageView(h, instance, alt, figure.image)
    : DiagramView(h, instance, alt, figure.diagram)

const block = <Msg>(h: Html.H<Msg>, article: Article, node: Block, index: number) => {
  const key = String(index)
  switch (node.kind) {
    case "paragraph":
      return h.p.key(key).children(...inline(h, node.children))
    case "heading":
      return (node.level === 2 ? h.h2 : h.h3).key(key).children(...inline(h, node.children))
    case "list":
      return (node.ordered === true ? h.ol : h.ul).key(key).children(
        node.items.map((item, i) => h.li.key(String(i)).children(...inline(h, item)))
      )
    case "figure": {
      const figure = figureFor(`iw-${node.id}`)
      return h.figure.key(key).children(
        figure === undefined
          ? h.p.class("muted").children(node.alt)
          : FigureView(h, `iw-${article.slug}-${node.id}`, node.alt, figure),
        h.figcaption.children(node.caption)
      )
    }
  }
}

export const ArticleView = <Msg>(h: Html.H<Msg>, article: Article, ...after: ReadonlyArray<Content<Msg> | false>) =>
  h.article.class("article-body").attr("data-catalog-id", article.id).children(
    ...article.blocks.map((node, i) => block(h, article, node, i)),
    ...after
  )
