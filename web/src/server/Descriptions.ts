// The descriptions endpoints: a topic's current description, and the topic
// editor's proposals (calibration/descriptions.ts). Proposing needs sign-in;
// calibrating the proposals never does.
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { CurrentUser, Forbidden } from "#domain/Auth"
import { fromOwnOrigin } from "./Auth.ts"
import { currentDescription, myProposals, propose } from "./calibration/descriptions.ts"
import { Env } from "./Env.ts"

export const DescriptionsHandlers = HttpApiBuilder.group(
  Api,
  "descriptions",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("current", ({ params }) => currentDescription(params.topic).pipe(provide))
      .handle("propose", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Edits must be proposed from the Simply Curious site." })
          const user = yield* CurrentUser
          return yield* propose(user.id, params.topic, payload.body)
        }).pipe(provide))
      .handle("mine", ({ params }) =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          return yield* myProposals(user.id, params.topic)
        }).pipe(provide))
  })
)
