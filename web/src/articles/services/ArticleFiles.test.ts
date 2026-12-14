import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { ServerHttpClient } from "#testing/ServerHttpClient"
import { ArticleFiles } from "./ArticleFiles.ts"

const awe = {
  asset: "/article-data/eb87fb92-b21c-46a8-910c-0171e7edd66a.6e827bdf7f03254de1448dc47bf11fbda24f4127552e0aba385caeb7a669bbc2.json",
  hash: "6e827bdf7f03254de1448dc47bf11fbda24f4127552e0aba385caeb7a669bbc2"
}

// Answers every request with the same body, as the asset host's single-page
// fallback answers a missing file with index.html.
const answering = (body: string, status = 200) =>
  Layer.succeed(HttpClient.HttpClient)(
    HttpClient.make((request) => Effect.succeed(HttpClientResponse.fromWeb(request, new Response(body, { status }))))
      .pipe(HttpClient.mapRequestInput(HttpClientRequest.prependUrl("http://sc.test")))
  )

const provide = (layer: Layer.Layer<HttpClient.HttpClient>) =>
  Effect.provide(ArticleFiles.layer.pipe(Layer.provide(layer)))

const read = (file = awe) =>
  Effect.gen(function*() {
    const files = yield* ArticleFiles
    return yield* files.get(file)
  })
const reasonFor = (file = awe) => read(file).pipe(Effect.flip, Effect.map((error) => error.reason))

describe("ArticleFiles", () => {
  it.effect("reads a body whose fingerprint matches", () =>
    Effect.gen(function*() {
      const article = yield* read()
      assert.strictEqual(article.title, "Awe")
      assert.isAbove(article.blocks.length, 3)
    }).pipe(provide(ServerHttpClient)))

  it.effect("refuses a body under the wrong hash", () =>
    Effect.gen(function*() {
      assert.strictEqual(yield* reasonFor({ ...awe, hash: "0".repeat(64) }), "Mismatch")
    }).pipe(provide(ServerHttpClient)))

  it.effect("calls a missing file a network failure", () =>
    Effect.gen(function*() {
      assert.strictEqual(yield* reasonFor({ ...awe, asset: "/article-data/nothing.json" }), "Network")
    }).pipe(provide(ServerHttpClient)))

  it.effect("refuses the page the host serves in place of a missing file", () =>
    Effect.gen(function*() {
      assert.strictEqual(yield* reasonFor(), "Network")
    }).pipe(provide(answering("<!doctype html><title>Simply Curious</title>"))))

  it.effect("refuses JSON that isn't an article, even under its own hash", () =>
    Effect.gen(function*() {
      // {} canonicalizes to "{}", whose SHA-256 is this.
      const hash = "44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a"
      assert.strictEqual(yield* reasonFor({ asset: "/x.json", hash }), "Mismatch")
    }).pipe(provide(answering("{}"))))
})
