// The shared calibration data on the Worker: the HTTP side of
// calibration/stats.ts. Public, and only aggregate counts (plus readings
// members chose to make public).
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { defaultStatsFilters } from "#domain/CalibrationStats"
import { itemStats } from "./calibration/stats.ts"
import { OFFICIAL, REVEALED_NOW } from "./calibration/rules.ts"
import { Env, first } from "./Env.ts"

export const StatsHandlers = HttpApiBuilder.group(
  Api,
  "stats",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    return handlers.handle("participation", () =>
      first<{ signups: number; testers: number }>(
        `SELECT (SELECT COUNT(*) FROM users) AS signups, COUNT(DISTINCT r.user_id) AS testers
         FROM readings r LEFT JOIN calibration_sessions cs ON cs.id = r.session_id
         WHERE r.done=1 AND r.item_kind <> 'member' AND ${OFFICIAL} AND ${REVEALED_NOW}`
      ).pipe(Effect.map(row => row ?? {signups:0,testers:0}), Effect.provideService(Env,env))
    ).handle("itemStats", ({ params, query }) =>
      itemStats(params.kind, params.ref, {
        calibrators: query.calibrators ?? defaultStatsFilters.calibrators,
        tagged: query.tagged ?? defaultStatsFilters.tagged,
        version: query.version ?? defaultStatsFilters.version
      }).pipe(Effect.provideService(Env, env)))
  })
)
