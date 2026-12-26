// The real ArticleBody and RetryArticleBody over HTTP, drawn with
// articleBodyView as TopicPage and FeaturePage draw them: Try again after a
// dropped connection loads the body. (The pages' scene tests check that
// their Try again issues RetryArticleBody for the right file.)
import { describe, it } from "@effect/vitest"
import { Effect, Layer, Schema } from "effect"
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { TestHost } from "effect/ui/testing"
import { canonicalJson, fingerprint } from "#domain/Article"
import { ArticleBody, RetryArticleBody } from "../queries/ArticleBody.ts"
import { ArticleFile, ArticleFiles } from "../services/ArticleFiles.ts"
import { articleBodyView } from "./ArticleReader.ts"

const article = {
  id: "awe",
  slug: "awe",
  title: "Awe",
  summary: "Wonder.",
  category: "inner-world",
  subcategory: "emotions",
  aliases: "[]",
  kind: "ordinary",
  blocks: [{ kind: "heading", level: 2, children: [{ kind: "text", text: "Looking again" }] }]
}

// Fails the first request, as a dropped connection does, then serves the body.
const FlakyFiles = Layer.sync(HttpClient.HttpClient, () => {
  let calls = 0
  return HttpClient.make((request) =>
    Effect.suspend(() =>
      calls++ === 0
        ? Effect.fail(new HttpClientError.HttpClientError({ reason: new HttpClientError.TransportError({ request }) }))
        : Effect.succeed(HttpClientResponse.fromWeb(request, new Response(canonicalJson(article))))
    )
  )
})

const Message = UiSchema.TaggedEnum({ ClickedTryAgain: {} })

// A page in miniature: it owns the body query, as the real pages do.
const Reader = Html.component({
  name: "ArticleReaderHarness",
  props: Schema.Struct({ file: ArticleFile }),
  model: Schema.Struct({}),
  message: Message,
  queries: { body: { query: ArticleBody, args: ({ props }) => props.file } }
}).make({
  init: () => ({}),
  update: ($) => $.run(RetryArticleBody.make($.props.file).pipe(Command.asNoop)),
  view: (h) => articleBodyView(h, h.queries.body, Message.ClickedTryAgain())
}).pipe(
  Component.provide(Layer.mergeAll(ArticleBody.layer, RetryArticleBody.layer).pipe(Layer.provide(ArticleFiles.layer)))
)

describe("articleBodyView over HTTP", () => {
  it.effect("loads the body when the reader tries again after a failure", () =>
    Effect.gen(function*() {
      const hash = yield* fingerprint(article)
      const play = yield* HtmlPlay.make(Reader, { file: { asset: "http://sc.test/awe.json", hash } })
      yield* play.expect(HtmlLocator.role("button", { name: "Try again" })).toExist()
      yield* play.click(HtmlLocator.role("button", { name: "Try again" }))
      yield* play.expect(HtmlLocator.role("heading", { name: "Looking again", level: 2 })).toExist()
      yield* play.expect(HtmlLocator.role("alert")).toBeAbsent()
    }).pipe(Effect.provide(FlakyFiles.pipe(Layer.provideMerge(TestHost.layer())))))
})
