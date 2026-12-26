import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { Forbidden, SessionAuth } from "./Auth.ts"

// The public repository. Attempts stored under an earlier repository (the
// private one, before Dec 24) keep their row but are no longer listed:
// `item` reads only this repository's attempts.
export const repo = "theMTset/simply-curious"
export const github = "https://github.com/" + repo
export const pull = (number: number) => github + "/pull/" + number
export const pullNumber = (url: string) => {
  const prefix = github + "/pull/"
  const suffix = url.trim().slice(prefix.length)
  return url.trim().startsWith(prefix) && /^[1-9][0-9]{0,9}$/.test(suffix) ? Number(suffix) : null
}
export const Kind = Schema.Literals(["bug", "idea"])
const fields = { kind: Kind, title: Schema.String, description: Schema.String, checks: Schema.String }
export const Item = Schema.Struct({ id: Schema.String, ...fields })
export type Item = typeof Item.Type
const optional = Schema.NullOr(Schema.String)
export const Attempt = Schema.Struct({
  number: Schema.Number, revision: Schema.String, current: Schema.Boolean, state: Schema.String,
  tests: optional, preview: optional, decision: optional, released: optional, advisory: optional,
  observed: Schema.String
})
export type Attempt = typeof Attempt.Type
export class ContributionError extends Schema.TaggedError<ContributionError>()(
  "ContributionError", { message: Schema.String }, { httpApiStatus: 400 }
) {}
// Rate limits per member (security review, Dec 24): new entries, and
// links checked with GitHub (each one is a GitHub API call).
export const ITEMS_PER_HOUR = 5
export const LOOKUPS_PER_HOUR = 20
export class TooManyContributions extends Schema.TaggedError<TooManyContributions>()(
  "TooManyContributions", { message: Schema.String }, { httpApiStatus: 429 }
) {}
const error = [ContributionError, TooManyContributions, Forbidden] as const
export const ContributionsGroup = HttpApiGroup.make("contributions").add(
  HttpApiEndpoint.get("board", "/contributions", {
    success: Schema.Struct({ items: Schema.Array(Item), demo: Schema.Boolean })
  }),
  HttpApiEndpoint.get("item", "/contributions/:id", {
    params: { id: Schema.String }, error: [ContributionError],
    success: Schema.Struct({ item: Item, attempts: Schema.Array(Attempt), demo: Schema.Boolean })
  }),
  HttpApiEndpoint.post("create", "/contributions", {
    payload: Schema.Struct({ ...fields, submission: Schema.String }),
    success: Schema.Struct({ id: Schema.String }), error
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("link", "/contributions/:id/attempts", {
    params: { id: Schema.String }, payload: Schema.Struct({ url: Schema.String }),
    success: Schema.Struct({}), error
  }).middleware(SessionAuth)
)
export class ContributionsApi extends HttpApi.make("contributions").add(ContributionsGroup).prefix("/api") {}
