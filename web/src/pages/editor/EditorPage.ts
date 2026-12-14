// The topic editor: propose an edit of an archive article. /editor explains
// it; /editor/:id loads the article's current description (the approved
// edit, or the original), its editor, and the signed-in person's proposals.
// Loaded on demand, with the article renderer for the preview.
import "./Editor.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { ArticleBody, RetryArticleBody } from "#articles/queries/ArticleBody"
import { ArticleFiles } from "#articles/services/ArticleFiles"
import { RetryTopicDetail, TopicDetail } from "#catalog/queries/TopicDetail"
import { CatalogClient } from "#catalog/services/CatalogClient"
import { ArticleEditor } from "#editor/components/ArticleEditor"
import { ProposalList } from "#editor/components/ProposalList"
import { CurrentDescription, MyProposals, RetryCurrentDescription } from "#editor/queries/Descriptions"
import { DescriptionsClient } from "#editor/services/DescriptionsClient"
import { Session } from "#session/components/Session"
import { AppRoute } from "#routes"

export const EditorRoute = AppRoute.subset(["Editor", "EditorArticle"])
export type EditorRoute = typeof EditorRoute.Type

export const EditorPageMessage = UiSchema.TaggedEnum({ ClickedTryAgain: {} })

const articleId = (route: EditorRoute) => (route._tag === "EditorArticle" ? route.params.id : undefined)

