// Loads an article's body and shows it: a status while it loads, an alert
// with a way to try again if it fails.
import "./Article.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { ArticleBody, RetryArticleBody } from "../queries/ArticleBody.ts"
import { ArticleFile, ArticleFiles } from "../services/ArticleFiles.ts"
import { ArticleView } from "./articleViews.ts"

export const ArticleReaderMessage = UiSchema.TaggedEnum({ ClickedTryAgain: {} })

export const ArticleReaderNoDeps = Html.component({
  name: "ArticleReader",
  props: Schema.Struct({ file: ArticleFile }),
  model: Schema.Struct({}),
  message: ArticleReaderMessage,
  queries: { body: { query: ArticleBody, args: ({ props }) => props.file } }
}).make({
  init: () => ({}),
  update: ($, message) =>
    ArticleReaderMessage.match(message, {
      ClickedTryAgain: () => $.run(RetryArticleBody.make($.props.file).pipe(Command.asNoop))
    }),
  view: (h) =>
    AsyncResult.match(h.queries.body, {
      onInitial: () => h.p.class("article-status muted").attr("role", "status").children("Loading the article…"),
      onFailure: ({ waiting }) =>
        h.div.class("article-status").attr("role", "alert").children(
          h.p(
            waiting
              ? "Trying again…"
              : "The article couldn't be loaded. Check your connection, then try again."
          ),
          h.button.class("archive-button").attr("type", "button")
            .on("click", ArticleReaderMessage.ClickedTryAgain())
            .children("Try again")
        ),
      onSuccess: ({ value }) => ArticleView(h, value)
    })
})

export const ArticleReader = ArticleReaderNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(ArticleBody.layer, RetryArticleBody.layer).pipe(Layer.provide(ArticleFiles.layer))
  )
)
