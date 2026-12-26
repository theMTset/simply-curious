// One featured collection: a written article (loaded like a topic's), or a
// reference page with its sources. Loaded on demand (see App).
import "./Archive.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { articleBodyView, ArticleSkeleton, articleSettled } from "#articles/components/ArticleReader"
import { ExternalLink } from "#articles/components/articleViews"
import { BodyGraphGuide, DraftView, ProvenanceNote } from "#articles/components/examples"
import { SacredGeometryArticle } from "#articles/components/sacredGeometry"
import { ArticleBody, RetryArticleBody } from "#articles/queries/ArticleBody"
import { ArticleFiles } from "#articles/services/ArticleFiles"
import { ArticleRef, RetryArticleRef } from "#catalog/queries/ArticleRef"
import { CatalogClient } from "#catalog/services/CatalogClient"
import { type FeatureId, features, isFeatureId } from "#domain/featured"
import { AppRoute } from "#routes"
import { calibrationsFallback, calibrationsKey } from "#stats/components/calibrations"
import { LazyCalibrationHistogram } from "#stats/components/LazyCalibrationHistogram"
import { constituentSystems, humanDesignInventory, ontologySource, referencePages, seedSource } from "./featureContent.ts"

export const FeaturePageMessage = UiSchema.TaggedEnum({ ClickedTryAgain: {}, ClickedTryAgainArticle: {} })

// The article file a written feature loads, once the catalog has named it.
const fileOf = (ref: AsyncResult.AsyncResult<{ readonly asset: string; readonly hash: string }, unknown>) =>
  AsyncResult.isSuccess(ref) ? { asset: ref.value.asset, hash: ref.value.hash } : undefined

const articleIdOf = (feature: string) => isFeatureId(feature) ? features[feature].articleId : undefined

const titleOf = (feature: string) => isFeatureId(feature) ? features[feature].title : "Featured article not found"

