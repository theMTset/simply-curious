// Blind readings on the Worker: the HTTP side of the calibration engine
// (calibration/engine.ts). The item and its wording stay here and in D1:
// before the final answer the browser gets only ids, steps and pictures
// (the sealed envelope), and in a session revealed at the end, nothing of
// any item until the session ends.
import { Effect } from "effect"
import { HttpServerRequest } from "effect/http"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import { CurrentUser, Forbidden } from "#domain/Auth"
import {
  MY_READINGS_LIMIT,
  READINGS_PER_IP_HOUR,
  type SavedReading,
  SESSIONS_PER_IP_HOUR,
  TooManyReadings
} from "#domain/Reading"
import { fromOwnOrigin, optionalUser } from "./Auth.ts"
import { answerStep, endSession, enterLevel, openSession, openStatement, picture, recordTiming, REVEALED_NOW, revealItem, startReading } from "./calibration/engine.ts"
import { all, Env, first, run } from "./Env.ts"
import { sha256 } from "./tokens.ts"

// Counts one start of `kind` from the caller's IP, or fails when the IP
// has reached `limit` in the last hour. Only the IP's SHA-256 is kept.
export const withinHourlyLimit = (kind: "reading" | "session", limit: number, message: string) =>
  Effect.gen(function*() {
    const request = yield* HttpServerRequest.HttpServerRequest
    const hourAgo = new Date(Date.now() - 3600_000).toISOString()
    const ipHash = yield* Effect.promise(() => sha256(request.headers["cf-connecting-ip"] ?? "unknown"))
    yield* run("DELETE FROM reading_starts WHERE created_at <= ?", hourAgo)
    const recent = yield* first<{ n: number }>(
      "SELECT COUNT(*) AS n FROM reading_starts WHERE ip_hash = ? AND kind = ? AND created_at > ?",
      ipHash,
      kind,
      hourAgo
    )
    if ((recent?.n ?? 0) >= limit) return yield* new TooManyReadings({ message })
    return () => run("INSERT INTO reading_starts (ip_hash, created_at, kind) VALUES (?, ?, ?)", ipHash, new Date().toISOString(), kind)
  })

const tooManyReadings = "That's a lot of readings for one hour. Take a break and come back soon."
export const tooManySessions = "That's a lot of sessions for one hour. Take a break and come back soon."

// A tester's finished readings of one kind (real or practice) that they may
// see now, newest first, with how many there are.
const myReadings = (userId: string, practice: boolean) =>
  Effect.gen(function*() {
    const rows = yield* all<{
      id: string
      item_kind: string
      item_ref: string
      lo: number
      hi: number
      answered: number
      precision: number
      finishedAt: string
      blind: number | null
      baseline_failed: number | null
      permission_no: number | null
      entry: string
    }>(
      `SELECT r.id, r.item_kind, r.item_ref, r.lo, r.hi, r.answered, r.precision, r.finished_at AS finishedAt,
         r.blind, r.baseline_failed, r.permission_no, r.entry
       FROM readings r LEFT JOIN calibration_sessions cs ON cs.id = r.session_id
       WHERE r.user_id = ? AND r.done = 1 AND r.practice = ? AND ${REVEALED_NOW} ORDER BY r.finished_at DESC LIMIT ?`,
      userId,
      practice ? 1 : 0,
      MY_READINGS_LIMIT
    )
    const readings = yield* Effect.forEach(rows, ({ answered, blind, baseline_failed, entry, hi, item_kind, item_ref, lo, permission_no, ...row }) => {
      const tags = {
        ...row,
        // Readings from before step 4 were all blind.
        blind: blind !== 0,
        baselineFailed: baseline_failed === 1,
        permissionNo: permission_no === 1,
        byHand: entry === "hand"
      }
      // A member is listed only as a member (step 9): nothing of who, or of
      // their level.
      if (item_kind === "member") return Effect.succeed<SavedReading>({ _tag: "MemberReading", ...tags })
      return revealItem(item_kind, item_ref).pipe(Effect.map((item): SavedReading => ({
        ...tags,
        thing: item?.thing ?? "",
        reference: item?.reference ?? null,
        lo,
        hi,
        answered
      })))
    })
    const total = yield* first<{ n: number }>(
      `SELECT COUNT(*) AS n FROM readings r LEFT JOIN calibration_sessions cs ON cs.id = r.session_id
       WHERE r.user_id = ? AND r.done = 1 AND r.practice = ? AND ${REVEALED_NOW}`,
      userId,
      practice ? 1 : 0
    )
    return { readings, total: total?.n ?? 0 }
  })

export const ReadingsHandlers = HttpApiBuilder.group(
  Api,
  "readings",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("openSession", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Sessions must start from the Simply Curious site." })
          const count = yield* withinHourlyLimit("session", SESSIONS_PER_IP_HOUR, tooManySessions)
          const id = yield* openSession(payload, yield* optionalUser)
          yield* count()
          return { id }
        }).pipe(provide))
      .handle("startReading", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Readings must start from the Simply Curious site." })
          const count = yield* withinHourlyLimit("reading", READINGS_PER_IP_HOUR, tooManyReadings)
          const id = yield* startReading(params.id, yield* optionalUser)
          yield* count()
          return { id }
        }).pipe(provide))
      .handle("image", ({ params, query }) =>
        Effect.gen(function*() {
          return yield* picture(params.id, query.step, yield* optionalUser)
        }).pipe(provide))
      .handle("statement", ({ params, query }) =>
        Effect.gen(function*() {
          return yield* openStatement(params.id, query.step, yield* optionalUser)
        }).pipe(provide))
      .handle("answer", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Answers must come from the Simply Curious site." })
          const result = yield* answerStep(params.id, payload.step, payload.strong, yield* optionalUser)
          if (payload.ms !== undefined) yield* recordTiming(params.id, payload.step, payload.ms, payload.slow === true)
          return result
        }).pipe(provide))
      .handle("enter", ({ params, payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Answers must come from the Simply Curious site." })
          return yield* enterLevel(params.id, payload.step, payload.level, yield* optionalUser)
        }).pipe(provide))
      .handle("endSession", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Sessions must end from the Simply Curious site." })
          return { readings: yield* endSession(params.id, yield* optionalUser) }
        }).pipe(provide))
      .handle("mine", () =>
        Effect.gen(function*() {
          const user = yield* CurrentUser
          return {
            real: yield* myReadings(user.id, false),
            practice: yield* myReadings(user.id, true)
          }
        }).pipe(provide))
  })
)
