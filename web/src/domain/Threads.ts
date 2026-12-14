import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { Forbidden, SessionAuth } from "./Auth.ts"
import { Histogram } from "./CalibrationStats.ts"

// The old site's thread topics, unchanged.
export const threadTopics = [
  { id: "consciousness", label: "Consciousness" },
  { id: "practice", label: "Practice" },
  { id: "media", label: "Media" },
  { id: "questions", label: "Questions" },
  { id: "meta", label: "About the site" }
] as const
export const ThreadTopic = Schema.Literals(["consciousness", "practice", "media", "questions", "meta"])
export type ThreadTopic = typeof ThreadTopic.Type
export const topicLabel = (topic: ThreadTopic): string => threadTopics.find((t) => t.id === topic)?.label ?? topic

// open: anyone signed in can reply. locked: readable, no new replies.
// closed: the conversation has ended.
export const ThreadState = Schema.Literals(["open", "locked", "closed"])
export type ThreadState = typeof ThreadState.Type

// Who can read and reply (phase 5b step 10). open: anyone reads, anyone
// signed in replies (every thread from before step 10). members: only the
// thread's members read its body and replies, and reply; its title, topic
// and moderator still show, so people can ask to join or start a similar
// thread. Proposals are for members either way.
export const ThreadAccess = Schema.Literals(["open", "members"])
export type ThreadAccess = typeof ThreadAccess.Type

// A member's role in a thread. The creator is a moderator, always. A
// moderator adds and removes people, accepts or declines requests to join,
// and sets roles (only the creator changes another moderator's). An admin
// accepts or declines requests and adds and removes members. Every member
// reads, replies, proposes statements and calibrates the others'.
export const ThreadRole = Schema.Literals(["moderator", "admin", "member"])
export type ThreadRole = typeof ThreadRole.Type
export const roleLabel = (role: ThreadRole): string =>
  role === "moderator" ? "Moderator" : role === "admin" ? "Admin" : "Member"

// Someone's place in a thread, for the rules below: their role (null when
// not a member) and whether they created it.
export interface Place {
  readonly role: ThreadRole | null
  readonly isCreator: boolean
}

// Whether `actor` may change or remove `target`. Moderators manage anyone
// but the creator; only the creator manages another moderator. Admins
// manage members only. Nobody manages the creator. Shared by the Worker
// and the thread page.
export const mayManage = (actor: Place, target: { readonly role: ThreadRole; readonly isCreator: boolean }) => {
  if (target.isCreator) return false
  if (actor.role === "moderator") return target.role !== "moderator" || actor.isCreator
  if (actor.role === "admin") return target.role === "member"
  return false
}

// Whether `actor` may give someone `role`, adding them or changing theirs.
// Moderators give any role; admins add members only.
export const mayGrant = (actor: Place, role: ThreadRole) =>
  actor.role === "moderator" || (actor.role === "admin" && role === "member")

export const THREAD_LIMITS = { title: 140, body: 5000, reply: 5000, minTitle: 3 } as const
export const THREADS_PAGE = 20
// Posts per member per hour.
export const THREADS_PER_HOUR = 10
export const REPLIES_PER_HOUR = 60

export const ThreadSummary = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  topic: ThreadTopic,
  state: ThreadState,
  author: Schema.String,
  // The author's username when they show it, for a link to their public
  // profile; null when they hide it or have none.
  authorProfile: Schema.NullOr(Schema.String),
  replies: Schema.Int,
  createdAt: Schema.String,
  lastActivity: Schema.String,
  // The archive topic it is about, if any: a catalog id.
  about: Schema.NullOr(Schema.String),
  access: ThreadAccess
})
export type ThreadSummary = typeof ThreadSummary.Type

export const Reply = Schema.Struct({
  id: Schema.String,
  body: Schema.String,
  author: Schema.String,
  authorProfile: Schema.NullOr(Schema.String),
  createdAt: Schema.String
})
export type Reply = typeof Reply.Type

// A member, as the thread's members see them. `id` names the membership,
// never the person's account.
export const ThreadMember = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  role: ThreadRole,
  creator: Schema.Boolean,
  you: Schema.Boolean
})
export type ThreadMember = typeof ThreadMember.Type

// Someone asking to join, as the thread's moderators and admins see them.
export const JoinRequest = Schema.Struct({ id: Schema.String, name: Schema.String, createdAt: Schema.String })
export type JoinRequest = typeof JoinRequest.Type

