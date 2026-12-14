// Public profiles on the Worker (phase 5b step 12). Every field is read
// with the member's choice beside it, and a hidden one is never selected
// into the response: the SQL returns NULL for it.
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { ProfileNotFound } from "#domain/Profiles"
import { Env, first } from "./Env.ts"

const notFound = new ProfileNotFound({ message: "No member shows that username." })

export const ProfilesHandlers = HttpApiBuilder.group(
  Api,
  "profiles",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers.handle("get", ({ params }) =>
      Effect.gen(function*() {
        const username = params.username.trim().replace(/^@/, "").toLowerCase()
        if (username === "") return yield* notFound
        const row = yield* first<{ username: string; first_name: string | null; location: string | null; bio: string | null }>(
          `SELECT p.username,
             CASE WHEN p.show_first_name = 1 THEN NULLIF(p.first_name, '') END AS first_name,
             CASE WHEN p.show_location = 1 THEN NULLIF(p.location, '') END AS location,
             CASE WHEN p.show_bio = 1 THEN NULLIF(p.bio, '') END AS bio
           FROM profiles p WHERE p.username = ? AND p.show_username = 1`,
          username
        )
        if (row === null) return yield* notFound
        return { name: row.username, username: row.username, firstName: row.first_name, location: row.location, bio: row.bio }
      }).pipe(provide))
  })
)
