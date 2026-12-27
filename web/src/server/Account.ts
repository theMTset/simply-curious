import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "#domain/Api"
import {
  emptyProfile,
  InvalidProfile,
  InvalidSessionDefaults,
  NOTIFICATIONS_LIMIT,
  PAST_RUNS_LIMIT,
  profileProblem,
  type ProfileVisibility,
  RunNotFound,
  UsernameTaken
} from "#domain/Account"
import { CurrentUser, Forbidden, sessionSecurity } from "#domain/Auth"
import { type SessionDefaults, sessionDefaultsProblem } from "#domain/sessionDefaults"
import { fromOwnOrigin } from "./Auth.ts"
import { markNoticesRead, memberNotices } from "./calibration/members.ts"
import { forgetFinishedRuns, forgetRun, pastRuns } from "./calibration/navigation.ts"
import { isApprovedCalibrator } from "./calibrators.ts"
import { Env, first, isAdmin, run } from "./Env.ts"
import { TESTING_METHODS } from "#domain/testingMethod"

interface ProfileRow {
  readonly first_name: string
  readonly username: string | null
  readonly location: string
  readonly bio: string
}

const readProfile = (userId: string) =>
  Effect.map(
    first<ProfileRow>("SELECT first_name, username, location, bio FROM profiles WHERE user_id = ?", userId),
    (row) =>
      row === null
        ? emptyProfile
        : { firstName: row.first_name, username: row.username ?? "", location: row.location, bio: row.bio }
  )

// Whether the member opted in to public readings (profiles.readings_public).
const readReadingsVisibility = (userId: string) =>
  Effect.map(
    first<{ readings_public: number }>("SELECT readings_public FROM profiles WHERE user_id = ?", userId),
    (row) => ({ public: row?.readings_public === 1 })
  )

// Which of their fields the member shows others (step 12). With no profile
// row, the defaults: names shown, location and bio hidden.
const readVisibility = (userId: string) =>
  Effect.map(
    first<{ show_first_name: number; show_username: number; show_location: number; show_bio: number }>(
      "SELECT show_first_name, show_username, show_location, show_bio FROM profiles WHERE user_id = ?",
      userId
    ),
    (row): ProfileVisibility =>
      row === null
        ? { firstName: true, username: true, location: false, bio: false }
        : {
          firstName: row.show_first_name === 1,
          username: row.show_username === 1,
          location: row.show_location === 1,
          bio: row.show_bio === 1
        }
  )

// Whether the member keeps their past navigation runs: on with no profile
// row (Matt, 2026-12-13). The column's own default is still 0 (0010; SQLite
// can't change a default without rebuilding the table), so every insert
// into profiles names keep_navigation_runs = 1 itself; see
// memberKeepsRuns in calibration/navigation.ts.
const readRunsChoice = (userId: string) =>
  Effect.map(
    first<{ keep_navigation_runs: number }>("SELECT keep_navigation_runs FROM profiles WHERE user_id = ?", userId),
    (row) => ({ keep: row === null || row.keep_navigation_runs === 1 })
  )

// How the member muscle tests (profiles.method; null with no row or none
// chosen). Anything the list no longer has reads as not chosen.
const readTestingMethod = (userId: string) =>
  Effect.map(
    first<{ method: string | null }>("SELECT method FROM profiles WHERE user_id = ?", userId),
    (row) => ({ method: TESTING_METHODS.find((m) => m.id === row?.method)?.id ?? null })
  )

const readPastRuns = (userId: string) => Effect.map(pastRuns(userId, PAST_RUNS_LIMIT), (runs) => ({ runs }))

// Whether the member is in the calibration pool (profiles.in_pool; on
// with no profile row).
const readPool = (userId: string) =>
  Effect.map(
    first<{ in_pool: number }>("SELECT in_pool FROM profiles WHERE user_id = ?", userId),
    (row) => ({ inPool: row === null || row.in_pool === 1 })
  )

// The member's notices, newest first, from their sealed row
// (calibration/members.ts). Only the kind and the day: never a band or a
// number.
const readNotifications = (userId: string) =>
  Effect.map(memberNotices(userId), (notices) => ({
    notifications: notices.slice(0, NOTIFICATIONS_LIMIT).map((notice, i) => ({
      id: `level-rose-${notices.length - i}`,
      kind: "levelRose" as const,
      createdOn: notice.on,
      read: notice.read
    }))
  }))

