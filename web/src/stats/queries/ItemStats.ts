import { Effect, Schema } from "effect"
import { Command, UiHttpApi } from "effect/ui"
import { StatsApi, StatsFilters } from "#domain/CalibrationStats"
import { StatsClient } from "../services/StatsClient.ts"

// An item's shared calibration stats under the chosen filters. New readings
// arrive as people calibrate, so a visit refetches after a minute.
export class ItemStats extends UiHttpApi.QueryService<ItemStats>()("stats/ItemStats", {
  api: StatsApi,
  client: StatsClient,
  group: "stats",
  endpoint: "itemStats",
  staleTime: "1 minute"
}) {}

// Asks for an item's stats again after they failed.
export class RetryItemStats extends Command.Service<RetryItemStats>()("stats/RetryItemStats", {
  args: { kind: Schema.String, ref: Schema.String, filters: StatsFilters },
  invalidates: ({ kind, ref, filters }) => [ItemStats.entry({ params: { kind, ref }, query: filters })]
}) {
  static readonly layer = this.toLayer(() => Effect.void)
}
