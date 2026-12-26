// Threads: community conversations in D1. Anyone can read an open thread,
// and anyone signed in can start one and reply to an open one. Since step
// 10 of phase 5b each thread has members: its creator moderates it, adds
// moderators, admins and members, and removes people; others ask to join,
// and a moderator or admin accepts or declines. A members-only thread's
// body and replies go only to its members. Anyone not accepted can start a
// similar thread. Members propose statements for the thread's other
// members to calibrate (calibration/proposals.ts), each sealed until its
// threshold is met.
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { CurrentUser, Forbidden } from "#domain/Auth"
import { opinionAbout, opinionOfAbout } from "#domain/Opinion"
import {
  InvalidPost,
  MAX_SEALED_PROPOSALS,
  MemberNotFound,
  proposalProblem,
  PROPOSALS_PER_HOUR,
  REPLIES_PER_HOUR,
  replyProblem,
  ThreadNotAllowed,
  ThreadNotFound,
  ThreadNotOpen,
  type ThreadRole,
  threadProblem,
  THREADS_PAGE,
  THREADS_PER_HOUR,
  ThreadTopic,
  TooManyPosts
} from "#domain/Threads"
import { fromOwnOrigin, optionalUser } from "./Auth.ts"
import { proposalViews } from "./calibration/proposals.ts"
import { findTopic } from "./catalog/catalog.ts"
import { all, batch, Env, first, run } from "./Env.ts"
import { PUBLIC_NAME, PUBLIC_USERNAME } from "./publicName.ts"
import { canRead, mayGrant, mayManage, type Standing, standingIn } from "./threadMembers.ts"
import { randomHex } from "./tokens.ts"

interface ThreadRow {
  readonly id: string
  readonly title: string
  readonly body: string
  readonly topic: ThreadTopic
  readonly state: "open" | "locked" | "closed"
  readonly author: string
  readonly authorProfile: string | null
  readonly replies: number
  readonly createdAt: string
  readonly lastActivity: string
  readonly about: string | null
  readonly access: "open" | "members"
  readonly similar_to: string | null
}

// A member's public name: their username, else their first name, as they
// choose to show them (step 12).
const AUTHOR = PUBLIC_NAME
const THREAD_COLUMNS = `t.id, t.title, t.body, t.topic, t.state, ${AUTHOR} AS author, ${PUBLIC_USERNAME} AS authorProfile,
  t.reply_count AS replies,
  t.created_at AS createdAt, t.last_activity AS lastActivity, t.about, t.access, t.similar_to`

const isTopic = (topic: string): topic is ThreadTopic =>
  ["consciousness", "practice", "media", "questions", "meta"].includes(topic)

const summary = ({ body: _body, similar_to: _similar, ...rest }: ThreadRow) => rest

const postedProposalsSince = (userId: string) =>
  Effect.map(
    first<{ n: number }>(
      "SELECT COUNT(*) AS n FROM thread_proposals WHERE user_id = ? AND created_at > ?",
      userId,
      new Date(Date.now() - 3600_000).toISOString()
    ),
    (row) => row?.n ?? 0
  )

const notAllowed = (message: string) => new ThreadNotAllowed({ message })
const onlyFromSite = new Forbidden({ message: "Changes must come from the Simply Curious site." })

// The thread and where the signed-in person stands in it, or ThreadNotFound.
const standing = (threadId: string, userId: string) =>
  Effect.gen(function*() {
    const found = yield* standingIn(threadId, userId)
    if (found === null) return yield* new ThreadNotFound({ id: threadId })
    return found
  })

// A membership in the thread, by its handle, with its role; the creator's
// own row reads as the creator.
const membership = (threadId: string, handle: string, thread: Standing) =>
  Effect.gen(function*() {
    const row = yield* first<{ user_id: string; role: ThreadRole }>(
      "SELECT user_id, role FROM thread_members WHERE thread_id = ? AND id = ?",
      threadId,
      handle
    )
    if (row === null) return yield* new MemberNotFound({ message: "That person isn't a member of this thread." })
    return { ...row, isCreator: row.user_id === thread.creator }
  })