// The member's own saved session settings, or null until they save some.
const readSessionDefaults = (userId: string) =>
  Effect.map(
    first<{ precision: number; item_count: number; reveal: string; blind: number; animate: number; baseline: number }>(
      "SELECT precision, item_count, reveal, blind, animate, baseline FROM session_defaults WHERE user_id = ?",
      userId
    ),
    (row): SessionDefaults | null =>
      row === null
        ? null
        : {
          precision: row.precision,
          length: row.item_count,
          reveal: row.reveal === "each" ? "each" : "end",
          blind: row.blind === 1,
          animate: row.animate === 1,
          withBaseline: row.baseline === 1
        }
  )

// What the session setup needs of the member: their saved settings, and
// only their own approval and admin status.
const readCalibrationSetup = (user: { readonly id: string; readonly email: string }) =>
  Effect.gen(function*() {
    return {
      defaults: yield* readSessionDefaults(user.id),
      approvedCalibrator: yield* isApprovedCalibrator(user.id),
      admin: isAdmin(yield* Env, user.email)
    }
  })

export const AccountHandlers = HttpApiBuilder.group(
  Api,
  "account",
  Effect.fn(function*(handlers) {
    const env = yield* Env
    const provide = Effect.provideService(Env, env)
    return handlers
      .handle("profile", () => Effect.flatMap(CurrentUser, (user) => readProfile(user.id)).pipe(provide))
      .handle("saveProfile", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          const profile = {
            firstName: payload.firstName.trim(),
            username: payload.username.trim().toLowerCase(),
            location: payload.location.trim(),
            bio: payload.bio.trim()
          }
          const problem = profileProblem(profile)
          if (problem !== null) return yield* new InvalidProfile({ message: problem })
          if (profile.username !== "") {
            const taken = yield* first<{ user_id: string }>(
              "SELECT user_id FROM profiles WHERE username = ? AND user_id != ?",
              profile.username,
              user.id
            )
            if (taken !== null) return yield* new UsernameTaken({ message: "That username is taken. Try another." })
          }
          // The unique index settles a race between two members choosing
          // one name: the second write fails, and reads as taken.
          const saved = yield* Effect.exit(run(
            `INSERT INTO profiles (user_id, first_name, username, location, bio, keep_navigation_runs, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?)
             ON CONFLICT(user_id) DO UPDATE SET first_name = excluded.first_name, username = excluded.username,
               location = excluded.location, bio = excluded.bio, updated_at = excluded.updated_at`,
            user.id,
            profile.firstName,
            profile.username === "" ? null : profile.username,
            profile.location,
            profile.bio,
            new Date().toISOString()
          ))
          if (saved._tag === "Failure") return yield* new UsernameTaken({ message: "That username is taken. Try another." })
          return profile
        }).pipe(provide))
      .handle("readingsVisibility", () => Effect.flatMap(CurrentUser, (user) => readReadingsVisibility(user.id)).pipe(provide))
      .handle("saveReadingsVisibility", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          // A member with no profile yet gets an empty one holding the choice.
          yield* run(
            `INSERT INTO profiles (user_id, readings_public, keep_navigation_runs, updated_at) VALUES (?, ?, 1, ?)
             ON CONFLICT(user_id) DO UPDATE SET readings_public = excluded.readings_public, updated_at = excluded.updated_at`,
            user.id,
            payload.public ? 1 : 0,
            new Date().toISOString()
          )
          return yield* readReadingsVisibility(user.id)
        }).pipe(provide))
      .handle("profileVisibility", () => Effect.flatMap(CurrentUser, (user) => readVisibility(user.id)).pipe(provide))
      .handle("saveProfileVisibility", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          yield* run(
            `INSERT INTO profiles (user_id, show_first_name, show_username, show_location, show_bio, keep_navigation_runs, updated_at)
             VALUES (?, ?, ?, ?, ?, 1, ?)
             ON CONFLICT(user_id) DO UPDATE SET show_first_name = excluded.show_first_name, show_username = excluded.show_username,
               show_location = excluded.show_location, show_bio = excluded.show_bio, updated_at = excluded.updated_at`,
            user.id,
            payload.firstName ? 1 : 0,
            payload.username ? 1 : 0,
            payload.location ? 1 : 0,
            payload.bio ? 1 : 0,
            new Date().toISOString()
          )
          return yield* readVisibility(user.id)
        }).pipe(provide))
      .handle("navigationRunsChoice", () => Effect.flatMap(CurrentUser, (user) => readRunsChoice(user.id)).pipe(provide))
      .handle("testingMethod", () => Effect.flatMap(CurrentUser, (user) => readTestingMethod(user.id)).pipe(provide))
      .handle("saveTestingMethod", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          yield* run(
            `INSERT INTO profiles (user_id, method, keep_navigation_runs, updated_at) VALUES (?, ?, 1, ?)
             ON CONFLICT(user_id) DO UPDATE SET method = excluded.method, updated_at = excluded.updated_at`,
            user.id,
            payload.method,
            new Date().toISOString()
          )
          return yield* readTestingMethod(user.id)
        }).pipe(provide))
      .handle("saveNavigationRunsChoice", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          yield* run(
            `INSERT INTO profiles (user_id, keep_navigation_runs, updated_at) VALUES (?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET keep_navigation_runs = excluded.keep_navigation_runs, updated_at = excluded.updated_at`,
            user.id,
            payload.keep ? 1 : 0,
            new Date().toISOString()
          )
          // Off deletes the issues of their runs already finished or ended.
          if (!payload.keep) yield* forgetFinishedRuns(user.id)
          return yield* readRunsChoice(user.id)
        }).pipe(provide))
      .handle("navigationRuns", () => Effect.flatMap(CurrentUser, (user) => readPastRuns(user.id)).pipe(provide))
      .handle("deleteNavigationRun", ({ params }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          if (!(yield* forgetRun(user.id, params.id))) {
            return yield* new RunNotFound({ message: "That navigation run isn't on your dashboard." })
          }
          return yield* readPastRuns(user.id)
        }).pipe(provide))
      .handle("pool", () => Effect.flatMap(CurrentUser, (user) => readPool(user.id)).pipe(provide))
      .handle("savePool", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          yield* run(
            `INSERT INTO profiles (user_id, in_pool, keep_navigation_runs, updated_at) VALUES (?, ?, 1, ?)
             ON CONFLICT(user_id) DO UPDATE SET in_pool = excluded.in_pool, updated_at = excluded.updated_at`,
            user.id,
            payload.inPool ? 1 : 0,
            new Date().toISOString()
          )
          return yield* readPool(user.id)
        }).pipe(provide))
      .handle("notifications", () => Effect.flatMap(CurrentUser, (user) => readNotifications(user.id)).pipe(provide))
      .handle("readNotifications", () =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          yield* markNoticesRead(user.id)
          return yield* readNotifications(user.id)
        }).pipe(provide))
      .handle("calibrationSetup", () => Effect.flatMap(CurrentUser, readCalibrationSetup).pipe(provide))
      .handle("saveSessionDefaults", ({ payload }) =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Changes must come from the Simply Curious site." })
          const user = yield* CurrentUser
          const problem = sessionDefaultsProblem(payload)
          if (problem !== null) return yield* new InvalidSessionDefaults({ message: problem })
          yield* run(
            `INSERT INTO session_defaults (user_id, precision, item_count, reveal, blind, animate, baseline, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET precision = excluded.precision, item_count = excluded.item_count,
               reveal = excluded.reveal, blind = excluded.blind, animate = excluded.animate, baseline = excluded.baseline,
               updated_at = excluded.updated_at`,
            user.id,
            payload.precision,
            payload.length,
            payload.reveal,
            payload.blind ? 1 : 0,
            payload.animate ? 1 : 0,
            payload.withBaseline ? 1 : 0,
            new Date().toISOString()
          )
          return yield* readCalibrationSetup(user)
        }).pipe(provide))
      .handle("signOutEverywhere", () =>
        Effect.gen(function*() {
          if (!(yield* fromOwnOrigin)) return yield* new Forbidden({ message: "Sign-out must come from the Simply Curious site." })
          const user = yield* CurrentUser
          yield* run("DELETE FROM sessions WHERE user_id = ?", user.id)
          yield* HttpApiBuilder.securitySetCookie(sessionSecurity, "", { path: "/", sameSite: "lax", maxAge: 0 })
          return { signedOut: true }
        }).pipe(provide))
  })
)
