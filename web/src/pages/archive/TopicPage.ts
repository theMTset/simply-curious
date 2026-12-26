// One topic: its article when it has one (its current description: an edit
// the community's calibrations approved, or else the original), its record,
// and related topics.
// Loaded on demand (see App), so the article renderer and its figure data
// stay out of the entry chunk.
import "./Archive.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { articleBodyView, ArticleSkeleton, articleSettled } from "#articles/components/ArticleReader"
import { ArticleView } from "#articles/components/articleViews"
import { DraftView, ProvenanceNote, vipassanaId } from "#articles/components/examples"
import { ArticleBody, RetryArticleBody } from "#articles/queries/ArticleBody"
import { ArticleFiles } from "#articles/services/ArticleFiles"
import { Taxonomy } from "#catalog/queries/Taxonomy"
import { RetryTopicDetail, TopicDetail } from "#catalog/queries/TopicDetail"
import { CatalogClient } from "#catalog/services/CatalogClient"
import type { TopicDetail as Detail, Taxonomy as TaxonomyData } from "#domain/Catalog"
import { CurrentDescription } from "#editor/queries/Descriptions"
import { DescriptionsClient } from "#editor/services/DescriptionsClient"
import { AppRoute } from "#routes"
import { calibrationsFallback, calibrationsKey } from "#stats/components/calibrations"
import { LazyCalibrationHistogram } from "#stats/components/LazyCalibrationHistogram"

type TopicResult = AsyncResult.AsyncResult<Detail, { readonly _tag: string }>
const isMissing = (result: TopicResult) => Option.exists(AsyncResult.error(result), (error) => error._tag === "TopicNotFound")

const relation = (direction: "incoming" | "outgoing", predicate: string) =>
  `${direction === "outgoing" ? "this topic" : "linked here"} · ${predicate.replaceAll("_", " ")}`

export const TopicPageMessage = UiSchema.TaggedEnum({ ClickedTryAgain: {}, ClickedTryAgainArticle: {} })

type CurrentResult = AsyncResult.AsyncResult<{ readonly body: unknown }, unknown>

// The original article file to load: when the topic has one and no approved
// edit replaces it (or the current description can't be looked up). It starts
// loading alongside the current-description lookup rather than after it, so
// the article arrives a round trip sooner; an approved edit (rare) then
// leaves the loaded file unused.
export const originalFile = (topic: TopicResult, current: CurrentResult) => {
  if (!AsyncResult.isSuccess(topic) || topic.value.article === null) return undefined
  if (AsyncResult.isSuccess(current) && current.value.body !== null) return undefined
  const { asset, hash } = topic.value.article
  return { asset, hash }
}

