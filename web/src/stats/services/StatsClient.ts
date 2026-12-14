import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { StatsApi } from "#domain/CalibrationStats"

// The typed client for the shared calibration stats.
export class StatsClient extends Context.Service<StatsClient, HttpApiClient.ForApi<typeof StatsApi>>()(
  "stats/StatsClient"
) {
  static readonly layer = Layer.effect(StatsClient, HttpApiClient.make(StatsApi))
}
