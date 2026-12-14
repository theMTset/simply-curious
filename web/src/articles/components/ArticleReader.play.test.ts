import { describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http"
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing"
import { TestHost } from "effect/ui/testing"
import { canonicalJson, fingerprint } from "#domain/Article"
import { ArticleReader } from "./ArticleReader.ts"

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

describe("ArticleReader mounted", () => {
  it.effect("loads the body when the reader tries again after a failure", () =>
    Effect.gen(function*() {
      const hash = yield* fingerprint(article)
      const play = yield* HtmlPlay.make(ArticleReader, { file: { asset: "http://sc.test/awe.json", hash } })
      yield* play.expect(HtmlLocator.role("button", { name: "Try again" })).toExist()
      yield* play.click(HtmlLocator.role("button", { name: "Try again" }))
      yield* play.expect(HtmlLocator.role("heading", { name: "Looking again", level: 2 })).toExist()
    }).pipe(Effect.provide(Layer.mergeAll(FlakyFiles).pipe(Layer.provideMerge(TestHost.layer())))))
})
