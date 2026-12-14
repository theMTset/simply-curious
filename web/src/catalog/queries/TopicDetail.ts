import { Effect, Schema } from "effect"
import { Command, UiHttpApi } from "effect/ui"
import { CatalogApi } from "#domain/Catalog"
import { CatalogClient } from "../services/CatalogClient.ts"

// A topic with its related topics and its article, if it has one.
// The catalog only changes with a deploy, so it stays fresh for the visit.
export class TopicDetail extends UiHttpApi.QueryService<TopicDetail>()("catalog/TopicDetail", {
  api: CatalogApi,
  client: CatalogClient,
  group: "catalog",
  endpoint: "get",
  staleTime: "1 hour"
}) {}

// Asks for a topic again after it failed.
export class RetryTopicDetail extends Command.Service<RetryTopicDetail>()("catalog/RetryTopicDetail", {
  args: { identity: Schema.String },
  invalidates: ({ identity }) => [TopicDetail.entry({ params: { identity } })]
}) {
  static readonly layer = this.toLayer(() => Effect.void)
}