export const EditorPageNoDeps = Html.component({
  name: "EditorPage",
  props: Schema.Struct({ route: EditorRoute }),
  model: Schema.Struct({}),
  message: EditorPageMessage,
  reads: { session: Session },
  queries: {
    topic: {
      query: TopicDetail,
      args: ({ props }) => {
        const id = articleId(props.route)
        return id === undefined ? undefined : { params: { identity: id } }
      }
    },
    body: {
      query: ArticleBody,
      args: ({ queries }) =>
        AsyncResult.isSuccess(queries.topic) && queries.topic.value.article !== null
          ? { asset: queries.topic.value.article.asset, hash: queries.topic.value.article.hash }
          : undefined
    },
    current: {
      query: CurrentDescription,
      args: ({ queries }) =>
        AsyncResult.isSuccess(queries.topic) && queries.topic.value.article !== null
          ? { params: { topic: queries.topic.value.topic.id } }
          : undefined
    },
    proposals: {
      query: MyProposals,
      args: ({ queries, reads }) =>
        reads.session._tag === "SignedIn" && AsyncResult.isSuccess(queries.topic) && queries.topic.value.article !== null
          ? { params: { topic: queries.topic.value.topic.id } }
          : undefined
    }
  }
}).make({
  init: () => ({}),
  update: ($, message) =>
    EditorPageMessage.match(message, {
      ClickedTryAgain: () => {
        const id = articleId($.props.route)
        const topic = $.queries.topic
        if (AsyncResult.isSuccess(topic) && topic.value.article !== null) {
          return $.run(
            RetryArticleBody.make({ asset: topic.value.article.asset, hash: topic.value.article.hash }).pipe(Command.asNoop),
            RetryCurrentDescription.make({ topic: topic.value.topic.id }).pipe(Command.asNoop)
          )
        }
        return id === undefined ? $.model : $.run(RetryTopicDetail.make({ identity: id }).pipe(Command.asNoop))
      }
    }),
  subscriptions: ({ props, queries }) => [
    props.route._tag === "EditorArticle" &&
    (AsyncResult.isInitial(queries.topic) || AsyncResult.isInitial(queries.body) || AsyncResult.isInitial(queries.current)) &&
    !AsyncResult.isFailure(queries.topic) && Router.unsettled
  ],
  head: ({ props, queries }) => [
    Head.title(
      props.route._tag === "Editor"
        ? "Topic editor"
        : AsyncResult.isSuccess(queries.topic)
        ? `Editing ${queries.topic.value.topic.title}`
        : Option.exists(AsyncResult.error(queries.topic), (e) => e._tag === "TopicNotFound")
        ? "Article not found"
        : "Topic editor"
    )
  ],
  view: (h) => {
    const route = h.props.route
    if (route._tag === "Editor") {
      return h.section.class("page editor-page").children(
        h.h1("Topic editor"),
        h.p.class("lede").children(
          "Propose a better version of any archive article: its summary, its words, link targets, image descriptions and captions. Real calibration sessions read each proposal blind, and an edit that calibrates higher than the current text becomes the article's text."
        ),
        h.p(
          "Open an article in the ",
          h.a.attr("href", AppRoute.Archive.href()).children("archive"),
          " and choose “Suggest an edit” to begin. Drafts stay in your browser; proposing needs sign-in."
        )
      )
    }
    const id = route.params.id
    const backToTopic = h.p.class("editor-back").children(
      h.a.attr("href", AppRoute.ArchiveTopic.href({ params: { id } })).children("Return to the article")
    )
    const failed = (message: string) =>
      h.section.class("page editor-page").children(
        backToTopic,
        h.h1("Topic editor"),
        h.div.attr("role", "alert").children(
          h.p(message),
          h.button.class("button").attr("type", "button").on("click", EditorPageMessage.ClickedTryAgain()).children("Try again")
        )
      )
    const loading = (title: string) =>
      h.section.class("page editor-page").children(
        backToTopic,
        h.h1(title),
        h.p.class("muted").attr("role", "status").children("Loading the article…")
      )
    const topic = h.queries.topic
    if (AsyncResult.isInitial(topic)) return loading("Topic editor")
    if (AsyncResult.isFailure(topic)) {
      return Option.exists(AsyncResult.error(topic), (e) => e._tag === "TopicNotFound")
        ? h.section.class("page editor-page").children(
          h.h1("Article not found"),
          h.p("That address doesn't name an archive topic. The archive has every article you can edit."),
          h.p(h.a.attr("href", AppRoute.Archive.href()).children("Browse the archive"))
        )
        : failed("The article couldn't be loaded. Check your connection, then try again.")
    }
    const { article, topic: record } = topic.value
    if (article === null) {
      return h.section.class("page editor-page").children(
        backToTopic,
        h.h1(record.title),
        h.p("This topic has its record in the archive, and its article is still to be written, so there's nothing to edit yet.")
      )
    }
    const current = h.queries.current
    if (AsyncResult.isInitial(current)) return loading(`Editing ${record.title}`)
    if (AsyncResult.isFailure(current)) return failed("The article couldn't be loaded. Check your connection, then try again.")
    const signedIn = h.reads.session._tag === "SignedIn"
    const proposals = h.queries.proposals
    return AsyncResult.match(h.queries.body, {
      onInitial: () => loading(`Editing ${record.title}`),
      onFailure: () => failed("The article couldn't be loaded. Check your connection, then try again."),
      onSuccess: ({ value }) =>
        h.section.class("page editor-page").children(
          backToTopic,
          h.h1(`Editing ${record.title}`),
          h.p.class("lede").children(
            current.value.body === null
              ? "You're editing the article as first written. Propose your edit to have it calibrated; save a draft to keep work in progress in this browser."
              : "You're editing the article's current text, an edit the community's calibrations approved. Propose your edit to have it calibrated; save a draft to keep work in progress in this browser."
          ),
          ArticleEditor(h, {
            key: `${article.hash}:${current.value.body === null ? "original" : JSON.stringify(current.value.body).length}`,
            props: { article: value, hash: article.hash, current: current.value.body, signedIn }
          }),
          signedIn && AsyncResult.isSuccess(proposals) && ProposalList(h, proposals.value.proposals)
        )
    })
  }
})

export const EditorPage = EditorPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      TopicDetail.layer.pipe(Layer.provide(CatalogClient.layer)),
      Layer.mergeAll(CurrentDescription.layer, MyProposals.layer).pipe(Layer.provide(DescriptionsClient.layer)),
      RetryCurrentDescription.layer,
      RetryTopicDetail.layer,
      Layer.mergeAll(ArticleBody.layer, RetryArticleBody.layer).pipe(Layer.provide(ArticleFiles.layer))
    )
  )
)