const postedSince = (table: "threads" | "replies", userId: string) =>
  Effect.map(
    first<{ n: number }>(
      `SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ? AND created_at > ?`,
      userId,
      new Date(Date.now() - 3600_000).toISOString()
    ),
    (row) => row?.n ?? 0
  )

const tooMany = new TooManyPosts({ message: "That's a lot of posts for one hour. Take a breather and come back soon." })

// What a thread is about: a catalog topic by its canonical id, or a
// published opinion article as "opinion:<id>"; null for anything else.
const canonicalAbout = (about: string) =>
  Effect.gen(function*() {
    const opinion = opinionOfAbout(about)
    if (opinion === null) return findTopic(about)?.id ?? null
    const row = yield* first<{ id: string }>("SELECT id FROM opinion_articles WHERE id = ? AND status = 'published'", opinion)
    return row === null ? null : opinionAbout(row.id)
  })

// Its title, for the thread's page: an unpublished article's reads as null.
const aboutTitleOf = (about: string) =>
  Effect.gen(function*() {
    const opinion = opinionOfAbout(about)
    if (opinion === null) return findTopic(about)?.title ?? null
    const row = yield* first<{ title: string }>("SELECT title FROM opinion_articles WHERE id = ? AND status = 'published'", opinion)
    return row?.title ?? null
  })

