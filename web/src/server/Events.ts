// Events: upcoming gatherings in D1. Anyone can read; a signed-in member can
// say they're going until the event starts, add an event (up to
// MAX_UPCOMING_EVENTS upcoming at once), change their own until it starts
// and remove their own. A site admin (ADMIN_EMAILS, `isAdmin`) can remove
// any event. Removing is soft (status 'removed'). The creator's user id
// stays in D1: responses carry only their public name and, for the viewer,
// `mine`, `canEdit` and `canRemove`. Who is an admin is never sent: an
// admin learns only that they may remove the event in front of them.
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { CurrentUser, Forbidden } from "#domain/Auth"
import {
  EventNotFound,
  eventProblems,
  EventStarted,
  InvalidEvent,
  MAX_UPCOMING_EVENTS,
  NotYourEvent,
  safeLink,
  TooManyEvents
} from "#domain/Events"
import { fromOwnOrigin, optionalUser } from "./Auth.ts"
import { all, Env, first, isAdmin, run } from "./Env.ts"
import { PUBLIC_NAME } from "./publicName.ts"
import { randomHex } from "./tokens.ts"

interface EventRow {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly type: string
  readonly isVirtual: number
  readonly startsAt: number
  readonly endsAt: number | null
  readonly link: string | null
}

const COLUMNS = `id, title, description, type, is_virtual AS isVirtual, starts_at AS startsAt, ends_at AS endsAt, link`
const LIST_LIMIT = 200
const nowSeconds = () => Math.floor(Date.now() / 1000)
// The link is checked again on the way out, so a row added with SQL can't
// put a script: URL on the page.
const toEvent = (row: EventRow) => ({
  ...row,
  isVirtual: row.isVirtual === 1,
  link: row.link === null ? null : safeLink(row.link)
})

// Who added an event: their public name, and whether it's the viewer.
const creatorOf = (id: string, viewerId: string | null) =>
  Effect.map(
    first<{ addedBy: string | null; mine: number }>(
      `SELECT CASE WHEN e.created_by IS NULL THEN NULL ELSE ${PUBLIC_NAME} END AS addedBy,
              CASE WHEN e.created_by IS NOT NULL AND e.created_by = ? THEN 1 ELSE 0 END AS mine
       FROM events e LEFT JOIN profiles p ON p.user_id = e.created_by WHERE e.id = ?`,
      viewerId,
      id
    ),
    (row) => ({ addedBy: row?.addedBy ?? null, mine: row?.mine === 1 })
  )

const onlyFromSite = new Forbidden({ message: "Changes must come from the Simply Curious site." })

const activeEvent = (id: string) =>
  first<EventRow>(`SELECT ${COLUMNS} FROM events WHERE id = ? AND status = 'active'`, id)

const goingCount = (id: string) =>
  Effect.map(first<{ n: number }>("SELECT COUNT(*) AS n FROM event_attendance WHERE event_id = ?", id), (row) => row?.n ?? 0)

const isAttending = (id: string, userId: string) =>
  Effect.map(
    first<{ n: number }>("SELECT 1 AS n FROM event_attendance WHERE event_id = ? AND user_id = ?", id, userId),
    (row) => row !== null
  )

