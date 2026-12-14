import { Context, Layer } from "effect"
import { HttpApiClient } from "effect/http-api"
import { ProfilesApi } from "#domain/Profiles"

// The typed client for the public profile endpoint.
export class ProfilesClient extends Context.Service<ProfilesClient, HttpApiClient.ForApi<typeof ProfilesApi>>()(
  "profiles/ProfilesClient"
) {
  static readonly layer = Layer.effect(ProfilesClient, HttpApiClient.make(ProfilesApi))
}
