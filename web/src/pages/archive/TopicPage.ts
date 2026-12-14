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
import { ArticleReader } from "#articles/components/ArticleReader"
import { ArticleView } from "#articles/components/articleViews"
import { DraftView, ProvenanceNote, vipassanaId } from "#articles/components/examples"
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

export const TopicPageMessage = UiSchema.TaggedEnum({ ClickedTryAgain: {} })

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
    }
  }
}).make({
  init: () => ({}),
  update: ($, message) =>
    TopicPageMessage.match(message, {
      ClickedTryAgain: () => $.run(RetryTopicDetail.make({ identity: $.props.id }).pipe(Command.asNoop))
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
      return h.section.class("archive").children(
        crumbs(detail, taxonomy),
        h.h1(topic.title),
        article !== null
          ? AsyncResult.match(h.queries.current, {
            onInitial: () => h.p.class("article-status muted").attr("role", "status").children("Loading the article…"),
            // The original article, when the current one can't be looked up.
            onFailure: () =>
              h.div(
                h.p.class("lede").children(article.summary),
                ArticleReader(h, { key: article.asset, props: { file: { asset: article.asset, hash: article.hash } } })
              ),
            onSuccess: ({ value }) =>
              value.body === null
                ? h.div(
                  h.p.class("lede").children(article.summary),
                  ArticleReader(h, { key: article.asset, props: { file: { asset: article.asset, hash: article.hash } } })
                )
                : h.div(
                  h.p.class("lede").children(value.body.summary),
                  ArticleView(h, value.body),
                  h.p.class("muted").children(
                    "This text is an edit the community proposed, approved because it calibrated higher than the text before it."
                  )
                )
          })
          : topic.id === vipassanaId
          ? h.div(DraftView(h, "D3"), ProvenanceNote(h, "D3"))
          : h.p.class("lede").children("This topic has its own record in the archive. Its article is still to be written."),
        h.p.class("archive-links").children(
          h.a.class("archive-chip").attr("href", AppRoute.Threads.href({ search: { about: topic.id, page: 1 } }))
            .children("Talk about this topic in Threads"),
          article !== null &&
            h.a.class("archive-chip").attr("href", AppRoute.EditorArticle.href({ params: { id: topic.id } }))
              .children("Suggest an edit")
        ),
        LazyCalibrationHistogram(h, {
          key: calibrationsKey({ kind: "topic", ref: topic.id }, topic.title),
          props: { item: { kind: "topic", ref: topic.id }, title: topic.title },
          fallback: calibrationsFallback(h)
        }),
        h.details.class("archive-details").children(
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
        relationships.length > 0 && h.nav.class("archive-related").attr("aria-labelledby", "related-title").children(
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
      onInitial: () =>
        h.section.class("archive").children(
          h.h1("Topic"),
          h.p.class("muted").attr("role", "status").children("Loading the topic…")
        ),
      onFailure: ({ waiting }) => {
        const missing = isMissing(h.queries.topic)
        return h.section.class("archive").children(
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
      CurrentDescription.layer.pipe(Layer.provide(DescriptionsClient.layer))
    )
  )
)