export const ThreadsHandlers = HttpApiBuilder.group(
  Api,
  "threads",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("list", ({ query }) =>
        Effect.gen(function*() {
          const where: Array<string> = []
          const binds: Array<unknown> = []
          const q = (query.q ?? "").trim().slice(0, 200)
          if (q !== "") {
            // A members-only thread's body is its members' alone: only its
            // title is searched.
            where.push("(t.title LIKE ? ESCAPE '\\' OR (t.access = 'open' AND t.body LIKE ? ESCAPE '\\'))")
            const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
            binds.push(like, like)
          }
          if (query.topic !== undefined && isTopic(query.topic)) {
            where.push("t.topic = ?")
            binds.push(query.topic)
          }
          if (query.about !== undefined && query.about !== "") {
            where.push("t.about = ?")
            binds.push(query.about)
          }
          const clause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""
          const offset = Math.min(Math.max(Number.parseInt(query.offset ?? "0", 10) || 0, 0), 1_000_000)
          const rows = yield* all<ThreadRow>(
            `SELECT ${THREAD_COLUMNS} FROM threads t LEFT JOIN profiles p ON p.user_id = t.user_id ${clause}
             ORDER BY t.last_activity DESC LIMIT ? OFFSET ?`,
            ...binds,
            THREADS_PAGE,
            offset
          )
          const total = (yield* first<{ n: number }>(`SELECT COUNT(*) AS n FROM threads t ${clause}`, ...binds))?.n ?? 0
          return {
            threads: rows.map(summary),
            total,
            nextOffset: offset + THREADS_PAGE < total ? offset + THREADS_PAGE : null
          }
        }).pipe(provide))
      .handle("get", ({ params }) =>
        Effect.gen(function*() {
          const thread = yield* first<ThreadRow>(
            `SELECT ${THREAD_COLUMNS} FROM threads t LEFT JOIN profiles p ON p.user_id = t.user_id WHERE t.id = ?`,
            params.id
          )
          if (thread === null) return yield* new ThreadNotFound({ id: params.id })
          const viewer = yield* optionalUser
          const where = (yield* standingIn(thread.id, viewer?.id ?? null))!
          const readable = canRead(where)
          const replies = !readable ? [] : yield* all<{ id: string; body: string; author: string; authorProfile: string | null; createdAt: string }>(
            `SELECT r.id, r.body, ${AUTHOR} AS author, ${PUBLIC_USERNAME} AS authorProfile, r.created_at AS createdAt
             FROM replies r LEFT JOIN profiles p ON p.user_id = r.user_id WHERE r.thread_id = ? ORDER BY r.created_at, r.rowid`,
            params.id
          )
          const request = viewer === null || where.role !== null ? null : yield* first<{ status: string }>(
            "SELECT status FROM thread_requests WHERE thread_id = ? AND user_id = ?",
            thread.id,
            viewer.id
          )
          const memberRows = yield* all<{ id: string; user_id: string; name: string; role: ThreadRole }>(
            `SELECT m.id, m.user_id, ${AUTHOR} AS name, m.role FROM thread_members m LEFT JOIN profiles p ON p.user_id = m.user_id
             WHERE m.thread_id = ? ORDER BY CASE m.role WHEN 'moderator' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.created_at, m.rowid`,
            thread.id
          )
          // The list of members is for members; the requests for those who
          // decide them.
          const members = where.role === null ? [] : memberRows.map((m) => ({
            id: m.id,
            name: m.name,
            role: m.user_id === where.creator ? "moderator" as const : m.role,
            creator: m.user_id === where.creator,
            you: m.user_id === viewer?.id
          }))
          const requests = where.role !== "moderator" && where.role !== "admin" ? [] : yield* all<{
            id: string
            name: string
            createdAt: string
          }>(
            `SELECT q.id, ${AUTHOR} AS name, q.created_at AS createdAt FROM thread_requests q LEFT JOIN profiles p ON p.user_id = q.user_id
             WHERE q.thread_id = ? AND q.status = 'pending' ORDER BY q.created_at, q.rowid`,
            thread.id
          )
          const similar = thread.similar_to === null ? null : yield* first<{ id: string; title: string }>(
            "SELECT id, title FROM threads WHERE id = ?",
            thread.similar_to
          )
          const aboutTitle = thread.about === null ? null : yield* aboutTitleOf(thread.about)
          return {
            thread: { ...summary(thread), body: readable ? thread.body : "", aboutTitle, similarTo: similar },
            replies,
            viewer: {
              role: where.role,
              request: request?.status === "pending" ? "pending" as const : request?.status === "declined" ? "declined" as const : null,
              canRead: readable
            },
            memberCount: memberRows.length,
            members,
            requests,
            proposals: readable ? yield* proposalViews(thread.id, viewer?.id ?? null) : []
          }
        }).pipe(provide))
      .handle("create", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Posts must come from the Simply Curious site." })
          const user = yield* CurrentUser
          const problem = threadProblem(payload)
          if (problem !== null) return yield* new InvalidPost({ message: problem })
          // Only a real archive topic, by its canonical id, or a published
          // opinion article ("opinion:<id>", Matt 2026-12-18: start a
          // thread from an opinion piece).
          const about = payload.about === null ? null : yield* canonicalAbout(payload.about)
          if (payload.about !== null && about === null) {
            return yield* new InvalidPost({ message: "That archive topic isn't in the catalog." })
          }
          // A similar thread names the one it was started from, which must
          // exist. Anyone may start one, accepted there or not.
          const similarTo = payload.similarTo ?? null
          if (similarTo !== null && (yield* first("SELECT 1 FROM threads WHERE id = ?", similarTo)) === null) {
            return yield* new InvalidPost({ message: "The conversation this is similar to isn't here." })
          }
          if ((yield* postedSince("threads", user.id)) >= THREADS_PER_HOUR) return yield* tooMany
          const id = randomHex(12)
          const now = new Date().toISOString()
          // The creator is the thread's moderator.
          yield* batch([
            {
              sql: `INSERT INTO threads (id, user_id, title, body, topic, about, state, reply_count, created_at, last_activity, access, similar_to)
                    VALUES (?, ?, ?, ?, ?, ?, 'open', 0, ?, ?, ?, ?)`,
              binds: [id, user.id, payload.title.trim(), payload.body.trim(), payload.topic, about, now, now, payload.access ?? "open", similarTo]
            },
            {
              sql: "INSERT INTO thread_members (id, thread_id, user_id, role, added_by, created_at) VALUES (?, ?, ?, 'moderator', ?, ?)",
              binds: [randomHex(12), id, user.id, user.id, now]
            }
          ])
          return { id }
        }).pipe(provide))
      .handle("reply", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Replies must come from the Simply Curious site." })
          const user = yield* CurrentUser
          const thread = yield* standing(params.id, user.id)
          if (thread.state !== "open") return yield* new ThreadNotOpen({ message: "This conversation isn't taking new replies." })
          if (!canRead(thread)) return yield* notAllowed("Replies here are for the conversation's members. Ask to join first.")
          const problem = replyProblem(payload.body)
          if (problem !== null) return yield* new InvalidPost({ message: problem })
          if ((yield* postedSince("replies", user.id)) >= REPLIES_PER_HOUR) return yield* tooMany
          const id = randomHex(12)
          const now = new Date().toISOString()
          yield* run(
            "INSERT INTO replies (id, thread_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)",
            id,
            params.id,
            user.id,
            payload.body.trim(),
            now
          )
          yield* run("UPDATE threads SET reply_count = reply_count + 1, last_activity = ? WHERE id = ?", now, params.id)
          const author = yield* first<{ author: string; authorProfile: string | null }>(
            `SELECT ${AUTHOR} AS author, ${PUBLIC_USERNAME} AS authorProfile FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?`,
            user.id
          )
          return { id, body: payload.body.trim(), author: author?.author ?? "A member", authorProfile: author?.authorProfile ?? null, createdAt: now }
        }).pipe(provide))
      .handle("join", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const thread = yield* standing(params.id, user.id)
          if (thread.role !== null) return { status: "member" as const }
          const existing = yield* first<{ status: string }>(
            "SELECT status FROM thread_requests WHERE thread_id = ? AND user_id = ?",
            params.id,
            user.id
          )
          // Asked once: a declined request stays declined.
          if (existing !== null) return { status: existing.status === "declined" ? "declined" as const : "pending" as const }
          yield* run(
            "INSERT OR IGNORE INTO thread_requests (id, thread_id, user_id, status, created_at) VALUES (?, ?, ?, 'pending', ?)",
            randomHex(12),
            params.id,
            user.id,
            new Date().toISOString()
          )
          return { status: "pending" as const }
        }).pipe(provide))
      .handle("leave", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const thread = yield* standing(params.id, user.id)
          if (thread.isCreator) return yield* notAllowed("You started this conversation and moderate it, so you stay with it.")
          if (thread.role === null) return yield* new MemberNotFound({ message: "You aren't a member of this conversation." })
          // Leaving clears any request too, so they can ask again later.
          yield* batch([
            { sql: "DELETE FROM thread_members WHERE thread_id = ? AND user_id = ?", binds: [params.id, user.id] },
            { sql: "DELETE FROM thread_requests WHERE thread_id = ? AND user_id = ?", binds: [params.id, user.id] }
          ])
          return {}
        }).pipe(provide))
      .handle("decide", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const thread = yield* standing(params.id, user.id)
          if (!mayGrant(thread, "member")) return yield* notAllowed("Only the conversation's moderators and admins decide requests.")
          const request = yield* first<{ user_id: string }>(
            "SELECT user_id FROM thread_requests WHERE thread_id = ? AND id = ? AND status = 'pending'",
            params.id,
            payload.request
          )
          if (request === null) return yield* new MemberNotFound({ message: "That request has already been decided." })
          const now = new Date().toISOString()
          if (payload.accept) {
            yield* batch([
              {
                sql: `INSERT OR IGNORE INTO thread_members (id, thread_id, user_id, role, added_by, created_at)
                      VALUES (?, ?, ?, 'member', ?, ?)`,
                binds: [randomHex(12), params.id, request.user_id, user.id, now]
              },
              { sql: "DELETE FROM thread_requests WHERE thread_id = ? AND id = ?", binds: [params.id, payload.request] }
            ])
          } else {
            yield* run(
              "UPDATE thread_requests SET status = 'declined', decided_by = ?, decided_at = ? WHERE thread_id = ? AND id = ?",
              user.id,
              now,
              params.id,
              payload.request
            )
          }
          return {}
        }).pipe(provide))
      .handle("addMember", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const thread = yield* standing(params.id, user.id)
          if (!mayGrant(thread, payload.role)) {
            return yield* notAllowed(
              thread.role === "admin"
                ? "Admins add members; a moderator adds admins and moderators."
                : "Only the conversation's moderators and admins add people."
            )
          }
          // Only a username its member shows (step 12): a hidden one reads
          // exactly like one no one has, so starting a thread can't be used
          // to find out who has it.
          const username = payload.username.trim().replace(/^@/, "").toLowerCase()
          const person = username === "" ? null : yield* first<{ user_id: string }>(
            "SELECT user_id FROM profiles WHERE username = ? AND show_username = 1",
            username
          )
          if (person === null) return yield* new MemberNotFound({ message: "No one has that username. Check the spelling." })
          const already = yield* standingIn(params.id, person.user_id)
          if (already?.role != null) return yield* new InvalidPost({ message: "They're already a member." })
          const now = new Date().toISOString()
          yield* batch([
            {
              sql: "INSERT OR IGNORE INTO thread_members (id, thread_id, user_id, role, added_by, created_at) VALUES (?, ?, ?, ?, ?, ?)",
              binds: [randomHex(12), params.id, person.user_id, payload.role, user.id, now]
            },
            { sql: "DELETE FROM thread_requests WHERE thread_id = ? AND user_id = ?", binds: [params.id, person.user_id] }
          ])
          return {}
        }).pipe(provide))
      .handle("setRole", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const thread = yield* standing(params.id, user.id)
          if (thread.role !== "moderator") return yield* notAllowed("Only the conversation's moderators change roles.")
          const target = yield* membership(params.id, payload.member, thread)
          if (!mayManage(thread, target)) {
            return yield* notAllowed(
              target.isCreator ? "The conversation's creator stays its moderator." : "Only the creator changes another moderator's role."
            )
          }
          yield* run("UPDATE thread_members SET role = ? WHERE thread_id = ? AND id = ?", payload.role, params.id, payload.member)
          return {}
        }).pipe(provide))
      .handle("removeMember", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const thread = yield* standing(params.id, user.id)
          if (thread.role !== "moderator" && thread.role !== "admin") {
            return yield* notAllowed("Only the conversation's moderators and admins remove people.")
          }
          const target = yield* membership(params.id, payload.member, thread)
          if (!mayManage(thread, target)) {
            return yield* notAllowed(
              target.isCreator
                ? "The conversation's creator stays its moderator."
                : thread.role === "admin"
                ? "Admins remove members; a moderator removes admins."
                : "Only the creator removes another moderator."
            )
          }
          // Removed, and marked as not accepted: they can start a similar
          // thread, and aren't asked about again.
          const now = new Date().toISOString()
          yield* batch([
            { sql: "DELETE FROM thread_members WHERE thread_id = ? AND id = ?", binds: [params.id, payload.member] },
            {
              sql: `INSERT INTO thread_requests (id, thread_id, user_id, status, created_at, decided_by, decided_at)
                    VALUES (?, ?, ?, 'declined', ?, ?, ?)
                    ON CONFLICT (thread_id, user_id) DO UPDATE SET status = 'declined', decided_by = excluded.decided_by,
                      decided_at = excluded.decided_at`,
              binds: [randomHex(12), params.id, target.user_id, now, user.id, now]
            }
          ])
          return {}
        }).pipe(provide))
      .handle("propose", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const thread = yield* standing(params.id, user.id)
          if (thread.role === null) return yield* notAllowed("Proposals are for the conversation's members. Ask to join first.")
          if (thread.state !== "open") return yield* new ThreadNotOpen({ message: "This conversation isn't taking new proposals." })
          const problem = proposalProblem(payload.statement, payload.threshold)
          if (problem !== null) return yield* new InvalidPost({ message: problem })
          if ((yield* postedProposalsSince(user.id)) >= PROPOSALS_PER_HOUR) return yield* tooMany
          const sealed = yield* first<{ n: number }>(
            "SELECT COUNT(*) AS n FROM thread_proposals WHERE thread_id = ? AND user_id = ? AND opened_at IS NULL",
            params.id,
            user.id
          )
          if ((sealed?.n ?? 0) >= MAX_SEALED_PROPOSALS) {
            return yield* new TooManyPosts({
              message: `You have ${MAX_SEALED_PROPOSALS} proposals still sealed here. Once one opens, you can propose another.`
            })
          }
          const id = randomHex(12)
          yield* run(
            "INSERT INTO thread_proposals (id, thread_id, user_id, statement, threshold, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            id,
            params.id,
            user.id,
            payload.statement.trim(),
            payload.threshold,
            new Date().toISOString()
          )
          return { id }
        }).pipe(provide))
  })
)
