// Public profiles (phase 5b step 12): a member's profile as others see it,
// at /profiles/:username. Only the fields the member chose to show are
// sent; a hidden field is null. A member who hides their username has no
// public profile (the address itself would name them), so it reads as not
// found, exactly like a username no one has. Never a level, never an id.
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"

export const PublicProfile = Schema.Struct({
  // The name shown everywhere else (the username, as it's shown).
  name: Schema.String,
  username: Schema.String,
  firstName: Schema.NullOr(Schema.String),
  location: Schema.NullOr(Schema.String),
  bio: Schema.NullOr(Schema.String)
})
export type PublicProfile = typeof PublicProfile.Type

export class ProfileNotFound extends Schema.TaggedError<ProfileNotFound>()(
  "ProfileNotFound",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

export const ProfilesGroup = HttpApiGroup.make("profiles").add(
  HttpApiEndpoint.get("get", "/profiles/:username", {
    params: { username: Schema.String },
    success: PublicProfile,
    error: ProfileNotFound
  })
)

// The profile endpoints alone, for the browser. Same paths as `Api`.
export class ProfilesApi extends HttpApi.make("simply-curious-profiles").add(ProfilesGroup).prefix("/api") {}