// The one looking at the thread: their role (null when not a member) and,
// when not a member, how their request to join stands. A member of an
// open thread or anyone reads it; a members-only thread's body and replies
// come only to members.
export const ThreadViewer = Schema.Struct({
  role: Schema.NullOr(ThreadRole),
  request: Schema.NullOr(Schema.Literals(["pending", "declined"])),
  canRead: Schema.Boolean
})
export type ThreadViewer = typeof ThreadViewer.Type

// A proposal, as the thread shows it. Before it opens, its statement goes
// to no one but its proposer: `statement` is null for everyone else, and
// there are no results. `readings` is how many of the thread's other
// members have finished an official reading of it, toward `threshold`.
export const ProposalView = Schema.Struct({
  id: Schema.String,
  author: Schema.String,
  yours: Schema.Boolean,
  threshold: Schema.Int,
  readings: Schema.Int,
  createdAt: Schema.String,
  opened: Schema.Boolean,
  statement: Schema.NullOr(Schema.String),
  // Once open: the thread's readings of it, as a histogram (the same shape
  // as the shared stats, but these never join them).
  results: Schema.NullOr(Histogram)
})
export type ProposalView = typeof ProposalView.Type

export const ThreadDetail = Schema.Struct({
  thread: Schema.Struct({
    ...ThreadSummary.fields,
    // Empty when the viewer can't read it (a members-only thread).
    body: Schema.String,
    aboutTitle: Schema.NullOr(Schema.String),
    // The thread this one was started as similar to.
    similarTo: Schema.NullOr(Schema.Struct({ id: Schema.String, title: Schema.String }))
  }),
  // Empty when the viewer can't read the thread.
  replies: Schema.Array(Reply),
  viewer: ThreadViewer,
  memberCount: Schema.Int,
  // Only to the thread's members.
  members: Schema.Array(ThreadMember),
  // Only to its moderators and admins.
  requests: Schema.Array(JoinRequest),
  // To whoever can read the thread.
  proposals: Schema.Array(ProposalView)
})
export type ThreadDetail = typeof ThreadDetail.Type

export const ThreadPage = Schema.Struct({
  threads: Schema.Array(ThreadSummary),
  total: Schema.Int,
  nextOffset: Schema.NullOr(Schema.Int)
})
export type ThreadPage = typeof ThreadPage.Type

export const NewThread = Schema.Struct({
  title: Schema.String,
  body: Schema.String,
  topic: ThreadTopic,
  about: Schema.NullOr(Schema.String),
  // Open unless asked otherwise.
  access: Schema.optionalKey(ThreadAccess),
  // Started as similar to this thread (anyone can, whether or not they
  // were accepted there).
  similarTo: Schema.optionalKey(Schema.NullOr(Schema.String))
})
export type NewThread = typeof NewThread.Type

// The first problem with a new thread or reply, or null. Shared by the forms
// and the Worker.
export const threadProblem = (thread: { readonly title: string; readonly body: string }): string | null => {
  const title = thread.title.trim()
  if (title.length < THREAD_LIMITS.minTitle) return "Give the conversation a title of at least 3 characters."
  if (title.length > THREAD_LIMITS.title) return `Keep the title to ${THREAD_LIMITS.title} characters.`
  return replyProblem(thread.body)
}
export const replyProblem = (body: string): string | null =>
  body.trim() === ""
    ? "Write a few words first."
    : body.length > THREAD_LIMITS.body
    ? `Keep it to ${THREAD_LIMITS.body} characters.`
    : null

// Proposals: a statement between PROPOSAL_LIMITS.min and .max characters
// (and at most .bytes in UTF-8, so it fits the sealed envelope), opening
// after `threshold` of the thread's other members have each read it.
export const PROPOSAL_LIMITS = { min: 3, max: 200, bytes: 400 } as const
export const PROPOSAL_THRESHOLD = { min: 1, max: 25, default: 3 } as const
export const PROPOSALS_PER_HOUR = 10
// A member's proposals still sealed in one thread, at most.
export const MAX_SEALED_PROPOSALS = 5

export const proposalProblem = (statement: string, threshold: number): string | null => {
  const text = statement.trim()
  if (text.length < PROPOSAL_LIMITS.min) return "Write a statement of at least 3 characters."
  if (text.length > PROPOSAL_LIMITS.max || new TextEncoder().encode(text).length > PROPOSAL_LIMITS.bytes) {
    return `Keep the statement to ${PROPOSAL_LIMITS.max} characters.`
  }
  if (!Number.isInteger(threshold) || threshold < PROPOSAL_THRESHOLD.min || threshold > PROPOSAL_THRESHOLD.max) {
    return `Choose from ${PROPOSAL_THRESHOLD.min} to ${PROPOSAL_THRESHOLD.max} readings.`
  }
  return null
}

