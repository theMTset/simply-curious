import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { Forbidden, SessionAuth } from "./Auth.ts"

// The Opinion category of the archive (Matt, 2026-12-18): signed-in members
// post their own opinion articles, under one of the subcategories below.
// The author edits their own article directly; anyone else proposes an
// edit, which calibration decides (server/calibration/opinions.ts). The
// author chooses whether the article itself is calibrated. A site admin can
// unpublish any article. Authors are shown only by their public name; no
// level of any member is ever sent.

export const OPINION_SLUG = "opinion"

// Approved by Matt, 2026-12-18 ("that's a good starting place for the
// subcategories").
export const opinionSubcategories = [
  { slug: "consciousness-and-awareness", label: "Consciousness and awareness" },
  { slug: "spirituality-and-religion", label: "Spirituality and religion" },
  { slug: "health-and-healing", label: "Health and healing" },
  { slug: "emotions-and-inner-life", label: "Emotions and inner life" },
  { slug: "relationships-and-family", label: "Relationships and family" },
  { slug: "personal-growth", label: "Personal growth" },
  { slug: "symbols-and-sacred-geometry", label: "Symbols and sacred geometry" },
  { slug: "muscle-testing-and-calibration", label: "Muscle testing and calibration" },
  { slug: "science-and-research", label: "Science and research" },
  { slug: "society-and-culture", label: "Society and culture" },
  { slug: "politics-and-public-life", label: "Politics and public life" },
  { slug: "media-arts-and-entertainment", label: "Media, arts and entertainment" },
  { slug: "nature-and-the-environment", label: "Nature and the environment" },
  { slug: "other", label: "Other" }
] as const

export const isOpinionSubcategory = (slug: string) => opinionSubcategories.some((s) => s.slug === slug)
export const subcategoryLabel = (slug: string): string =>
  opinionSubcategories.find((s) => s.slug === slug)?.label ?? "Other"

// The category as the archive's taxonomy lists it. DRAFT description for
// Matt's review.
export const opinionCategory = {
  slug: OPINION_SLUG,
  name: "Opinion",
  description: "Members' own articles: what they think, in their own words.",
  subcategories: opinionSubcategories.map(({ label, slug }) => ({ slug, label }))
}

export const OPINION_LIMITS = {
  minTitle: 3,
  title: 120,
  // The title is sealed in the calibration envelope (512 bytes), so it
  // is limited in bytes too.
  titleBytes: 300,
  minBody: 20,
  body: 60_000
} as const
// New articles a member may start in an hour.
export const OPINIONS_PER_HOUR = 5
// Drafts a member may hold at once.
export const MAX_DRAFTS = 20
// Proposed edits: per hour, and still being calibrated at once.
export const EDITS_PER_HOUR = 10
export const MAX_OPEN_EDITS = 5
// Official, revealed readings an edit needs before it is decided, each by
// a different member (neither its proposer nor the article's author).
export const EDIT_READINGS = 5
// An edit is accepted when the median of its readings is at least this:
// "This edit improves the article" reads as true.
export const EDIT_BAR = 200

export const OpinionStatus = Schema.Literals(["draft", "published", "removed"])
export type OpinionStatus = typeof OpinionStatus.Type

export const OpinionSummary = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  subcategory: Schema.String,
  // The author's public name.
  author: Schema.String,
  // The author's shown username, for a link to their profile, or null.
  authorProfile: Schema.NullOr(Schema.String),
  publishedAt: Schema.NullOr(Schema.String),
  // The author chose to have it calibrated.
  calibrate: Schema.Boolean,
  excerpt: Schema.String
})
export type OpinionSummary = typeof OpinionSummary.Type

export const OpinionList = Schema.Struct({
  articles: Schema.Array(OpinionSummary),
  total: Schema.Int,
  nextOffset: Schema.NullOr(Schema.Int)
})
export type OpinionList = typeof OpinionList.Type

export const MyOpinion = Schema.Struct({
  ...OpinionSummary.fields,
  status: OpinionStatus,
  updatedAt: Schema.String
})
export const MyOpinions = Schema.Struct({ articles: Schema.Array(MyOpinion) })
export type MyOpinions = typeof MyOpinions.Type

export const EditStatus = Schema.Literals(["proposed", "accepted", "declined", "outdated", "withdrawn"])
export type EditStatus = typeof EditStatus.Type

// One of the viewer's own proposed edits of the article. Only its proposer
// sees its text.
export const MyEdit = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  body: Schema.String,
  status: EditStatus,
  createdAt: Schema.String,
  // Readings counted toward the decision so far (revealed ones only).
  readings: Schema.Int
})
export type MyEdit = typeof MyEdit.Type

