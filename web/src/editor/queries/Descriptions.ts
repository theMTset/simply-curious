import { Effect, Schema } from "effect"
import { Command, Query, UiHttpApi } from "effect/ui"
import { DescriptionsApi } from "#domain/Descriptions"
import { SessionTag } from "#session/queries/Me"
import { DescriptionsClient } from "../services/DescriptionsClient.ts"

// A new proposal invalidates this tag, so the proposals list refetches.
export const DescriptionsTag = Query.Tag("descriptions")

// A topic's current description: the approved edit, or null while it's
// the original article.
export class CurrentDescription extends UiHttpApi.QueryService<CurrentDescription>()("editor/CurrentDescription", {
  api: DescriptionsApi,
  client: DescriptionsClient,
  group: "descriptions",
  endpoint: "current",
  staleTime: "1 minute",
  tags: [DescriptionsTag]
}) {}

// The signed-in person's proposals for a topic, with where each stands.
export class MyProposals extends UiHttpApi.QueryService<MyProposals>()("editor/MyProposals", {
  api: DescriptionsApi,
  client: DescriptionsClient,
  group: "descriptions",
  endpoint: "mine",
  staleTime: "30 seconds",
  tags: [DescriptionsTag, SessionTag]
}) {}

export class ProposeDescription extends UiHttpApi.CommandService<ProposeDescription>()("editor/ProposeDescription", {
  api: DescriptionsApi,
  client: DescriptionsClient,
  group: "descriptions",
  endpoint: "propose",
  invalidates: () => [DescriptionsTag]
}) {}

// Asks for a topic's current description again after it failed.
export class RetryCurrentDescription extends Command.Service<RetryCurrentDescription>()("editor/RetryCurrentDescription", {
  args: { topic: Schema.String },
  invalidates: ({ topic }) => [CurrentDescription.entry({ params: { topic } })]
}) {
  static readonly layer = this.toLayer(() => Effect.void)
}
