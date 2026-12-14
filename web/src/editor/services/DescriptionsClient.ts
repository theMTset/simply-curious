import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { DescriptionsApi } from "#domain/Descriptions"

// The typed client for the descriptions endpoints.
export class DescriptionsClient extends Context.Service<DescriptionsClient, HttpApiClient.ForApi<typeof DescriptionsApi>>()(
  "editor/DescriptionsClient"
) {
  static readonly layer = Layer.effect(DescriptionsClient, HttpApiClient.make(DescriptionsApi))
}