export const EventsHandlers = HttpApiBuilder.group(
  Api,
  "events",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("list", () =>
        Effect.gen(function*() {
          const rows = yield* all<EventRow>(
            `SELECT ${COLUMNS} FROM events WHERE status = 'active' AND starts_at > ? ORDER BY starts_at, id LIMIT ?`,
            nowSeconds(),
            LIST_LIMIT
          )
          return { events: rows.map(toEvent) }
        }).pipe(provide))
      .handle("get", ({ params }) =>
        Effect.gen(function*() {
          const row = yield* activeEvent(params.id)
          if (row === null) return yield* new EventNotFound({ id: params.id })
          const user = yield* optionalUser
          const creator = yield* creatorOf(row.id, user?.id ?? null)
          return {
            event: toEvent(row),
            going: yield* goingCount(row.id),
            attending: user === null ? false : yield* isAttending(row.id, user.id),
            ...creator,
            canEdit: creator.mine && row.startsAt > nowSeconds(),
            canRemove: creator.mine || (user !== null && isAdmin(env, user.email))
          }
        }).pipe(provide))
      .handle("attend", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const row = yield* activeEvent(params.id)
          if (row === null) return yield* new EventNotFound({ id: params.id })
          if (row.startsAt <= nowSeconds()) {
            return yield* new EventStarted({ message: "This event has started, so the guest list is settled." })
          }
          if (payload.attending) {
            yield* run(
              "INSERT OR IGNORE INTO event_attendance (event_id, user_id, created_at) VALUES (?, ?, ?)",
              row.id,
              user.id,
              new Date().toISOString()
            )
          } else {
            yield* run("DELETE FROM event_attendance WHERE event_id = ? AND user_id = ?", row.id, user.id)
          }
          return { going: yield* goingCount(row.id), attending: payload.attending }
        }).pipe(provide))
      .handle("create", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const now = nowSeconds()
          const problems = eventProblems(payload, now)
          if (problems.length > 0) {
            return yield* new InvalidEvent({ message: problems[0]!.message, problems: [...problems] })
          }
          const id = randomHex(12)
          // The cap is checked in the insert itself, so two requests at once
          // can't both pass it.
          const added = yield* run(
            `INSERT INTO events (id, title, description, type, is_virtual, starts_at, ends_at, status, created_by, link)
             SELECT ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?
             WHERE (SELECT COUNT(*) FROM events WHERE created_by = ? AND status = 'active' AND starts_at > ?) < ?`,
            id,
            payload.title.trim(),
            payload.description.trim(),
            payload.type,
            payload.isVirtual ? 1 : 0,
            payload.startsAt,
            payload.endsAt,
            user.id,
            safeLink(payload.link),
            user.id,
            now,
            MAX_UPCOMING_EVENTS
          )
          if (added.meta.changes !== 1) {
            return yield* new TooManyEvents({
              message: `You have ${MAX_UPCOMING_EVENTS} upcoming events listed. Once one has happened, or you remove one, you can add another.`
            })
          }
          return { id }
        }).pipe(provide))
      .handle("update", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const now = nowSeconds()
          const row = yield* first<{ mine: number; startsAt: number }>(
            "SELECT CASE WHEN created_by = ? THEN 1 ELSE 0 END AS mine, starts_at AS startsAt FROM events WHERE id = ? AND status = 'active'",
            user.id,
            params.id
          )
          if (row === null) return yield* new EventNotFound({ id: params.id })
          if (row.mine !== 1) return yield* new NotYourEvent({ message: "Only the member who added this event can change it." })
          const started = new EventStarted({ message: "This event has started, so it can't be changed." })
          if (row.startsAt <= now) return yield* started
          const problems = eventProblems(payload, now)
          if (problems.length > 0) {
            return yield* new InvalidEvent({ message: problems[0]!.message, problems: [...problems] })
          }
          // Only an upcoming event changes, and it stays upcoming (a start
          // in the future is one of the rules), so the member's count of
          // upcoming events, and the MAX_UPCOMING_EVENTS cap, can't move:
          // a past event can't be brought back. Checked again in the update
          // itself, in case it started meanwhile.
          const changed = yield* run(
            `UPDATE events SET title = ?, description = ?, type = ?, is_virtual = ?, starts_at = ?, ends_at = ?, link = ?
             WHERE id = ? AND created_by = ? AND status = 'active' AND starts_at > ?`,
            payload.title.trim(),
            payload.description.trim(),
            payload.type,
            payload.isVirtual ? 1 : 0,
            payload.startsAt,
            payload.endsAt,
            safeLink(payload.link),
            params.id,
            user.id,
            now
          )
          if (changed.meta.changes !== 1) return yield* started
          return { id: params.id }
        }).pipe(provide))
      .handle("remove", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* onlyFromSite
          const user = yield* CurrentUser
          const row = yield* first<{ mine: number }>(
            "SELECT CASE WHEN created_by = ? THEN 1 ELSE 0 END AS mine FROM events WHERE id = ? AND status = 'active'",
            user.id,
            params.id
          )
          if (row === null) return yield* new EventNotFound({ id: params.id })
          // A site admin may remove any event; anyone else only their own.
          const admin = isAdmin(env, user.email)
          if (row.mine !== 1 && !admin) {
            return yield* new NotYourEvent({ message: "Only the member who added this event can remove it." })
          }
          yield* run(
            "UPDATE events SET status = 'removed' WHERE id = ? AND status = 'active' AND (created_by = ? OR ?)",
            params.id,
            user.id,
            admin ? 1 : 0
          )
          return {}
        }).pipe(provide))
  })
)
