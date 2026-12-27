import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { Forbidden, SessionAuth } from "./Auth.ts"
import { SessionDefaults } from "./sessionDefaults.ts"
import { TestingMethodChoice } from "./testingMethod.ts"

// What a member tells the community about themselves. Every field may be
// empty; a username, once set, is unique.
export const Profile = Schema.Struct({
  firstName: Schema.String,
  username: Schema.String,
  location: Schema.String,
  bio: Schema.String
})
export type Profile = typeof Profile.Type

export const emptyProfile: Profile = { firstName: "", username: "", location: "", bio: "" }

export const PROFILE_LIMITS = { firstName: 60, username: 20, location: 80, bio: 600 } as const
export const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/

// The first problem with a profile, or null when it can be saved. Shared by
// the settings form and the Worker.
export const profileProblem = (profile: Profile): string | null => {
  if (profile.username !== "" && !USERNAME_PATTERN.test(profile.username)) {
    return "A username is 3 to 20 lowercase letters, numbers or underscores."
  }
  for (const field of ["firstName", "location", "bio"] as const) {
    if (profile[field].length > PROFILE_LIMITS[field]) {
      return `Keep the ${field === "firstName" ? "first name" : field} to ${PROFILE_LIMITS[field]} characters.`
    }
  }
  return null
}

export class InvalidProfile extends Schema.TaggedError<InvalidProfile>()(
  "InvalidProfile",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

export class UsernameTaken extends Schema.TaggedError<UsernameTaken>()(
  "UsernameTaken",
  { message: Schema.String },
  { httpApiStatus: 409 }
) {}

// Whether the member's real readings are public. Off by default: every
// real reading joins the shared data anonymously, and only its tester sees
// it as theirs, on their dashboard. With it on, an item's stats also list
// the member's readings of it under their public name (their username, else
// their first name).
export const ReadingsVisibility = Schema.Struct({ public: Schema.Boolean })
export type ReadingsVisibility = typeof ReadingsVisibility.Type

// Whether the member is in the random pool real sessions draw from (phase
// 5b step 9). On by default: shown as on at sign-up, where they can turn it
// off and still continue, and changeable in Settings. Their level is hidden
// from every person, them included.
export const PoolMembership = Schema.Struct({ inPool: Schema.Boolean })
export type PoolMembership = typeof PoolMembership.Type

// Which of their profile fields a member lets others see (phase 5b step
// 12). Names are shown and location and bio hidden until the member
// chooses otherwise, which keeps what others saw before. With neither name
// shown, others see "A member". The member always sees every field of
// their own in Settings.
export const ProfileVisibility = Schema.Struct({
  firstName: Schema.Boolean,
  username: Schema.Boolean,
  location: Schema.Boolean,
  bio: Schema.Boolean
})
export type ProfileVisibility = typeof ProfileVisibility.Type

export const defaultVisibility: ProfileVisibility = { firstName: true, username: true, location: false, bio: false }

// Whether the member keeps their past navigation runs (each run's issue and
// the article it found) on their dashboard, seen only by them. On by
// default (Matt, 2026-12-13). Off, a run's issue is deleted as soon as it
// finishes or ends, and the whole run a day after its last activity.
// Turning it off deletes the issues of their runs already finished.
export const NavigationRunsChoice = Schema.Struct({ keep: Schema.Boolean })
export type NavigationRunsChoice = typeof NavigationRunsChoice.Type

// One of the member's past navigation runs, kept on their dashboard: the
// issue they named and the article it found. Only ever sent to the member
// whose run it is.
export const PastNavigationRun = Schema.Struct({
  id: Schema.String,
  issue: Schema.String,
  article: Schema.Struct({ id: Schema.String, title: Schema.String }),
  finishedAt: Schema.String
})
export type PastNavigationRun = typeof PastNavigationRun.Type

export const PastNavigationRuns = Schema.Struct({ runs: Schema.Array(PastNavigationRun) })
export type PastNavigationRuns = typeof PastNavigationRuns.Type

// How many past runs the dashboard lists, newest first.
export const PAST_RUNS_LIMIT = 50

export class RunNotFound extends Schema.TaggedError<RunNotFound>()(
  "RunNotFound",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

// A notice for the member. The only kind: their calibrated level rose a
// band. It never says which band, or any number. `createdOn` is the day.
export const Notification = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("levelRose"),
  createdOn: Schema.String,
  read: Schema.Boolean
})
export type Notification = typeof Notification.Type

export const Notifications = Schema.Struct({ notifications: Schema.Array(Notification) })
export type Notifications = typeof Notifications.Type

