// Navigation mode (PORT-PLAN phase 5b step 7): find the article that is
// highest and best for resolving an issue the tester names.
//
// The tester types the issue as free text. It is kept only with their own
// navigation run: no response ever carries it back, no one else can see it,
// and it never joins any shared data or stats. Every step tests the same
// fixed statement (NAVIGATION_STATEMENT) with the issue held in mind:
// Strong means column A, Weak means column B.
//
// The server holds the candidates. It goes category, then subcategory, then
// article, skipping any stage with one option, and at every step splits the
// remaining candidates into two halves, columns A and B, at random. Both
// columns are sealed: until the run finds its article, a response carries
// only the run's id, the step and the two sealed envelopes, never a
// candidate, a column's contents, a stage or how many are left. Nothing the
// tester sends chooses a candidate: the run takes only the issue and
// Strong or Weak.
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { Forbidden } from "./Auth.ts"
import { ReadingUnavailable, TooManyReadings } from "./Reading.ts"

// The one statement every step tests. It names no candidate, so it may be
// shown in words.
export const NAVIGATION_STATEMENT = "The article that is highest and best for resolving my issue is in column A."

// The longest issue a run keeps, in characters.
export const MAX_ISSUE_LENGTH = 500

export const NavigationColumn = Schema.Literals(["A", "B"])
export type NavigationColumn = typeof NavigationColumn.Type

// The article a run found, named only once the run is finished. `id` is
// its catalog id (its page is /archive/page/:id).
export const FoundArticle = Schema.Struct({ id: Schema.String, title: Schema.String })
export type FoundArticle = typeof FoundArticle.Type

// What an answer leads to: the next step, or the article. `issueKept` says
// whether the issue was kept for the tester's dashboard (they chose to keep
// their navigation runs) or deleted as the run finished (the default, and
// always when signed out).
export const NavigationResult = Schema.Union([
  Schema.TaggedStruct("Next", { step: Schema.Int }),
  Schema.TaggedStruct("Found", { article: FoundArticle, issueKept: Schema.Boolean })
])
export type NavigationResult = typeof NavigationResult.Type

export class InvalidIssue extends Schema.TaggedError<InvalidIssue>()(
  "InvalidIssue",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

// The catalog has no articles to navigate (never, with the catalog as it is).
export class NothingToNavigate extends Schema.TaggedError<NothingToNavigate>()(
  "NothingToNavigate",
  { message: Schema.String },
  { httpApiStatus: 503 }
) {}

export const NavigationGroup = HttpApiGroup.make("navigation").add(
  // Opens a run on the issue. The payload is the issue alone: no category,
  // column or article can be named.
  HttpApiEndpoint.post("openRun", "/navigation-runs", {
    payload: Schema.Struct({ issue: Schema.String }),
    success: Schema.Struct({ id: Schema.String }),
    error: [InvalidIssue, NothingToNavigate, TooManyReadings, Forbidden]
  }),
  // A column at the run's current step, sealed in its envelope: the same
  // picture, at the same size, whatever the column holds.
  HttpApiEndpoint.get("column", "/navigation-runs/:id/column", {
    params: { id: Schema.String },
    query: { step: Schema.NumberFromString, column: NavigationColumn },
    success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array({ contentType: "image/png" })),
    error: ReadingUnavailable
  }),
  // Strong (column A) or Weak (column B) for the step.
  HttpApiEndpoint.post("answer", "/navigation-runs/:id/answer", {
    params: { id: Schema.String },
    payload: Schema.Struct({ step: Schema.Int, strong: Schema.Boolean }),
    success: NavigationResult,
    error: [ReadingUnavailable, Forbidden]
  }),
  // Ends a run before it finds its article (the tester starts again):
  // its issue is deleted. The same empty answer whatever the id, so nothing
  // can be probed.
  HttpApiEndpoint.post("endRun", "/navigation-runs/:id/end", {
    params: { id: Schema.String },
    success: Schema.Struct({}),
    error: Forbidden
  })
)

// The navigation endpoints alone, for the browser. Same paths as `Api`.
export class NavigationApi extends HttpApi.make("simply-curious-navigation").add(NavigationGroup).prefix("/api") {}
