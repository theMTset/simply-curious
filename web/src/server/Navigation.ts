// Navigation runs on the Worker: the HTTP side of navigation mode
// (calibration/navigation.ts). The candidates and the issue stay here and in
// D1: until a run finds its article, the browser gets only the run's id,
// steps and sealed envelopes, and the issue is never sent back. Only the
// member's own dashboard lists a kept issue (server/Account.ts).
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { Forbidden } from "#domain/Auth"
import { SESSIONS_PER_IP_HOUR } from "#domain/Reading"
import { fromOwnOrigin, optionalUser } from "./Auth.ts"
import { answerNavigation, columnPicture, endNavigation, openNavigation } from "./calibration/navigation.ts"
import { Env } from "./Env.ts"
import { tooManySessions, withinHourlyLimit } from "./Readings.ts"

export const NavigationHandlers = HttpApiBuilder.group(
  Api,
  "navigation",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("openRun", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Navigation must start from the Simply Curious site." })
          // A run is a session: it counts toward the same hourly limit.
          const count = yield* withinHourlyLimit("session", SESSIONS_PER_IP_HOUR, tooManySessions)
          const id = yield* openNavigation(payload.issue, yield* optionalUser)
          yield* count()
          return { id }
        }).pipe(provide))
      .handle("column", ({ params, query }) =>
        Effect.gen(function*() {
          return yield* columnPicture(params.id, query.step, query.column, yield* optionalUser)
        }).pipe(provide))
      .handle("answer", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Answers must come from the Simply Curious site." })
          return yield* answerNavigation(params.id, payload.step, payload.strong, yield* optionalUser)
        }).pipe(provide))
      .handle("endRun", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Ending must come from the Simply Curious site." })
          yield* endNavigation(params.id, yield* optionalUser)
          return {}
        }).pipe(provide))
  })
)