export const NewProposal = Schema.Struct({ statement: Schema.String, threshold: Schema.Int })
export type NewProposal = typeof NewProposal.Type

export class ThreadNotFound extends Schema.TaggedError<ThreadNotFound>()(
  "ThreadNotFound",
  { id: Schema.String },
  { httpApiStatus: 404 }
) {}

export class InvalidPost extends Schema.TaggedError<InvalidPost>()(
  "InvalidPost",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

export class ThreadNotOpen extends Schema.TaggedError<ThreadNotOpen>()(
  "ThreadNotOpen",
  { message: Schema.String },
  { httpApiStatus: 409 }
) {}

export class TooManyPosts extends Schema.TaggedError<TooManyPosts>()(
  "TooManyPosts",
  { message: Schema.String },
  { httpApiStatus: 429 }
) {}

// The person can't do that in this thread: not a member, or their role
// doesn't allow it.
export class ThreadNotAllowed extends Schema.TaggedError<ThreadNotAllowed>()(
  "ThreadNotAllowed",
  { message: Schema.String },
  { httpApiStatus: 403 }
) {}

// No such member or request in this thread.
export class MemberNotFound extends Schema.TaggedError<MemberNotFound>()(
  "MemberNotFound",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

// How a request to join stands after asking: waiting for a moderator or
// admin, already a member, or not accepted.
export const JoinStatus = Schema.Literals(["pending", "member", "declined"])
export type JoinStatus = typeof JoinStatus.Type

const moderation = [ThreadNotFound, ThreadNotAllowed, MemberNotFound, InvalidPost, Forbidden]

// Anyone can read; posting needs a session.
export const ThreadsGroup = HttpApiGroup.make("threads").add(
  HttpApiEndpoint.get("list", "/threads", {
    query: {
      q: Schema.optional(Schema.String),
      topic: Schema.optional(Schema.String),
      about: Schema.optional(Schema.String),
      offset: Schema.optional(Schema.String)
    },
    success: ThreadPage
  }),
  HttpApiEndpoint.get("get", "/threads/:id", {
    params: { id: Schema.String },
    success: ThreadDetail,
    error: ThreadNotFound
  }),
  HttpApiEndpoint.post("create", "/threads", {
    payload: NewThread,
    success: Schema.Struct({ id: Schema.String }),
    error: [InvalidPost, TooManyPosts, Forbidden]
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("reply", "/threads/:id/replies", {
    params: { id: Schema.String },
    payload: Schema.Struct({ body: Schema.String }),
    success: Reply,
    error: [ThreadNotFound, ThreadNotOpen, ThreadNotAllowed, InvalidPost, TooManyPosts, Forbidden]
  }).middleware(SessionAuth),
  // Membership and moderation (step 10).
  HttpApiEndpoint.post("join", "/threads/:id/join", {
    params: { id: Schema.String },
    success: Schema.Struct({ status: JoinStatus }),
    error: [ThreadNotFound, Forbidden]
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("leave", "/threads/:id/leave", {
    params: { id: Schema.String },
    success: Schema.Struct({}),
    error: moderation
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("decide", "/threads/:id/requests/decide", {
    params: { id: Schema.String },
    payload: Schema.Struct({ request: Schema.String, accept: Schema.Boolean }),
    success: Schema.Struct({}),
    error: moderation
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("addMember", "/threads/:id/members", {
    params: { id: Schema.String },
    payload: Schema.Struct({ username: Schema.String, role: ThreadRole }),
    success: Schema.Struct({}),
    error: moderation
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("setRole", "/threads/:id/members/role", {
    params: { id: Schema.String },
    payload: Schema.Struct({ member: Schema.String, role: ThreadRole }),
    success: Schema.Struct({}),
    error: moderation
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("removeMember", "/threads/:id/members/remove", {
    params: { id: Schema.String },
    payload: Schema.Struct({ member: Schema.String }),
    success: Schema.Struct({}),
    error: moderation
  }).middleware(SessionAuth),
  // Proposals (step 10): a member proposes a statement for the others to
  // calibrate, sealed until `threshold` of them have read it.
  HttpApiEndpoint.post("propose", "/threads/:id/proposals", {
    params: { id: Schema.String },
    payload: NewProposal,
    success: Schema.Struct({ id: Schema.String }),
    error: [ThreadNotFound, ThreadNotOpen, ThreadNotAllowed, InvalidPost, TooManyPosts, Forbidden]
  }).middleware(SessionAuth)
)

// The threads endpoints alone, for the browser: the slice's client covers only
// these, and pages that don't use them don't load them. Same paths as `Api`.
export class ThreadsApi extends HttpApi.make("simply-curious-threads").add(ThreadsGroup).prefix("/api") {}
