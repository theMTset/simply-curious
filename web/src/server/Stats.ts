// The shared calibration data on the Worker: the HTTP side of
// calibration/stats.ts. Public, and only aggregate counts (plus readings
// members chose to make public).
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { defaultStatsFilters } from "#domain/CalibrationStats"
import { itemStats } from "./calibration/stats.ts"
import { Env } from "./Env.ts"

export const StatsHandlers = HttpApiBuilder.group(
  Api,
  "stats",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    return handlers.handle("itemStats", ({ params, query }) =>
      itemStats(params.kind, params.ref, {
        calibrators: query.calibrators ?? defaultStatsFilters.calibrators,
        tagged: query.tagged ?? defaultStatsFilters.tagged,
        version: query.version ?? defaultStatsFilters.version
      }).pipe(Effect.provideService(Env, env)))
  })
)