// How many notices the member sees, newest first.
export const NOTIFICATIONS_LIMIT = 20

// What the session setup needs to know of the signed-in member (Matt,
// 2026-12-18): their saved default settings, if any, and whether they may
// type a number ("Enter a number", for approved calibrators only). It is
// about the member alone: no one learns from it whether anyone else is
// approved. `admin` says whether they're a site admin, so Settings can link
// the admin page; it names no one.
export const CalibrationSetup = Schema.Struct({
  defaults: Schema.NullOr(SessionDefaults),
  approvedCalibrator: Schema.Boolean,
  admin: Schema.Boolean
})
export type CalibrationSetup = typeof CalibrationSetup.Type

export class InvalidSessionDefaults extends Schema.TaggedError<InvalidSessionDefaults>()(
  "InvalidSessionDefaults",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

// The signed-in member's own account. Every endpoint needs a session.
export const AccountGroup = HttpApiGroup.make("account").add(
  HttpApiEndpoint.get("profile", "/account/profile", { success: Profile }),
  HttpApiEndpoint.put("saveProfile", "/account/profile", {
    payload: Profile,
    success: Profile,
    error: [InvalidProfile, UsernameTaken, Forbidden]
  }),
  HttpApiEndpoint.get("readingsVisibility", "/account/readings-visibility", { success: ReadingsVisibility }),
  HttpApiEndpoint.put("saveReadingsVisibility", "/account/readings-visibility", {
    payload: ReadingsVisibility,
    success: ReadingsVisibility,
    error: Forbidden
  }),
  HttpApiEndpoint.get("profileVisibility", "/account/profile-visibility", { success: ProfileVisibility }),
  HttpApiEndpoint.put("saveProfileVisibility", "/account/profile-visibility", {
    payload: ProfileVisibility,
    success: ProfileVisibility,
    error: Forbidden
  }),
  HttpApiEndpoint.get("navigationRunsChoice", "/account/navigation-runs-choice", { success: NavigationRunsChoice }),
  // How the member muscle tests (domain/testingMethod.ts); null until chosen.
  HttpApiEndpoint.get("testingMethod", "/account/testing-method", { success: TestingMethodChoice }),
  HttpApiEndpoint.put("saveTestingMethod", "/account/testing-method", {
    payload: TestingMethodChoice,
    success: TestingMethodChoice,
    error: Forbidden
  }),
  // Turning it off also deletes the issues of the member's finished runs.
  HttpApiEndpoint.put("saveNavigationRunsChoice", "/account/navigation-runs-choice", {
    payload: NavigationRunsChoice,
    success: NavigationRunsChoice,
    error: Forbidden
  }),
  // The member's own past navigation runs whose issue is kept.
  HttpApiEndpoint.get("navigationRuns", "/account/navigation-runs", { success: PastNavigationRuns }),
  // Deletes one of the member's finished runs whole (Matt, 2026-12-13): the
  // run and its navigation session. The list comes back without it.
  HttpApiEndpoint.delete("deleteNavigationRun", "/account/navigation-runs/:id", {
    params: { id: Schema.String },
    success: PastNavigationRuns,
    error: [RunNotFound, Forbidden]
  }),
  HttpApiEndpoint.get("pool", "/account/pool", { success: PoolMembership }),
  HttpApiEndpoint.put("savePool", "/account/pool", {
    payload: PoolMembership,
    success: PoolMembership,
    error: Forbidden
  }),
  HttpApiEndpoint.get("notifications", "/account/notifications", { success: Notifications }),
  // Marks every notice read.
  HttpApiEndpoint.post("readNotifications", "/account/notifications/read", {
    success: Notifications,
    error: Forbidden
  }),
  HttpApiEndpoint.get("calibrationSetup", "/account/calibration-setup", { success: CalibrationSetup }),
  // Saves the member's own default session settings, used for every new
  // session they set up.
  HttpApiEndpoint.put("saveSessionDefaults", "/account/session-defaults", {
    payload: SessionDefaults,
    success: CalibrationSetup,
    error: [InvalidSessionDefaults, Forbidden]
  }),
  // Ends every session of this member, on every device, this one included.
  HttpApiEndpoint.post("signOutEverywhere", "/account/signout-all", {
    success: Schema.Struct({ signedOut: Schema.Boolean }),
    error: Forbidden
  })
).middleware(SessionAuth)

// The account endpoints alone, for the browser: the slice's client covers only
// these, and pages that don't use them don't load them. Same paths as `Api`.
export class AccountApi extends HttpApi.make("simply-curious-account").add(AccountGroup).prefix("/api") {}
