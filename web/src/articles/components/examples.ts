// The two full drafts the old site showed as examples (D1 on the Human Design
// page, D3 on the Vipassana topic), their review notes, and the illustrative
// BodyGraph guide. The draft text is the old site's, unchanged.
import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import drafts from "../data/article-examples-data.json" with { type: "json" }
import { vipassanaId } from "#domain/drafts"
import { figureFor } from "../figures.ts"
import { DiagramView, ExternalLink } from "./articleViews.ts"

type Content<Msg> = View.Content<Msg>

export { vipassanaId }
export const draftRevision = "acd48782dbd0195d2317e3f93d8770c78f98c45040d93a3e20e0eb23c03b7fc3"

export type DraftId = "D1" | "D3"
interface DraftBlock {
  readonly kind: string
  readonly text?: string
  readonly items?: ReadonlyArray<string>
}

// The drafts use one piece of Markdown: `[label](https://…)` links.
const inline = <Msg>(h: Html.H<Msg>, text: string): Array<Content<Msg> | string> => {
  const nodes: Array<Content<Msg> | string> = []
  let offset = 0
  for (const match of text.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g)) {
    nodes.push(text.slice(offset, match.index), ExternalLink(h, match[2]!, match[1]!))
    offset = match.index + match[0].length
  }
  nodes.push(text.slice(offset))
  return nodes
}

export const DraftView = <Msg>(h: Html.H<Msg>, id: DraftId) =>
  h.div.class("article-draft").id(`draft-${id}`).children(
    (drafts[id] as ReadonlyArray<DraftBlock>).map((block, i) =>
      block.kind === "heading"
        ? h.h2.key(String(i)).children(block.text ?? "")
        : block.kind === "list"
        ? h.ul.key(String(i)).children((block.items ?? []).map((item, j) => h.li.key(String(j)).children(...inline(h, item))))
        : h.p.key(String(i)).children(...inline(h, block.text ?? ""))
    )
  )

export const ProvenanceNote = <Msg>(h: Html.H<Msg>, id: DraftId) =>
  h.aside.class("archive-notice").attr("aria-label", "About this draft").children(
    h.p(`A full generated and revised draft (${id}), shared for review. It is not the old website's copy, and it isn't published yet.`),
    h.p(
      `Shared correction revision: ${draftRevision}. The exact Markdown is kept at reference/article-drafts/${id}.md, with an independent review of each changed claim.`
    )
  )

export const centerNames = ["Head", "Ajna", "Throat", "G", "Heart/Ego", "Sacral", "Solar Plexus", "Spleen", "Root"] as const

const definitions = [
  {
    title: "Centers",
    text:
      "Jovian Archive describes nine Centers in the BodyGraph. These are chart symbols, not physical anatomy: Head, Ajna, Throat, G, Heart/Ego, Sacral, Solar Plexus, Spleen and Root.",
    url: "https://jovianarchive.com/pages/the-nine-centers-of-the-bodygraph-in-human-design"
  },
  {
    title: "Channels",
    text:
      "In Jovian Archive’s diagram, a Channel links two Gates, one at each end, connecting two Centers. Only sample connectors are shown here.",
    url: "https://jovianarchive.com/pages/channels-in-human-design-the-life-force"
  },
  {
    title: "Gates",
    text:
      "Gates are the BodyGraph’s numbered points. Jovian Archive relates its 64 Gates to the I Ching’s 64 hexagrams, treating each as a symbolic theme. The circles here illustrate gate locations, not a personal activation pattern.",
    url: "https://jovianarchive.com/pages/gates-and-hexagrams-in-human-design"
  }
] as const

export const BodyGraphGuide = <Msg>(h: Html.H<Msg>) => {
  const figure = figureFor("bodygraph")
  return h.section.class("bodygraph-guide").attr("aria-labelledby", "bodygraph-title").children(
    h.h2.id("bodygraph-title").children("Illustrative BodyGraph guide"),
    h.p(
      "A simplified schematic, not a calculated or personal chart, with sample connections only. An original educational drawing: neutral symbols, no birth data, and no full gate and channel layout."
    ),
    figure?._tag === "Diagram" &&
      DiagramView(
        h,
        "hd-bodygraph",
        "Illustrative BodyGraph guide: nine neutral named Centers, sample connectors and gate markers; not a personal chart.",
        figure.diagram
      ),
    h.p(`Nine Centers: ${centerNames.join(", ")}.`),
    ...definitions.map((item) =>
      h.section.key(item.title).children(
        h.h3(item.title),
        h.p(item.text),
        h.p(ExternalLink(h, item.url, `Jovian Archive: more on ${item.title}`))
      )
    ),
    h.p(ExternalLink(h, "https://jovianarchive.com/pages/what-is-human-design", "Vocabulary from Jovian Archive’s introductory guide"))
  )
}
