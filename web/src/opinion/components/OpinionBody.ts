// An opinion article's text, drawn from its parsed blocks
// (domain/opinionText.ts) as elements and text nodes only: nothing in an
// article becomes HTML, a script or an image. Links are http(s) only,
// checked again here, and marked as user content.
import "../../articles/components/Article.css"
import type { Html } from "effect/ui/html"
import { type Inline, parseOpinion, safeHref } from "#domain/opinionText"

const inlines = <M>(h: Html.H<M>, items: ReadonlyArray<Inline>): ReadonlyArray<unknown> =>
  items.map((item) => {
    switch (item.type) {
      case "text":
        return item.text
      case "em":
        return h.em(...(inlines(h, item.children) as Array<never>))
      case "strong":
        return h.strong(...(inlines(h, item.children) as Array<never>))
      case "link": {
        const href = safeHref(item.href)
        return href === null
          ? item.text
          : h.a.attr("href", href).attr("rel", "noopener noreferrer nofollow ugc").children(item.text)
      }
    }
  })

export const OpinionBody = <M>(h: Html.H<M>, source: string) =>
  h.div.class("article-body opinion-body").children(
    parseOpinion(source).map((block, i) => {
      const key = String(i)
      switch (block.type) {
        case "p":
          return h.p.key(key).children(...(inlines(h, block.inlines) as Array<never>))
        case "h2":
          return h.h2.key(key).children(...(inlines(h, block.inlines) as Array<never>))
        case "h3":
          return h.h3.key(key).children(...(inlines(h, block.inlines) as Array<never>))
        case "quote":
          return h.blockquote.key(key).children(h.p(...(inlines(h, block.inlines) as Array<never>)))
        case "ul":
        case "ol":
          return (block.type === "ul" ? h.ul : h.ol).key(key).children(
            block.items.map((item, j) => h.li.key(String(j)).children(...(inlines(h, item) as Array<never>)))
          )
        case "hr":
          return h.hr.key(key)
      }
    })
  )