// A comment on an article, by its writer's public name.
export const OpinionComment = Schema.Struct({
  id: Schema.String,
  author: Schema.String,
  authorProfile: Schema.NullOr(Schema.String),
  body: Schema.String,
  createdAt: Schema.String,
  // The viewer wrote it, and may remove it (its writer or a site admin).
  mine: Schema.Boolean,
  canRemove: Schema.Boolean
})
export type OpinionComment = typeof OpinionComment.Type

export const COMMENT_LIMITS = { min: 2, max: 2000 } as const
export const COMMENTS_PER_HOUR = 20
// Comments shown with an article, oldest first.
export const COMMENTS_SHOWN = 200

// The problem with a comment, or null. Shared by the form and the Worker.
export const commentProblem = (body: string): string | null => {
  const text = normalizeBody(body)
  if (text.replace(FORMAT, "").length < COMMENT_LIMITS.min) return "Write a comment first."
  if (text.length > COMMENT_LIMITS.max) return `Keep the comment to ${COMMENT_LIMITS.max.toLocaleString("en-US")} characters.`
  if (CONTROL.test(text)) return "Remove the unusual characters from the comment."
  return null
}

// A thread started from an article names it in the thread's `about` as
// "opinion:<id>" (a catalog topic's id otherwise).
export const OPINION_ABOUT_PREFIX = "opinion:"
export const opinionAbout = (id: string) => `${OPINION_ABOUT_PREFIX}${id}`
export const opinionOfAbout = (about: string): string | null =>
  about.startsWith(OPINION_ABOUT_PREFIX) ? about.slice(OPINION_ABOUT_PREFIX.length) : null

export const OpinionDetail = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  subcategory: Schema.String,
  author: Schema.String,
  authorProfile: Schema.NullOr(Schema.String),
  status: OpinionStatus,
  calibrate: Schema.Boolean,
  publishedAt: Schema.NullOr(Schema.String),
  updatedAt: Schema.String,
  // The text, in the article format (domain/opinionText.ts), or null when
  // the body is a written article of the catalog (`catalogArticle`), as
  // with the articles that moved here from Featured.
  body: Schema.NullOr(Schema.String),
  catalogArticle: Schema.NullOr(Schema.String),
  // The picture at the top, a file of the site's, or null.
  picture: Schema.NullOr(Schema.Struct({ src: Schema.String, alt: Schema.String })),
  // What the viewer may do. Says nothing about who else is an admin.
  mine: Schema.Boolean,
  canEdit: Schema.Boolean,
  canPropose: Schema.Boolean,
  canModerate: Schema.Boolean,
  // How many proposed edits are being calibrated.
  openEdits: Schema.Int,
  myEdits: Schema.Array(MyEdit),
  // Comments, oldest first; empty while it isn't published.
  comments: Schema.Array(OpinionComment),
  canComment: Schema.Boolean
})
export type OpinionDetail = typeof OpinionDetail.Type

export const OpinionPayload = Schema.Struct({
  title: Schema.String,
  subcategory: Schema.String,
  // Ignored for an article whose body is a catalog article.
  body: Schema.String,
  calibrate: Schema.Boolean,
  publish: Schema.Boolean
})
export type OpinionPayload = typeof OpinionPayload.Type

export const EditPayload = Schema.Struct({ title: Schema.String, body: Schema.String })
export type EditPayload = typeof EditPayload.Type

export const OpinionField = Schema.Literals(["title", "subcategory", "body"])
export type OpinionField = typeof OpinionField.Type
export const OpinionProblem = Schema.Struct({ field: OpinionField, message: Schema.String })
export type OpinionProblem = typeof OpinionProblem.Type

// Characters no article should carry: control characters other than tab
// and newline, bidi embedding/override/isolate controls, line and
// paragraph separators, and unpaired surrogates (as for events).
const CONTROL =
  /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\u2028\u2029]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/
const FORMAT = /\p{Cf}/gu

const utf8Bytes = (text: string) => new TextEncoder().encode(text).length

// Windows line endings become plain newlines before anything is checked or
// stored.
export const normalizeBody = (body: string) => body.replace(/\r\n?/g, "\n").trim()

// Every problem with an article's title, subcategory and body, one per
// field, in form order. Shared by the form and the Worker. `withBody`
// false skips the body (an article whose body is a catalog article).
export const opinionProblems = (
  article: { readonly title: string; readonly subcategory?: string; readonly body: string },
  withBody = true
): ReadonlyArray<OpinionProblem> => {
  const problems: Array<OpinionProblem> = []
  const add = (field: OpinionField, message: string) => problems.push({ field, message })
  const title = article.title.trim()
  if (title.replace(FORMAT, "").trim().length < OPINION_LIMITS.minTitle) add("title", "Give the article a title of at least 3 characters.")
  else if (title.length > OPINION_LIMITS.title || utf8Bytes(title) > OPINION_LIMITS.titleBytes) {
    add("title", `Keep the title to ${OPINION_LIMITS.title} characters.`)
  } else if (title.includes("\n") || title.includes("\t")) add("title", "Keep the title to one line of text.")
  else if (CONTROL.test(title)) add("title", "Remove the unusual characters from the title.")
  if (article.subcategory !== undefined && !isOpinionSubcategory(article.subcategory)) add("subcategory", "Choose a subcategory.")
  if (withBody) {
    const body = normalizeBody(article.body)
    if (body.replace(FORMAT, "").length < OPINION_LIMITS.minBody) add("body", `Write at least ${OPINION_LIMITS.minBody} characters.`)
    else if (body.length > OPINION_LIMITS.body) add("body", `Keep the article to ${OPINION_LIMITS.body.toLocaleString("en-US")} characters.`)
    else if (CONTROL.test(body)) add("body", "Remove the unusual characters from the article.")
  }
  return problems
}

