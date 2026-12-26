// The Möbius featured page at /archive/featured/mobius (the old /mobius
// redirects): "The many sides of Möbius", the article Matt approved
// (2026-12-18), with the Twisted Polygon Rings in "More than two sides". The
// words live in #domain/mobiusPage; this file only lays them out. "Make one
// yourself" ends with the making-of animation (./MobiusStripAnimation.ts);
// "Print your own" offers the four printable templates as downloads.
import "./MobiusPage.css"
import { Schema } from "effect"
import { Command, Head, Router, UiSchema, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  fileSize,
  type Inline,
  mobiusPage as copy,
  type Paragraph,
  type PrintFile,
  type PrintTemplate,
  type RelatedTarget
} from "#domain/mobiusPage"
import { MobiusRings } from "#mobius-rings/MobiusRings"
import { AppRoute } from "#routes"
import { FeaturedBackLink } from "./IChingPage.ts"
import { stripAnimation } from "./MobiusStripAnimation.ts"

const relatedHref = (to: RelatedTarget): string =>
  to === "home-whole"
    ? `${AppRoute.Home.href()}#whole`
    : AppRoute.ArchiveFeature.href({ params: { feature: to } })

const inline = <M>(h: Html.H<M>, part: Inline) =>
  typeof part === "string"
    ? part
    : "strong" in part
    ? h.strong.children(part.strong)
    : h.em.children(h.cite.children(part.cite))

const paragraph = <M>(h: Html.H<M>, words: Paragraph, key: string) =>
  h.p.key(key).children(...words.map((part) => inline(h, part)))

const paragraphs = <M>(h: Html.H<M>, list: ReadonlyArray<Paragraph>, prefix: string) =>
  list.map((words, i) => paragraph(h, words, `${prefix}-${i}`))

// One h2 section of the article. A new section (such as Print your own)
// is one more call to this, in page order.
const section = <M, C extends View.Children<M>>(h: Html.H<M>, id: string, title: string, ...body: C) =>
  h.section.key(id).class("mobius-section").attr("aria-labelledby", id).children(
    h.h2.id(id).children(title),
    ...body
  )

// One download link: "US Letter (PDF, 51 KB)", named with its template too,
// since every card has the same two.
const download = <M>(h: Html.H<M>, template: PrintTemplate, paper: string, file: PrintFile) => {
  const label = `${paper} (PDF, ${fileSize(file.bytes)})`
  return h.li.key(file.href).children(
    h.a.attrs({ href: file.href, download: "", type: "application/pdf", "aria-label": `${template.title}, ${label}` })
      .class("mobius-download").children(label)
  )
}

const printCard = <M>(h: Html.H<M>, template: PrintTemplate) =>
  h.li.key(template.id).class("mobius-print-card").attr("aria-labelledby", `mobius-print-${template.id}`).children(
    h.h3.id(`mobius-print-${template.id}`).class("mobius-print-title").children(template.title),
    h.img.class("mobius-print-preview").attrs({
      src: template.preview,
      alt: template.alt,
      width: `${copy.print.previewSize.width}`,
      height: `${copy.print.previewSize.height}`,
      loading: "lazy",
      decoding: "async"
    }),
    h.ul.class("mobius-downloads").children(
      download(h, template, "US Letter", template.letter),
      download(h, template, "A4", template.a4)
    )
  )

const AppNavigation = Router.navigable(AppRoute)

export const MobiusPageMessage = UiSchema.TaggedEnum({ ClosedRings: {} })

// `animation`: opened at /mobius-animation, where the rings start full
// screen; closing them lands on the featured page's own address, replacing
// the link's (so Back doesn't open the view again).
export const MobiusPage = Html.component({
  name: "MobiusPage",
  props: Schema.Struct({ animation: Schema.optional(Schema.Boolean) }),
  model: Schema.Struct({}),
  message: MobiusPageMessage
}).make({
  init: () => ({}),
  update: {
    ClosedRings: ($) =>
      $.props.animation === true
        ? $.run(AppNavigation.ArchiveFeature.replace({ params: { feature: "mobius" } }).pipe(Command.asNoop))
        : $.model
  },
  head: () => [Head.title(copy.title)],
  view: (h) =>
    h.section.class("mobius-page").attr("aria-labelledby", "mobius-title").children(
      FeaturedBackLink(h),
      h.p.class("eyebrow").children(copy.eyebrow),
      h.h1.id("mobius-title").children(copy.title),
      h.div.class("mobius-article").children(
        section(h, copy.oneSide.id, copy.oneSide.title, ...paragraphs(h, copy.oneSide.paragraphs, "one-side")),
        section(
          h,
          copy.makeOne.id,
          copy.makeOne.title,
          h.ol.key("steps").class("mobius-steps").children(
            copy.makeOne.steps.map((step) => h.li.key(step).children(step))
          ),
          ...paragraphs(h, copy.makeOne.after, "make-one"),
          stripAnimation(h)
        ),
        section(
          h,
          copy.print.id,
          copy.print.title,
          h.p.key("intro").children(copy.print.intro),
          h.ul.key("templates").class("mobius-print").children(copy.print.templates.map((t) => printCard(h, t)))
        ),
        section(h, copy.history.id, copy.history.title, ...paragraphs(h, copy.history.paragraphs, "history")),
        section(
          h,
          copy.surprises.id,
          copy.surprises.title,
          h.ul.key("cuts").class("mobius-cuts").children(
            copy.surprises.items.map((item, i) => h.li.key(`cut-${i}`).children(...item.map((part) => inline(h, part))))
          ),
          ...paragraphs(h, copy.surprises.after, "surprises")
        ),
        section(
          h,
          copy.moreSides.id,
          copy.moreSides.title,
          ...paragraphs(h, copy.moreSides.paragraphs, "more-sides"),
          MobiusRings(h, {
            key: "rings",
            props: h.props.animation === true ? { id: "mobius-rings", opensFull: true } : { id: "mobius-rings" },
            onEmit: { Closed: () => MobiusPageMessage.ClosedRings() }
          }),
          h.p.key("how-to").class("mobius-how-to").children(h.em.children(copy.moreSides.howTo))
        ),
        section(h, copy.meaning.id, copy.meaning.title, ...paragraphs(h, copy.meaning.paragraphs, "meaning")),
        // Matt's two songs: native players that load nothing until played.
        section(
          h,
          copy.listen.id,
          copy.listen.title,
          h.p.key("intro").children(copy.listen.intro),
          h.ul.key("songs").class("mobius-songs").children(
            copy.listen.songs.map((song) =>
              h.li.key(song.id).class("mobius-song").children(
                h.h3.id(song.id).class("mobius-song-title").children(song.title),
                h.audio.attrs({ controls: "", preload: "none", "aria-labelledby": song.id }).children(
                  h.source.attrs({ src: song.src, type: "audio/mpeg" })
                )
              )
            )
          )
        ),
        section(
          h,
          copy.related.id,
          copy.related.title,
          h.ul.key("related").class("mobius-related").children(
            copy.related.links.map((link) =>
              h.li.key(link.to).children(h.a.attr("href", relatedHref(link.to)).children(link.label), link.after)
            )
          )
        )
      )
    )
})
