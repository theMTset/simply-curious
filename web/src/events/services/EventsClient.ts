import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { EventsApi } from "#domain/Events"

// The typed client for the events endpoints.
export class EventsClient extends Context.Service<EventsClient, HttpApiClient.ForApi<typeof EventsApi>>()(
  "events/EventsClient"
) {
  static readonly layer = Layer.effect(EventsClient, HttpApiClient.make(EventsApi))
}
