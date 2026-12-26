import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { OpinionApi } from "#domain/Opinion"

// The typed client for the opinion endpoints.
export class OpinionClient extends Context.Service<OpinionClient, HttpApiClient.ForApi<typeof OpinionApi>>()(
  "opinion/OpinionClient"
) {
  static readonly layer = Layer.effect(OpinionClient, HttpApiClient.make(OpinionApi))
}
