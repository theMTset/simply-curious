import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ReadingsApi } from "#domain/Reading"

// The typed client for the blind-reading endpoints. The session cookie rides
// along on same-origin requests, so a signed-in reader's readings are saved.
export class ReadingsClient extends Context.Service<ReadingsClient, HttpApiClient.ForApi<typeof ReadingsApi>>()(
  "readings/ReadingsClient"
) {
  static readonly layer = Layer.effect(ReadingsClient, HttpApiClient.make(ReadingsApi))
}
