import { Context, Effect, Layer, Schema } from "effect"
import { HttpClient } from "effect/http"
import { Article, fingerprint } from "#domain/Article"

// Why a body couldn't be read: the request failed or timed out, or what came
// back isn't the article the catalog named (wrong hash or not an article).
export class ArticleUnavailable extends Schema.TaggedError<ArticleUnavailable>()("ArticleUnavailable", {
  reason: Schema.Literals(["Network", "Mismatch"])
}) {}

export const ArticleFile = Schema.Struct({ asset: Schema.String, hash: Schema.String })
export type ArticleFile = typeof ArticleFile.Type

// Reads article bodies, the static files the catalog names. A body is
// accepted only when its fingerprint matches the hash in the catalog.
export class ArticleFiles extends Context.Service<ArticleFiles, {
  readonly get: (file: ArticleFile) => Effect.Effect<Article, ArticleUnavailable>
}>()("articles/ArticleFiles") {
  static readonly layer = Layer.effect(
    ArticleFiles,
    Effect.gen(function*() {
      const client = HttpClient.filterStatusOk(yield* HttpClient.HttpClient)
      return {
        get: ({ asset, hash }) =>
          Effect.gen(function*() {
            const raw = yield* client.get(asset).pipe(
              Effect.flatMap((response) => response.json),
              Effect.timeout("20 seconds"),
              Effect.mapError(() => new ArticleUnavailable({ reason: "Network" }))
            )
            const mismatch = new ArticleUnavailable({ reason: "Mismatch" })
            if ((yield* fingerprint(raw)) !== hash) return yield* mismatch
            return yield* Schema.decodeUnknownEffect(Article)(raw).pipe(Effect.mapError(() => mismatch))
          })
      }
    })
  )
}
