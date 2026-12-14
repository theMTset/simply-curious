import { Query, UiHttpApi } from "effect/ui"
import { ProfilesApi } from "#domain/Profiles"
import { ProfilesClient } from "../services/ProfilesClient.ts"

export const PublicProfileTag = Query.Tag("publicProfile")

// A member's profile as others see it.
export class PublicProfile extends UiHttpApi.QueryService<PublicProfile>()("profiles/PublicProfile", {
  api: ProfilesApi,
  client: ProfilesClient,
  group: "profiles",
  endpoint: "get",
  staleTime: "1 minute",
  tags: [PublicProfileTag]
}) {}
