import { Effect, Schema } from "effect"
import { Command, UiHttpApi } from "effect/ui"
import { CatalogApi } from "#domain/Catalog"
import { CatalogClient } from "../services/CatalogClient.ts"

// Where a written article's body lives, by the article's id.
// The catalog only changes with a deploy, so it stays fresh for the visit.
export class ArticleRef extends UiHttpApi.QueryService<ArticleRef>()("catalog/ArticleRef", {
  api: CatalogApi,
  client: CatalogClient,
  group: "catalog",
  endpoint: "article",
  staleTime: "1 hour"
}) {}

// Asks for an article's reference again after it failed.
export class RetryArticleRef extends Command.Service<RetryArticleRef>()("catalog/RetryArticleRef", {
  args: { id: Schema.String },
  invalidates: ({ id }) => [ArticleRef.entry({ params: { id } })]
}) {
  static readonly layer = this.toLayer(() => Effect.void)
}
