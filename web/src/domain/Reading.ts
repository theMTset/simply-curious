import { Effect, Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api"
import { Forbidden, SessionAuth } from "./Auth.ts"
import { TestingMethod } from "./testingMethod.ts"

// A finished reading. Only now does the statement's text reach the browser.
export const LevelReading = Schema.Struct({
  thing: Schema.String,
  // The published level to compare with, if the deck has one.
  reference: Schema.NullOr(Schema.String),
  // Exact (one number) when lo === hi.
  lo: Schema.Int,
  hi: Schema.Int,
  answered: Schema.Int,
  // Typed in by hand ("Enter a number") rather than narrowed step by step.
  byHand: Schema.optionalKey(Schema.Boolean)
})
export type LevelReading = typeof LevelReading.Type

// A finished reading of a member (phase 5b step 9). It says only that the
// tester calibrated a member: no name, no level, no range, no id, and not
// how many statements it took (which hints at the range). A member's level
// is hidden from every person.
export const MemberReading = Schema.TaggedStruct("MemberReading", {})
export type MemberReading = typeof MemberReading.Type

// Member first: whatever else an object carried, a member reading encodes
// as its tag alone.
export const Reading = Schema.Union([MemberReading, LevelReading])
export type Reading = typeof Reading.Type

// How a member reading reads wherever it's shown.
export const MEMBER_REVEALED = "A member"

export const isMemberReading = (reading: object): reading is { readonly _tag: "MemberReading" } =>
  "_tag" in reading && reading._tag === "MemberReading"

// What an answer leads to: the next step, or the finished reading. In a
// session revealed at the end, a finished reading stays sealed: nothing of
// its item or level arrives until the session ends (`endSession`).
export const AnswerResult = Schema.Union([
  Schema.TaggedStruct("Next", { step: Schema.Int }),
  Schema.TaggedStruct("Finished", { reading: Reading }),
  Schema.TaggedStruct("Sealed", {})
])
export type AnswerResult = typeof AnswerResult.Type

export class ReadingError extends Schema.TaggedError<ReadingError>()("ReadingError", {
  reason: Schema.String
}) {}

// A finished reading kept on the signed-in reader's account, with its tags:
// read blind (sealed in its envelope) or openly (not-blind practice), and
// whether its session's baseline failed or permission tested "no". Tagged
// readings stay the tester's own; they never join the collective data.
const savedFields = {
  id: Schema.String,
  precision: Schema.Int,
  finishedAt: Schema.String,
  blind: Schema.Boolean,
  baselineFailed: Schema.Boolean,
  permissionNo: Schema.Boolean,
  byHand: Schema.Boolean
}
export const SavedLevelReading = Schema.Struct({ ...LevelReading.fields, ...savedFields })
export type SavedLevelReading = typeof SavedLevelReading.Type
// A reading of a member, on the tester's dashboard: that it was a member,
// with its tags, and nothing of the member.
export const SavedMemberReading = Schema.TaggedStruct("MemberReading", savedFields)
export type SavedMemberReading = typeof SavedMemberReading.Type
export const SavedReading = Schema.Union([SavedMemberReading, SavedLevelReading])
export type SavedReading = typeof SavedReading.Type

// The newest readings of one kind of session, and how many there are.
export const ReadingList = Schema.Struct({ readings: Schema.Array(SavedReading), total: Schema.Int })
export type ReadingList = typeof ReadingList.Type

// The signed-in reader's readings: real calibrations and practice, kept
// apart. Practice never joins the collective data.
export const MyReadings = Schema.Struct({ real: ReadingList, practice: ReadingList })
export type MyReadings = typeof MyReadings.Type

// Readings started per hour from one IP address.
export const READINGS_PER_IP_HOUR = 60
// Calibration sessions opened per hour from one IP address.
export const SESSIONS_PER_IP_HOUR = 20
// The most items one session can read.
export const MAX_SESSION_ITEMS = 10
// The fewest statements the practice deck needs before a practice session
// opens on it. A session picks the statement at random from the deck, so a
// session must never amount to choosing a statement.
export const MIN_DECK_STATEMENTS = 3
// How many finished readings `mine` lists of each kind, newest first.
export const MY_READINGS_LIMIT = 100

// The session's source has nothing to read: no practice deck seeded, or an
// empty pool.
export class NothingToCalibrate extends Schema.TaggedError<NothingToCalibrate>()(
  "NothingToCalibrate",
  { message: Schema.String },
  { httpApiStatus: 503 }
) {}

export class InvalidPrecision extends Schema.TaggedError<InvalidPrecision>()(
  "InvalidPrecision",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

// A number entered by hand that isn't a whole number from 0 to 1000. It
// says nothing of the item or the reading: the same for every reading.
export class InvalidLevel extends Schema.TaggedError<InvalidLevel>()(
  "InvalidLevel",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

export const INVALID_LEVEL = "Enter a whole number from 0 to 1000."

// Typing a number is only for approved calibrators (Matt, 2026-12-18): a
// site admin approves them. Anyone else is refused with this, the same for
// every reading, before the reading is looked at, so it says nothing of
// the item.
export class NotACalibrator extends Schema.TaggedError<NotACalibrator>()(
  "NotACalibrator",
  { message: Schema.String },
  { httpApiStatus: 403 }
) {}

export const NOT_A_CALIBRATOR = "Entering a number is for approved calibrators. Answer Strong or Weak instead."

export class TooManyReadings extends Schema.TaggedError<TooManyReadings>()(
  "TooManyReadings",
  { message: Schema.String },
  { httpApiStatus: 429 }
) {}

// A real (not practice) session needs a signed-in tester (Matt,
// 2026-12-18): sign-in is required to calibrate, though no approval is
// needed. Practice and the home page's demo stay open to everyone.
export class SignInToCalibrate extends Schema.TaggedError<SignInToCalibrate>()(
  "SignInToCalibrate",
  { message: Schema.String },
  { httpApiStatus: 401 }
) {}

export const SIGN_IN_TO_CALIBRATE = "Sign in to calibrate. It's free, and no approval is needed."

export class InvalidSessionSettings extends Schema.TaggedError<InvalidSessionSettings>()(
  "InvalidSessionSettings",
  { message: Schema.String },
  { httpApiStatus: 400 }
) {}

// No such session for this reader, or nothing left to read in it: unknown,
// another reader's, or every item read. All read the same.
export class SessionUnavailable extends Schema.TaggedError<SessionUnavailable>()(
  "SessionUnavailable",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

// A calibration session. One engine on the server runs every kind: it picks
// each item at random, serves its picture, narrows on Strong and Weak, then
// reveals. A practice session reads the practice deck's statements; a real
// session in calibration mode reads catalog topics by their title ("Human
// Design calibrates above 200"), drawn at random from the less-calibrated
// pool. Navigation mode has its own endpoints (Navigation.ts); description
// mode comes later. The settings never
// name an item, a deck or a category: the server picks.
export const SessionKind = Schema.Literals(["practice", "real"])
export type SessionKind = typeof SessionKind.Type
export const SessionMode = Schema.Literals(["calibration"])
export type SessionMode = typeof SessionMode.Type

// When the tester sees what they read: after each reading, or all of them
// once the session ends.
export const SessionReveal = Schema.Literals(["each", "end"])
export type SessionReveal = typeof SessionReveal.Type

// How the session's baseline check went: passed, failed (the tester went
// on anyway), or skipped. A failed baseline tags the session's readings and
// leaves them out of the collective data.
export const SessionBaseline = Schema.Literals(["passed", "failed", "skipped"])
export type SessionBaseline = typeof SessionBaseline.Type

// The tester's permission check: Strong or Weak ("no"), or null when not
// asked. A "no" tags the session's readings like a failed baseline.
export const SessionPermission = Schema.NullOr(Schema.Literals(["strong", "weak"]))
export type SessionPermission = typeof SessionPermission.Type

export const SessionSettings = Schema.Struct({
  kind: SessionKind,
  mode: SessionMode,
  precision: Schema.Int,
  // How many items the session reads, 1 to MAX_SESSION_ITEMS.
  itemCount: Schema.Int,
  reveal: SessionReveal,
  // Blind: each item sealed in its envelope. Practice may turn it off to
  // see each statement openly; a real session is always blind.
  blind: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(true))),
  baseline: SessionBaseline.pipe(Schema.withDecodingDefaultKey(Effect.succeed("skipped" as const))),
  permission: SessionPermission.pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
  // A real session that calibrates one thread's proposals (phase 5b step
  // 10), for a signed-in member of that thread; null for every other
  // session. It names the thread, never a proposal: the server picks each
  // at random among the thread's proposals, never the tester's own.
  thread: Schema.optionalKey(Schema.NullOr(Schema.String)),
  // How the tester muscle tests (domain/testingMethod.ts), when they say:
  // the walkthrough's method step. Left out, a signed-in member's profile
  // choice is used. Each reading of the session records it.
  method: Schema.optionalKey(Schema.NullOr(TestingMethod))
})
export type SessionSettings = typeof SessionSettings.Type

// No such reading for this reader, at this step: unknown, another reader's,
// finished, or out of step. All read the same, so nothing can be probed.
export class ReadingUnavailable extends Schema.TaggedError<ReadingUnavailable>()(
  "ReadingUnavailable",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

// The blind readings. Before the final answer a reading gives out only its
// id, its step and its picture, the sealed envelope: never the item, its id
// or its reference level. Every envelope file is the same size, whatever
// the item (domain/envelope.ts). In a session revealed at the end, nothing
// of any item arrives until the session ends. A tester chooses a session's settings, never an item:
// `openSession` and `startReading` take no statement, deck, topic or article
// id, and the server picks at random.
export const ReadingsGroup = HttpApiGroup.make("readings").add(
  HttpApiEndpoint.post("openSession", "/calibration-sessions", {
    payload: SessionSettings,
    success: Schema.Struct({ id: Schema.String }),
    error: [NothingToCalibrate, InvalidPrecision, InvalidSessionSettings, SignInToCalibrate, TooManyReadings, Forbidden]
  }),
  // The session's next reading, on an item the server picks. Starting again
  // before it's finished reads the same item afresh and retires the old
  // reading, so restarting can't change the item; only finished readings
  // count toward the session's items.
  HttpApiEndpoint.post("startReading", "/calibration-sessions/:id/readings", {
    params: { id: Schema.String },
    success: Schema.Struct({ id: Schema.String }),
    error: [SessionUnavailable, TooManyReadings, Forbidden]
  }),
  HttpApiEndpoint.get("image", "/readings/:id/image", {
    params: { id: Schema.String },
    query: { step: Schema.NumberFromString },
    success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array({ contentType: "image/png" })),
    error: ReadingUnavailable
  }),
  // Not-blind practice only: the step's statement, shown openly. Any other
  // reading (blind practice, every real reading) is refused, as unavailable.
  HttpApiEndpoint.get("statement", "/readings/:id/statement", {
    params: { id: Schema.String },
    query: { step: Schema.NumberFromString },
    success: Schema.Struct({ words: Schema.String }),
    error: ReadingUnavailable
  }),
  HttpApiEndpoint.post("answer", "/readings/:id/answer", {
    params: { id: Schema.String },
    // `ms`: how long the answer took, from the envelope showing to the tap;
    // `slow`: it came after the "trust the first one" window ran out. Only
    // the walkthrough sends them (db/migrations/0025).
    payload: Schema.Struct({
      step: Schema.Int,
      strong: Schema.Boolean,
      ms: Schema.optionalKey(Schema.Int),
      slow: Schema.optionalKey(Schema.Boolean)
    }),
    success: AnswerResult,
    error: [ReadingUnavailable, Forbidden]
  }),
  // "Enter a number" (Matt, 2026-12-18): for an approved calibrator (an
  // experienced muscle tester a site admin approved; anyone else gets
  // NotACalibrator, the same for every reading). At any step, the number they found finishes the reading,
  // exactly as its last Strong or Weak would: the item is revealed only
  // now (or, in a session revealed at the end, only when it ends). The
  // number is checked against the whole scale only, never the range so
  // far, so a refusal can't hint at where the item is.
  HttpApiEndpoint.post("enter", "/readings/:id/enter", {
    params: { id: Schema.String },
    payload: Schema.Struct({ step: Schema.Int, level: Schema.Number }),
    success: AnswerResult,
    error: [ReadingUnavailable, InvalidLevel, NotACalibrator, Forbidden]
  }),
  // Ends the session (it closes by itself once its items are all read) and
  // reveals its finished readings, in the order they were read. Any
  // reading under way is set aside. Asking again reveals them again.
  HttpApiEndpoint.post("endSession", "/calibration-sessions/:id/end", {
    params: { id: Schema.String },
    success: Schema.Struct({ readings: Schema.Array(Reading) }),
    error: [SessionUnavailable, Forbidden]
  }),
  HttpApiEndpoint.get("mine", "/readings/mine", { success: MyReadings }).middleware(SessionAuth)
)

// The readings endpoints alone, for the browser: the slice's client covers only
// these, and pages that don't use them don't load them. Same paths as `Api`.
export class ReadingsApi extends HttpApi.make("simply-curious-readings").add(ReadingsGroup).prefix("/api") {}