export class InvalidComment extends Schema.TaggedError<InvalidComment>()(
  "InvalidComment",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

export class OpinionNotFound extends Schema.TaggedError<OpinionNotFound>()(
  "OpinionNotFound",
  { id: Schema.String },
  { httpApiStatus: 404 }
) {}

export class InvalidOpinion extends Schema.TaggedError<InvalidOpinion>()(
  "InvalidOpinion",
  { message: Schema.String, problems: Schema.Array(OpinionProblem) },
  { httpApiStatus: 400 }
) {}

export class TooManyOpinions extends Schema.TaggedError<TooManyOpinions>()(
  "TooManyOpinions",
  { message: Schema.String },
  { httpApiStatus: 429 }
) {}

// Only the author edits an article directly (and a site admin the site's
// own writings); the author can't propose an edit of their own.
export class NotYourOpinion extends Schema.TaggedError<NotYourOpinion>()(
  "NotYourOpinion",
  { message: Schema.String },
  { httpApiStatus: 403 }
) {}

export const ListQuery = {
  subcategory: Schema.optional(Schema.String),
  offset: Schema.optional(Schema.String)
}
export const LIST_PAGE = 30

export const OpinionGroup = HttpApiGroup.make("opinion").add(
  HttpApiEndpoint.get("list", "/opinion", { query: ListQuery, success: OpinionList }),
  // The signed-in member's own articles, drafts included.
  HttpApiEndpoint.get("mine", "/opinion/mine", { success: MyOpinions, error: Forbidden }).middleware(SessionAuth),
  HttpApiEndpoint.get("get", "/opinion/articles/:id", {
    params: { id: Schema.String },
    success: OpinionDetail,
    error: OpinionNotFound
  }),
  HttpApiEndpoint.post("create", "/opinion/articles", {
    payload: OpinionPayload,
    success: Schema.Struct({ id: Schema.String }),
    error: [InvalidOpinion, TooManyOpinions, Forbidden]
  }).middleware(SessionAuth),
  HttpApiEndpoint.put("update", "/opinion/articles/:id", {
    params: { id: Schema.String },
    payload: OpinionPayload,
    success: Schema.Struct({ id: Schema.String }),
    error: [OpinionNotFound, InvalidOpinion, NotYourOpinion, TooManyOpinions, Forbidden]
  }).middleware(SessionAuth),
  // A site admin unpublishes any article, or puts it back.
  HttpApiEndpoint.put("moderate", "/opinion/articles/:id/moderation", {
    params: { id: Schema.String },
    payload: Schema.Struct({ removed: Schema.Boolean }),
    success: Schema.Struct({}),
    error: [OpinionNotFound, NotYourOpinion, Forbidden]
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("propose", "/opinion/articles/:id/edits", {
    params: { id: Schema.String },
    payload: EditPayload,
    success: Schema.Struct({ id: Schema.String }),
    error: [OpinionNotFound, InvalidOpinion, NotYourOpinion, TooManyOpinions, Forbidden]
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("comment", "/opinion/articles/:id/comments", {
    params: { id: Schema.String },
    payload: Schema.Struct({ body: Schema.String }),
    success: Schema.Struct({ id: Schema.String }),
    error: [OpinionNotFound, InvalidComment, TooManyOpinions, Forbidden]
  }).middleware(SessionAuth),
  // Its writer or a site admin removes a comment.
  HttpApiEndpoint.delete("removeComment", "/opinion/comments/:id", {
    params: { id: Schema.String },
    success: Schema.Struct({}),
    error: [OpinionNotFound, NotYourOpinion, Forbidden]
  }).middleware(SessionAuth),
  // The proposer withdraws an edit still being calibrated.
  HttpApiEndpoint.delete("withdraw", "/opinion/edits/:id", {
    params: { id: Schema.String },
    success: Schema.Struct({}),
    error: [OpinionNotFound, Forbidden]
  }).middleware(SessionAuth)
)

// The opinion endpoints alone, for the browser. Same paths as `Api`.
export class OpinionApi extends HttpApi.make("simply-curious-opinion").add(OpinionGroup).prefix("/api") {}