export const TopicPageNoDeps = Html.component({
  name: "TopicPage",
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Struct({}),
  message: TopicPageMessage,
  queries: {
    topic: { query: TopicDetail, args: ({ props }) => ({ params: { identity: props.id } }) },
    taxonomy: { query: Taxonomy, args: () => ({}) },
    current: {
      query: CurrentDescription,
      args: ({ queries }) =>
        AsyncResult.isSuccess(queries.topic) && queries.topic.value.article !== null
          ? { params: { topic: queries.topic.value.topic.id } }
          : undefined
    },
    body: { query: ArticleBody, args: ({ queries }) => originalFile(queries.topic, queries.current) }
  }
}).make({
  init: () => ({}),
  update: ($, message) =>
    TopicPageMessage.match(message, {
      ClickedTryAgain: () => $.run(RetryTopicDetail.make({ identity: $.props.id }).pipe(Command.asNoop)),
      ClickedTryAgainArticle: () => {
        const file = originalFile($.queries.topic, $.queries.current)
        return file === undefined ? $.model : $.run(RetryArticleBody.make(file).pipe(Command.asNoop))
      }
    }),
  // Hold the navigation's announcement and focus until the topic is in, so
  // a screen reader hears the topic's title rather than a loading title.
  subscriptions: ({ queries }) => [AsyncResult.isInitial(queries.topic) && Router.unsettled],
  head: ({ queries }) => [
    Head.title(
      AsyncResult.isSuccess(queries.topic)
        ? queries.topic.value.topic.title
        : isMissing(queries.topic)
        ? "Topic not found"
        : "Topic"
    )
  ],
  view: (h) => {
    const crumbs = ({ topic }: Detail, taxonomy: TaxonomyData | undefined) => {
      const category = taxonomy?.categories.find((c) => c.slug === topic.category)
      const sub = category?.subcategories.find((s) => s.slug === topic.subcategory)
      return h.nav.attr("aria-label", "Breadcrumb").children(
        h.ol.class("archive-links").children(
          h.li(h.a.class("archive-chip").attr("href", AppRoute.Archive.href()).children("Archive")),
          h.li(
            h.a.class("archive-chip").attr("href", AppRoute.ArchiveCategory.href({ params: { category: topic.category } }))
              .children(category?.name ?? topic.category)
          ),
          h.li(
            h.a.class("archive-chip").attr(
              "href",
              AppRoute.ArchiveSubcategory.href({ params: { category: topic.category, subcategory: topic.subcategory } })
            ).children(sub?.label ?? topic.subcategory)
          )
        )
      )
    }

    const page = (detail: Detail) => {
      const { topic, relationships, article } = detail
      const taxonomy = AsyncResult.isSuccess(h.queries.taxonomy) ? h.queries.taxonomy.value : undefined
      const current = h.queries.current
      const body = article === null
        ? {
          settled: true,
          view: topic.id === vipassanaId
            ? h.div(DraftView(h, "D3"), ProvenanceNote(h, "D3"))
            : h.p.class("lede").children("This topic has its own record in the archive. Its article is still to be written.")
        }
        : AsyncResult.isInitial(current)
        // The original summary and the skeleton, in the same shape as the
        // original article loading below, so the page doesn't move between
        // the two (an approved edit's summary replaces the words, rarely).
        ? { settled: false, view: h.div(h.p.class("lede").children(article.summary), ArticleSkeleton(h)) }
        : AsyncResult.isSuccess(current) && current.value.body !== null
        ? {
          settled: true,
          view: h.div(
            h.p.class("lede").children(current.value.body.summary),
            ArticleView(h, current.value.body),
            h.p.class("muted").children(
              "This text is an edit the community proposed, approved because it calibrated higher than the text before it."
            )
          )
        }
        // The original article, also when the current one can't be looked up.
        : {
          settled: articleSettled(h.queries.body),
          view: h.div(
            h.p.class("lede").children(article.summary),
            articleBodyView(h, h.queries.body, TopicPageMessage.ClickedTryAgainArticle())
          )
        }
      return h.section.class("archive archive-reading").children(
        crumbs(detail, taxonomy),
        h.h1(topic.title),
        body.view,
        // Held back until the article is in (or has failed), so the article
        // arriving never pushes them down the page.
        body.settled && h.p.class("archive-links").children(
          h.a.class("archive-chip").attr("href", AppRoute.Threads.href({ search: { about: topic.id, page: 1 } }))
            .children("Talk about this topic in Threads"),
          article !== null &&
            h.a.class("archive-chip").attr("href", AppRoute.EditorArticle.href({ params: { id: topic.id } }))
              .children("Suggest an edit")
        ),
        body.settled && LazyCalibrationHistogram(h, {
          key: calibrationsKey({ kind: "topic", ref: topic.id }, topic.title),
          props: { item: { kind: "topic", ref: topic.id }, title: topic.title },
          fallback: calibrationsFallback(h)
        }),
        body.settled && h.details.class("archive-details").children(
          h.summary("Topic details"),
          h.dl(
            h.dt("Catalog identity"),
            h.dd(topic.id),
            h.dt("Category"),
            h.dd(`${topic.category} / ${topic.subcategory}`),
            h.dt("Also known as"),
            h.dd(topic.aliases.length > 0 ? topic.aliases.join(", ") : "No other names recorded")
          )
        ),
        body.settled && relationships.length > 0 && h.nav.class("archive-related").attr("aria-labelledby", "related-title").children(
          h.h2.id("related-title").children("Related topics"),
          h.ul(
            relationships.map((edge) =>
              h.li.key(`${edge.direction}-${edge.predicate}-${edge.topic.id}`).children(
                h.a.attr("href", AppRoute.ArchiveTopic.href({ params: { id: edge.topic.id } })).children(edge.topic.title),
                h.span.class("muted").children(` (${relation(edge.direction, edge.predicate)})`)
              )
            )
          )
        )
      )
    }

    return AsyncResult.match(h.queries.topic, {
      // The page's shape while the topic loads: a row where the breadcrumb
      // goes, the title, and the article's skeleton.
      onInitial: () =>
        h.section.class("archive archive-reading").children(
          h.div.class("archive-crumbs-placeholder").attr("aria-hidden", "true"),
          h.h1("Topic"),
          h.p.class("muted").attr("role", "status").children("Loading the topic…"),
          h.div.class("article-skeleton is-quiet").attr("aria-hidden", "true")
        ),
      onFailure: ({ waiting }) => {
        const missing = isMissing(h.queries.topic)
        return h.section.class("archive archive-reading").children(
          h.h1(missing ? "Topic not found" : "Topic"),
          missing
            ? h.p.attr("role", "alert").children("That topic isn't in the archive. You can search for it on the archive page.")
            : h.div.attr("role", "alert").children(
              h.p(waiting ? "Trying again…" : "The topic couldn't be loaded. Check your connection, then try again."),
              h.button.class("archive-button").attr("type", "button")
                .on("click", TopicPageMessage.ClickedTryAgain())
                .children("Try again")
            ),
          h.p(h.a.class("archive-chip").attr("href", AppRoute.Archive.href()).children("Go to the archive"))
        )
      },
      onSuccess: ({ value }) => page(value)
    })
  }
})

export const TopicPage = TopicPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      Layer.mergeAll(TopicDetail.layer, RetryTopicDetail.layer, Taxonomy.layer).pipe(Layer.provide(CatalogClient.layer)),
      Layer.mergeAll(ArticleBody.layer, RetryArticleBody.layer).pipe(Layer.provide(ArticleFiles.layer)),
      CurrentDescription.layer.pipe(Layer.provide(DescriptionsClient.layer))
    )
  )
)
