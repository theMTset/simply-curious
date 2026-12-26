// Descriptions (PORT-PLAN phase 5b step 8): a topic's article text, and the
// edits people propose to it in the topic editor.
//
// A topic's current description is its original article until an edit is
// approved. Proposing an edit needs sign-in (calibrating, like any real calibration, needs only sign-in): each
// proposal has an author, who sees its status in the editor, and a person
// can hold only a few open proposals at once, so no one can fill every
// session with their own edits.
//
// Descriptions are calibrated in real sessions, blind like any item, with
// the statement "This description describes {title} well", narrowed like
// any level, apart from the topic's own level. An edit is approved when it
// has at least APPROVAL_READINGS official readings and its median level is
// higher than the current description's median, itself from at least
// APPROVAL_READINGS official readings. A tie keeps the current description.
// The approved edit becomes current; the one it replaces is retired.
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { Article } from "./Article.ts"
import { Forbidden, SessionAuth } from "./Auth.ts"

// How many official readings a description needs before it can be compared.
export const APPROVAL_READINGS = 5
// How many proposals one person can have still being calibrated at once,
// across topics. A decided proposal (kept) no longer counts.
export const MAX_OPEN_PROPOSALS = 5
// How many proposals one person can make in an hour.
export const PROPOSALS_PER_HOUR = 10
// The largest proposed article, as JSON, in bytes.
export const MAX_DESCRIPTION_BYTES = 100_000

// Where a proposal stands, for its author:
// - calibrating: still gathering readings (its own, or the current
//   description's, to compare with);
// - approved: it calibrated higher and is the topic's current description;
// - kept: both have their readings, and the current description stays
//   (it calibrated as high or higher);
// - retired: it was approved, and a later approved edit replaced it;
// - withdrawn: its author proposed a newer edit of the same topic.
export const ProposalState = Schema.Literals(["calibrating", "approved", "kept", "retired", "withdrawn"])
export type ProposalState = typeof ProposalState.Type

// One of the signed-in person's proposals for a topic. `readings` counts
// its official readings that have been revealed to their testers (a
// reading still sealed in a session isn't counted yet).
export const Proposal = Schema.Struct({
  id: Schema.String,
  createdAt: Schema.String,
  state: ProposalState,
  readings: Schema.Int,
  needed: Schema.Int
})
export type Proposal = typeof Proposal.Type

export class DescriptionUnavailable extends Schema.TaggedError<DescriptionUnavailable>()(
  "DescriptionUnavailable",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

export class InvalidDescription extends Schema.TaggedError<InvalidDescription>()(
  "InvalidDescription",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

export class TooManyProposals extends Schema.TaggedError<TooManyProposals>()(
  "TooManyProposals",
  { message: Schema.String },
  { httpApiStatus: 429 }
) {}

export const DescriptionsGroup = HttpApiGroup.make("descriptions").add(
  // The topic's current description: the approved edit, or null while it
  // is still the original article.
  HttpApiEndpoint.get("current", "/descriptions/:topic", {
    params: { topic: Schema.String },
    success: Schema.Struct({ body: Schema.NullOr(Article) }),
    error: DescriptionUnavailable
  }),
  // Proposes an edit of the topic's article. It may change only the
  // editable text. A newer proposal withdraws the person's earlier one for
  // the same topic.
  HttpApiEndpoint.post("propose", "/descriptions/:topic", {
    params: { topic: Schema.String },
    payload: Schema.Struct({ body: Article }),
    success: Schema.Struct({ id: Schema.String }),
    error: [DescriptionUnavailable, InvalidDescription, TooManyProposals, Forbidden]
  }).middleware(SessionAuth),
  // The signed-in person's proposals for the topic, newest first.
  HttpApiEndpoint.get("mine", "/descriptions/:topic/mine", {
    params: { topic: Schema.String },
    success: Schema.Struct({ proposals: Schema.Array(Proposal) }),
    error: DescriptionUnavailable
  }).middleware(SessionAuth)
)

// The descriptions endpoints alone, for the browser. Same paths as `Api`.
export class DescriptionsApi extends HttpApi.make("simply-curious-descriptions").add(DescriptionsGroup).prefix("/api") {}
