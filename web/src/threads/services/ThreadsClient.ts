import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ThreadsApi } from "#domain/Threads"

// The typed client for the threads endpoints.
export class ThreadsClient extends Context.Service<ThreadsClient, HttpApiClient.ForApi<typeof ThreadsApi>>()(
  "threads/ThreadsClient"
) {
  static readonly layer = Layer.effect(ThreadsClient, HttpApiClient.make(ThreadsApi))
}
