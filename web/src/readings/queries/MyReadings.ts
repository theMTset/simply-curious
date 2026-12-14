import { Effect } from "effect"
import { Command, Query, UiHttpApi } from "effect/ui"
import { ReadingsApi } from "#domain/Reading"
import { SessionTag } from "#session/queries/Me"
import { ReadingsClient } from "../services/ReadingsClient.ts"

// A finished reading invalidates this tag, so saved readings refetch.
export const ReadingsTag = Query.Tag("readings")

// The signed-in reader's finished readings, newest first.
export class MyReadings extends UiHttpApi.QueryService<MyReadings>()("readings/MyReadings", {
  api: ReadingsApi,
  client: ReadingsClient,
  group: "readings",
  endpoint: "mine",
  staleTime: "1 minute",
  tags: [ReadingsTag, SessionTag]
}) {}

// After a reading finishes: refetch the saved readings and the header's count.
export class RefreshReadings extends Command.Service<RefreshReadings>()("readings/RefreshReadings", {
  invalidates: () => [ReadingsTag, SessionTag]
}) {
  static readonly layer = this.toLayer(() => Effect.void)
}