export const FeaturePageNoDeps = Html.component({
  name: "FeaturePage",
  props: Schema.Struct({ feature: Schema.String }),
  model: Schema.Struct({}),
  message: FeaturePageMessage,
  queries: {
    article: {
      query: ArticleRef,
      args: ({ props }) => {
        const id = articleIdOf(props.feature)
        return id === undefined ? undefined : { params: { id } }
      }
    },
    body: { query: ArticleBody, args: ({ queries }) => fileOf(queries.article) }
  }
}).make({
  init: () => ({}),
  update: ($, message) =>
    FeaturePageMessage.match(message, {
      ClickedTryAgain: () => {
        const id = articleIdOf($.props.feature)
        return id === undefined ? $.model : $.run(RetryArticleRef.make({ id }).pipe(Command.asNoop))
      },
      ClickedTryAgainArticle: () => {
        const file = fileOf($.queries.article)
        return file === undefined ? $.model : $.run(RetryArticleBody.make(file).pipe(Command.asNoop))
      }
    }),
  head: ({ props }) => [Head.title(titleOf(props.feature))],
  view: (h) => {
    const backLink = h.nav.attr("aria-label", "Archive").children(
      h.ul.class("archive-links").children(
        h.li(h.a.class("archive-chip").attr("href", AppRoute.ArchiveFeatured.href()).children("All featured articles"))
      )
    )
    const featureLink = (id: FeatureId, label: string) =>
      h.a.class("archive-chip").attr("href", AppRoute.ArchiveFeature.href({ params: { feature: id } })).children(label)

    const written = (id: FeatureId) =>
      h.div(
        h.p.class("lede").children(features[id].summary),
        AsyncResult.match(h.queries.article, {
          onInitial: () => ArticleSkeleton(h),
          onFailure: ({ waiting }) =>
            h.div.class("article-status").attr("role", "alert").children(
              h.p(waiting ? "Trying again…" : "The article couldn't be loaded. Check your connection, then try again."),
              h.button.class("archive-button").attr("type", "button")
                .on("click", FeaturePageMessage.ClickedTryAgain())
                .children("Try again")
            ),
          onSuccess: () => articleBodyView(h, h.queries.body, FeaturePageMessage.ClickedTryAgainArticle())
        })
      )

    const humanDesignInventoryView = () =>
      h.div(
        BodyGraphGuide(h),
        h.h2("Constituent systems"),
        h.nav.attr("aria-label", "Human Design constituent systems").children(
          h.ul.class("archive-links").children(
            constituentSystems.map((item) =>
              h.li.key(item.name).children(h.a.class("archive-chip").attr("href", item.href).children(item.name))
            )
          )
        ),
        h.h2("Two source classifications"),
        h.p(
          "Jovian Archive’s four-Type scheme groups Manifesting Generators within Generators, alongside Projectors, Manifestors and Reflectors. The older seed plan separately lists five Type entries. The inventory below keeps that plan exactly; the two classifications are attributed rather than combined."
        ),
        h.h2("Recovered planning inventory"),
        h.p.class("lede").children(
          "The older ontology places Human Design in Systems → Symbolic Systems. Gates and components belong in Ideas → Structures with part_of links; Generator is an Inner World → Archetypes example. inspired_by names the I Ching relationship. These are historical planning distinctions, not imported archive records."
        ),
        h.p(
          ExternalLink(h, seedSource, "Seed-content inventory (a43040)"),
          " · ",
          ExternalLink(h, ontologySource, "Taxonomy and ontology specification (a43040)")
        ),
        (["System", "Types", "Authorities", "Structures and definition"] as const).map((group) =>
          h.section.key(group).attr("aria-labelledby", `hd-${group.replaceAll(" ", "-")}`).children(
            h.h3.id(`hd-${group.replaceAll(" ", "-")}`).children(group),
            h.ul.class("archive-grid").children(
              humanDesignInventory.filter((item) => item.group === group).map((item) =>
                h.li.key(item.id).class("archive-card").children(
                  h.h4.class("archive-card-title").children(item.name),
                  h.p("A proposed seed entry; this overview doesn't include a full article for it."),
                  h.p(
                    h.a.attr("href", AppRoute.ArchiveTopic.href({ params: { id: item.id } })).children("Its catalog record")
                  )
                )
              )
            )
          )
        )
      )

    const reference = (id: Exclude<FeatureId, "chakra-system" | "sacred-geometry" | "i-ching" | "mobius">) => {
      const page = referencePages[id]
      const humanDesign = id === "human-design"
      return h.div(
        humanDesign ? DraftView(h, "D1") : h.p.class("lede").children(page.introduction),
        h.section.attr("aria-labelledby", "references-title").children(
          h.h2.id("references-title").children("Primary references"),
          h.ul(page.sources.map((source) => h.li.key(source.url).children(ExternalLink(h, source.url, source.label))))
        ),
        humanDesign ? ProvenanceNote(h, "D1") : h.p.class("archive-card-meta").children(page.provenance),
        humanDesign && humanDesignInventoryView(),
        (id === "astrology" || id === "kabbalah") &&
          h.p(featureLink("human-design", "Related: the Human Design overview and inventory")),
        (id === "hawkins" || id === "muscle-testing") &&
          h.aside.class("archive-notice").attr("aria-label", "Try it yourself").children(
            h.p(
              "Ready to try it? ",
              h.a.attr("href", AppRoute.Practice.href()).children("Start a practice session"),
              ": each blind reading sits beside Hawkins' published level when the session ends."
            )
          )
      )
    }

    const feature = h.props.feature
    if (!isFeatureId(feature)) {
      return h.section.class("archive").children(
        h.h1("Featured article not found"),
        h.p.class("lede").children("That isn't one of the featured articles. They're all listed on the featured page."),
        backLink
      )
    }
    // Every page here but the two about method (Hawkins, Muscle Testing)
    // shows its community calibrations.
    const topicId = features[feature].topicId
    const item = topicId === undefined ? null : { kind: "topic", ref: topicId }
    // A written article's calibrations wait until the article is in (or its
    // file or record failed), so the article never pushes them down.
    const isWritten = feature === "chakra-system"
    const settled = !isWritten || AsyncResult.isFailure(h.queries.article) || articleSettled(h.queries.body)
    const calibrations = settled && feature !== "hawkins" && feature !== "muscle-testing" &&
      LazyCalibrationHistogram(h, {
        key: calibrationsKey(item, features[feature].title),
        props: { item, title: features[feature].title },
        fallback: calibrationsFallback(h)
      })
    return h.section.class("archive").children(
      backLink,
      h.p.class("eyebrow").children(
        features[feature].articleId === undefined && feature !== "sacred-geometry" ? "Featured reference" : "Featured article"
      ),
      h.h1(features[feature].title),
      isWritten
        ? written(feature)
        : feature === "sacred-geometry"
        ? SacredGeometryArticle(h)
        // App draws these two with their own pages; never reached.
        : feature === "i-ching" || feature === "mobius"
        ? null
        : reference(feature),
      calibrations
    )
  }
})

export const FeaturePage = FeaturePageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      Layer.mergeAll(ArticleRef.layer, RetryArticleRef.layer).pipe(Layer.provide(CatalogClient.layer)),
      Layer.mergeAll(ArticleBody.layer, RetryArticleBody.layer).pipe(Layer.provide(ArticleFiles.layer))
    )
  )
)
