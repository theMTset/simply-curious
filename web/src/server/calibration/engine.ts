// The calibration engine: one engine runs every session. It opens a session
// with its settings, picks each item from the session's source, serves the
// picture of each step, narrows the level on Strong and Weak answers
// (domain/narrowing), and reveals the item only once its reading is
// finished. Before then a caller gets ids, steps and pictures, nothing more.
//
// Seams for later steps: the source a session draws from (`sourceFor`; a
// real session draws from the less-calibrated pool of topics and, when
// signed in, members: `realCandidates`), what counts as official (`official`,
// `OFFICIAL`: real and signed in, with no failed baseline and no "no" on
// permission, and counted by COUNTING_RULE: guided, or typed in by an
// approved calibrator, in rules.ts), the
// kinds of item
// (items.ts: descriptions, read first while any need readings, since step
// 8; thread proposals since step 10, read only in a session calibrating
// their thread: proposals.ts) and the mode.
// Navigation mode (navigation.ts) narrows between columns instead of
// levels: it opens its own session (mode 'navigation'), which this engine
// never reads from (`sourceFor` has no source for it).
//
// Each step's picture is the sealed envelope (envelope.ts), in the
// session's version of the A/B test. A session revealed at the end keeps
// every finished item sealed until the session ends (`endSession`).
//
// A reading of a member (members.ts, step 9) keeps its narrowing state
// sealed in readings.member_state while it runs (the plain columns hold
// only the starting values), keeps no range once finished, and is revealed
// only as "a member": no name, no level, no range.
//
// Practice can also be read not blind: then there's no envelope, and each
// step's statement is shown openly (`openStatement`). Real sessions are
// always blind, and a blind reading's statement is never served in words.
import { Effect } from "effect"
import { answer, FIRST_CUT, firstProbe, isLevel, nextProbe, PRECISIONS, type Range, settle, startRange } from "#domain/narrowing"
import {
  type AnswerResult,
  INVALID_LEVEL,
  InvalidLevel,
  InvalidPrecision,
  InvalidSessionSettings,
  MAX_SESSION_ITEMS,
  NOT_A_CALIBRATOR,
  NotACalibrator,
  type Reading,
  NothingToCalibrate,
  ReadingUnavailable,
  SessionUnavailable,
  type SessionSettings,
  SIGN_IN_TO_CALIBRATE,
  SignInToCalibrate
} from "#domain/Reading"
import { all, Env, first, run } from "../Env.ts"
import { isApprovedCalibrator } from "../calibrators.ts"
import { randomHex } from "../tokens.ts"
import { settleItems } from "./descriptions.ts"
import { editCandidates, opinionCandidates } from "./opinions.ts"
import { mayReadProposal, settleProposals, threadProposals } from "./proposals.ts"
import { isMember } from "../threadMembers.ts"
import { official } from "./rules.ts"
import { chooseVersion, type EnvelopeVersion, envelopeFor, envelopeKey } from "./envelope.ts"
import {
  fillerThreshold,
  inPool,
  memberCandidates,
  memberSteps,
  openReadingState,
  recordMemberReading,
  sealReadingState
} from "./members.ts"
import {
  catalogTopics,
  descriptionsFirst,
  type Item,
  type ItemSource,
  isItemKind,
  itemKinds,
  lessCalibrated,
  PRACTICE_DECK,
  practiceDeck,
  THREAD_SCOPED
} from "./items.ts"

export { OFFICIAL, official, REVEALED_NOW } from "./rules.ts"

// Who is asking: the signed-in user, or null for an anonymous tester.
export type Tester = { readonly id: string } | null

interface SessionRow {
  readonly id: string
  readonly user_id: string | null
  readonly signed_in: number
  readonly kind: string
  readonly mode: string
  readonly precision: number
  readonly item_count: number
  readonly deck: string | null
  readonly blind: number | null
  readonly baseline_failed: number | null
  readonly permission_no: number | null
  readonly reveal: string
  readonly envelope_version: string | null
  readonly ended_at: string | null
  // The session's live reading: the only one that serves pictures and takes
  // answers. NULL between items.
  readonly reading_id: string | null
  // A session calibrating one thread's proposals (step 10).
  readonly thread_id: string | null
  // How the tester muscle tests, when known (db/migrations/0025).
  readonly method?: string | null
}

interface ReadingRow {
  readonly id: string
  readonly session_id: string | null
  readonly user_id: string | null
  readonly item_kind: string
  readonly item_ref: string
  readonly precision: number
  readonly lo: number
  readonly hi: number
  readonly threshold: number
  readonly above: number
  readonly answered: number
  readonly done: number
  readonly practice: number
  readonly blind: number | null
  readonly baseline_failed: number | null
  readonly permission_no: number | null
  readonly envelope_version: string | null
  // A running reading of a member: its range and threshold, sealed.
  readonly member_state: string | null
  // 'guided' (Strong and Weak, step by step) or 'hand' (a number typed in).
  readonly entry: string
  // 1 when its tester was an approved calibrator when it finished.
  readonly calibrator: number
}

const readingUnavailable = new ReadingUnavailable({ message: "This reading has ended. Start a new one." })
const sessionUnavailable = new SessionUnavailable({ message: "This session has ended. Start a new one." })

const randomBit = () => (crypto.getRandomValues(new Uint8Array(1))[0]! & 1) === 1
const now = () => new Date().toISOString()

// A signed-in tester's session or reading is theirs alone; an anonymous one
// belongs to whoever holds its id.
export const belongsTo = (owner: string | null, tester: Tester) => owner === null || owner === tester?.id

// What a real session can read: catalog topics, and the members in the
// pool (only in a signed-in session, and never the tester: members.ts),
// and opinion articles and their proposed edits (opinions.ts).
export const realCandidates = (tester: string | null) => [
  catalogTopics,
  memberCandidates(tester),
  opinionCandidates(tester),
  editCandidates(tester)
]

// Where a session's items come from, by its kind and mode. Practice always
// reads the practice deck, whatever deck a stored session names, so no
// session can read another deck.
// A real session reads descriptions that need readings first (step 8),
// then the less-calibrated pool. A session calibrating a thread reads only
// that thread's proposals (step 10).
const sourceFor = (session: Pick<SessionRow, "kind" | "mode" | "user_id" | "thread_id">): ItemSource | null => {
  if (session.mode !== "calibration") return null
  if (session.thread_id !== null) return session.kind === "real" ? threadProposals(session.thread_id, session.user_id) : null
  if (session.kind === "practice") return practiceDeck(PRACTICE_DECK)
  if (session.kind === "real") return descriptionsFirst(session.user_id, lessCalibrated(realCandidates(session.user_id)))
  return null
}

// Opens a session. Its settings are checked here. A practice session reads
// the practice deck, which must be big enough to offer, and is open to
// anyone; a real session needs a signed-in tester and draws from the
// catalog. The tester never chooses a deck or a category.
export const openSession = (settings: SessionSettings, tester: Tester) =>
  Effect.gen(function*() {
    if (!PRECISIONS.some((p) => p === settings.precision)) {
      return yield* new InvalidPrecision({ message: "Choose within 100, within 10 or exact." })
    }
    if (!Number.isInteger(settings.itemCount) || settings.itemCount < 1 || settings.itemCount > MAX_SESSION_ITEMS) {
      return yield* new InvalidSessionSettings({ message: `Choose from 1 to ${MAX_SESSION_ITEMS} items.` })
    }
    if (settings.reveal !== "each" && settings.reveal !== "end") {
      return yield* new InvalidSessionSettings({ message: "Choose to reveal after each reading or at the end." })
    }
    // Only practice can be read not blind.
    const blind = settings.blind !== false
    if (!blind && settings.kind !== "practice") {
      return yield* new InvalidSessionSettings({ message: "Real sessions are always blind." })
    }
    // Only a signed-in tester calibrates for real (Matt, 2026-12-18); no
    // approval or role is needed. Practice stays open to everyone.
    if (settings.kind === "real" && tester === null) {
      return yield* new SignInToCalibrate({ message: SIGN_IN_TO_CALIBRATE })
    }
    // Only a signed-in member calibrates a thread's proposals, in a real
    // session.
    const thread = settings.thread ?? null
    if (thread !== null && (settings.kind !== "real" || tester === null || !(yield* isMember(thread, tester.id)))) {
      return yield* new InvalidSessionSettings({ message: "Sign in and join the thread to calibrate its proposals." })
    }
    const deck = settings.kind === "practice" ? PRACTICE_DECK : null
    const source = sourceFor({ ...settings, user_id: tester?.id ?? null, thread_id: thread })
    // Check now that the source has something to read, so a session never
    // opens on an empty deck or pool.
    if (source === null || (yield* source.pick([])) === null) {
      return yield* new NothingToCalibrate({ message: "There's nothing to calibrate here just now. Please try again later." })
    }
    const id = randomHex(16)
    // The envelope's A/B test: half the blind sessions in each version, at
    // random. A not-blind session has no envelope.
    const version = blind ? chooseVersion(yield* Env) : null
    // The method the tester named, else a signed-in member's profile choice.
    const method = settings.method !== undefined
      ? settings.method
      : tester === null
      ? null
      : (yield* first<{ method: string | null }>("SELECT method FROM profiles WHERE user_id = ?", tester.id))?.method ?? null
    yield* run(
      `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, deck, blind,
         baseline_failed, permission_no, reveal, envelope_version, created_at, thread_id, method)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      tester?.id ?? null,
      tester === null ? 0 : 1,
      settings.kind,
      settings.mode,
      settings.precision,
      settings.itemCount,
      deck,
      blind ? 1 : 0,
      settings.baseline === "failed" ? 1 : settings.baseline === "passed" ? 0 : null,
      settings.permission === "weak" ? 1 : settings.permission === "strong" ? 0 : null,
      settings.reveal,
      version,
      now(),
      thread,
      method
    )
    return id
  })

// Starts the session's next reading and makes it the session's live one.
// While the live reading's item is unread, starting again (after a failure,
// or on purpose) reads that same item afresh and retires the old reading:
// the item changes only once a reading of it finishes, so restarting can't
// re-roll the item, and each item is finished once. Only finished readings
// count toward the session's items.
//
// The new reading is written first and then claimed as the live one with a
// compare-and-set, so concurrent starts can't fork the item: a start that
// loses the race drops its reading and tries again on the winner's item.
export const startReading = (sessionId: string, tester: Tester) =>
  Effect.gen(function*() {
    for (let attempt = 0; attempt < 3; attempt++) {
      const session = yield* first<SessionRow>("SELECT * FROM calibration_sessions WHERE id = ?", sessionId)
      if (session === null || session.ended_at !== null || !belongsTo(session.user_id, tester)) return yield* sessionUnavailable
      // A real session opened anonymously before sign-in was required (local
      // or dev data) reads no more: no new anonymous real reading is made.
      if (session.kind === "real" && session.user_id === null) return yield* sessionUnavailable
      const finished = yield* all<{ item_kind: string; item_ref: string; statement_id: number | null }>(
        "SELECT item_kind, item_ref, statement_id FROM readings WHERE session_id = ? AND done = 1",
        session.id
      )
      if (finished.length >= session.item_count) return yield* sessionUnavailable
      const read = finished.flatMap((r): Array<Item> =>
        isItemKind(r.item_kind) ? [{ kind: r.item_kind, ref: r.item_ref, statementId: r.statement_id }] : []
      )
      const live = session.reading_id === null ? null : yield* first<{
        id: string
        item_kind: string
        item_ref: string
        statement_id: number | null
        member_state: string | null
      }>("SELECT id, item_kind, item_ref, statement_id, member_state FROM readings WHERE id = ? AND done = 0", session.reading_id)
      const item: Item | null = live !== null && isItemKind(live.item_kind)
        ? { kind: live.item_kind, ref: live.item_ref, statementId: live.statement_id, ...(yield* ownerOf(live)) }
        : yield* (sourceFor(session)?.pick(read) ?? Effect.succeed(null))
      if (item === null) return yield* sessionUnavailable
      const id = randomHex(16)
      // A member's reading is sealed from its start, with whose it is
      // (members.ts); without the key or the member, it can't begin.
      const memberState = item.kind !== "member"
        ? null
        : item.owner === undefined
        ? null
        // Its first threshold is the narrowing method's, like any reading's.
        : yield* sealReadingState(id, { ...startState, threshold: firstProbe(session.precision), owner: item.owner, filler: false })
      if (item.kind === "member" && memberState === null) return yield* sessionUnavailable
      yield* run(
        `INSERT INTO readings (id, statement_id, user_id, precision, lo, hi, threshold, above, answered, done, created_at,
           session_id, item_kind, item_ref, signed_in, practice, envelope_version, blind, baseline_failed, permission_no,
           member_state, method)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
        item.statementId,
        session.user_id,
        session.precision,
        startRange.lo,
        startRange.hi,
        firstProbe(session.precision),
        randomBit() ? 1 : 0,
        now(),
        session.id,
        item.kind,
        item.ref,
        session.signed_in,
        session.kind === "practice" ? 1 : 0,
        session.envelope_version,
        // Sessions from before step 4 were all blind.
        session.blind === 0 ? 0 : 1,
        session.baseline_failed,
        session.permission_no,
        memberState,
        session.method ?? null
      )
      const claimed = yield* run(
        "UPDATE calibration_sessions SET reading_id = ? WHERE id = ? AND ended_at IS NULL AND reading_id IS ?",
        id,
        session.id,
        session.reading_id
      )
      if (claimed.meta.changes === 1) return id
      yield* run("DELETE FROM readings WHERE id = ? AND done = 0", id)
    }
    return yield* sessionUnavailable
  })

// The reading, if it is still running at `step`, belongs to the tester and,
// in a session, is the session's live reading. Anything else reads as
// unavailable.
const openReading = (id: string, step: number, tester: Tester) =>
  Effect.gen(function*() {
    if (!Number.isInteger(step)) return yield* readingUnavailable
    const reading = yield* first<ReadingRow & { readonly live: string | null; readonly reveal: string | null }>(
      `SELECT r.*, s.reading_id AS live, s.reveal AS reveal FROM readings r LEFT JOIN calibration_sessions s ON s.id = r.session_id
       WHERE r.id = ?`,
      id
    )
    if (reading === null || reading.done === 1 || reading.answered !== step || !belongsTo(reading.user_id, tester)) {
      return yield* readingUnavailable
    }
    if (reading.session_id !== null && reading.live !== reading.id) return yield* readingUnavailable
    if (!isItemKind(reading.item_kind)) return yield* readingUnavailable
    // A proposal is read only by a member of its thread, never its
    // proposer (step 10): someone removed mid-reading can't go on.
    if (reading.item_kind === "proposal" && !(yield* mayReadProposal(reading.item_ref, reading.user_id))) {
      return yield* readingUnavailable
    }
    if (reading.item_kind !== "member") {
      // The same pool check a member's reading makes (below), for every
      // real reading, so a member's steps take no longer than a topic's.
      if (reading.practice !== 1) yield* inPool(reading.user_id ?? "")
      return { ...reading, item_kind: reading.item_kind, owner: null, filler: false }
    }
    // A member's range and threshold, and whose reading it is, are sealed
    // while it runs. Without the member key, or once the member has left
    // the pool, it can't go on.
    const state = reading.member_state === null ? null : yield* openReadingState(reading.id, reading.member_state)
    if (state === null || !(yield* inPool(state.owner))) return yield* readingUnavailable
    return { ...reading, item_kind: reading.item_kind, ...state }
  })

// A running reading, opened for its next step.
type OpenReading = Effect.Success<ReturnType<typeof openReading>>

// Where every reading starts, and all a reading of a member shows in its
// plain columns.
const startState = { lo: startRange.lo, hi: startRange.hi, threshold: FIRST_CUT }

// The member a live reading of one is of, from its sealed state, so
// starting it again reads the same member; nothing for other kinds.
const ownerOf = (live: { readonly id: string; readonly item_kind: string; readonly member_state: string | null }) =>
  Effect.gen(function*() {
    if (live.item_kind !== "member" || live.member_state === null) return {}
    const state = yield* openReadingState(live.id, live.member_state)
    return state === null ? {} : { owner: state.owner }
  })

// The version a reading's envelope is in. Readings from before the
// envelope have none; they read as A, which carries nothing of the item.
const versionOf = (reading: Pick<ReadingRow, "envelope_version">): EnvelopeVersion =>
  reading.envelope_version === "B" ? "B" : "A"

// The step's picture: the sealed envelope, the same file size for every
// item. In version B the step's words are sealed inside it; in version A
// it carries nothing of them. The same picture however often it's asked for.
// A version B reading is refused when the server has no key to seal with.
export const picture = (readingId: string, step: number, tester: Tester) =>
  Effect.gen(function*() {
    const reading = yield* openReading(readingId, step, tester)
    // A not-blind reading has no envelope: its statement is shown openly.
    if (reading.blind === 0) return yield* readingUnavailable
    const words = yield* itemKinds[reading.item_kind].word(reading.item_ref, reading.above === 1, reading.threshold)
    if (words === null) return yield* readingUnavailable
    const version = versionOf(reading)
    const key = envelopeKey(yield* Env)
    if (version === "B" && key === null) return yield* readingUnavailable
    return yield* envelopeFor(version, reading.id, reading.answered, words, key)
  })

// Not-blind practice only: the step's statement, in words. Every other
// reading is blind (blind practice and every real reading), and its words
// are never served: it reads as unavailable. Only a practice deck's
// statement is ever served, so no catalog topic (or, later, member,
// description or proposal) can reach the browser this way, whatever a
// future source puts in a not-blind session.
export const openStatement = (readingId: string, step: number, tester: Tester) =>
  Effect.gen(function*() {
    const reading = yield* openReading(readingId, step, tester)
    if (reading.blind !== 0 || reading.practice !== 1 || reading.item_kind !== "practice") return yield* readingUnavailable
    const words = yield* itemKinds[reading.item_kind].word(reading.item_ref, reading.above === 1, reading.threshold)
    if (words === null) return yield* readingUnavailable
    return { words }
  })

// Records Strong or Weak for the step. Each update claims the step it
// answers, so two answers to one step can't both count. The last answer
// first releases the session's live reading (so a restart racing it can't
// carry the item on past its reveal), then finishes the reading, closes the
// session when its items are all read, and reveals the item. In a session
// revealed at the end, the item stays sealed: the answer says only that
// the reading is done.
export const answerStep = (readingId: string, step: number, strong: boolean, tester: Tester) =>
  Effect.gen(function*() {
    const reading = yield* openReading(readingId, step, tester)
    const member = reading.item_kind === "member"
    // A member reading's filler steps (below) leave its range as it is.
    const range = reading.filler
      ? { lo: reading.lo, hi: reading.hi }
      : answer(reading, { threshold: reading.threshold, above: reading.above === 1 }, strong)
    const answered = reading.answered + 1
    const narrowing = nextProbe({ range, precision: reading.precision, answered })
    // A member reading always takes the most steps its precision can need:
    // how many it took would otherwise tell the tester whether the member
    // is below 200 (a range 200 wide narrows in fewer steps than one 800
    // wide). Once narrowed, the steps left test sealed filler statements,
    // whose answers change nothing.
    const next = !member ? narrowing : answered >= memberSteps(reading.precision) ? null : narrowing ?? fillerThreshold()
    if (next !== null) {
      // A member's new range and threshold are sealed; the plain columns
      // keep the start.
      const sealed = member && reading.owner !== null
        ? yield* sealReadingState(reading.id, {
          lo: range.lo,
          hi: range.hi,
          threshold: next,
          owner: reading.owner,
          filler: narrowing === null
        })
        : null
      if (member && sealed === null) return yield* readingUnavailable
      const plain = member ? startState : { ...range, threshold: next }
      const claimed = yield* run(
        "UPDATE readings SET lo = ?, hi = ?, threshold = ?, above = ?, answered = ?, member_state = ? WHERE id = ? AND answered = ? AND done = 0",
        plain.lo,
        plain.hi,
        plain.threshold,
        randomBit() ? 1 : 0,
        answered,
        sealed,
        reading.id,
        reading.answered
      )
      if (claimed.meta.changes !== 1) return yield* readingUnavailable
      return { _tag: "Next", step: answered } satisfies AnswerResult
    }
    return yield* finish(reading, settle(range), answered, "guided")
  })

// How long an answer took and whether it came after the walkthrough's
// "trust the first one" window (db/migrations/0025). Recorded only after the
// answer itself was accepted, once per step; a reading whose page doesn't
// measure it sends nothing. The time is clamped to 0 to 10 minutes.
export const recordTiming = (readingId: string, step: number, ms: number, slow: boolean) =>
  run(
    "INSERT OR IGNORE INTO reading_answers (reading_id, step, ms, slow, created_at) VALUES (?, ?, ?, ?, ?)",
    readingId,
    step,
    Math.max(0, Math.min(600_000, Math.round(ms))),
    slow ? 1 : 0,
    now()
  ).pipe(Effect.asVoid)

// "Enter a number" (Matt, 2026-12-18): the tester found the level on their
// own and types it in. It finishes the reading at this step exactly as the
// last Strong or Weak would (`finish`): released, counted where official,
// revealed now or at the session's end. The reading is kept as that one
// number at precision 1 (exact), tagged 'hand'. The number is checked
// against the whole scale only, never the range so far (a member's is
// sealed), so a refusal says nothing of the item.
//
// Only approved calibrators may type a number (Matt, 2026-12-18: "random
// visitors shouldn't be able to just start typing numbers in"), in
// practice too. Anyone else is refused before the reading is looked at,
// with the same `NotACalibrator` for every reading, id and step, so the
// refusal says nothing of the item either.
export const enterLevel = (readingId: string, step: number, level: number, tester: Tester) =>
  Effect.gen(function*() {
    if (!(yield* isApprovedCalibrator(tester?.id ?? null))) return yield* new NotACalibrator({ message: NOT_A_CALIBRATOR })
    if (!isLevel(level)) return yield* new InvalidLevel({ message: INVALID_LEVEL })
    const reading = yield* openReading(readingId, step, tester)
    return yield* finish({ ...reading, precision: 1 }, { lo: level, hi: level }, reading.answered, "hand")
  })

// Finishes a reading with its settled range: the shared end of a guided
// reading's last answer and of a number entered by hand. The update claims
// the step it answers, so two finishes can't both count.
const finish = (
  reading: OpenReading,
  range: Range,
  answered: number,
  entry: "guided" | "hand"
) =>
  Effect.gen(function*() {
    const member = reading.item_kind === "member"
    // Whether the tester is an approved calibrator now, kept on the reading
    // (migration 0016) for the counting rule (rules.ts) and the histogram's
    // "Approved calibrators" view. Every finish asks, whatever the item.
    const calibrator = (yield* isApprovedCalibrator(reading.user_id)) ? 1 : 0
    // The reading as the counting rule sees it once finished.
    const counted = { ...reading, entry, calibrator }
    if (reading.session_id !== null) {
      const released = yield* run(
        "UPDATE calibration_sessions SET reading_id = NULL WHERE id = ? AND reading_id = ?",
        reading.session_id,
        reading.id
      )
      if (released.meta.changes !== 1) return yield* readingUnavailable
    }
    const finishedAt = now()
    // A finished reading of a member keeps no range, no threshold and no
    // count of statements (which hints at the range): only its band, sealed
    // in member_levels (below).
    const kept: Range & { readonly answered: number } = member ? { ...startRange, answered: 0 } : { ...range, answered }
    const claimed = yield* run(
      `UPDATE readings SET lo = ?, hi = ?, answered = ?, done = 1, finished_at = ?, member_state = NULL, precision = ?, entry = ?,
         calibrator = ?, threshold = CASE WHEN item_kind = 'member' THEN ? ELSE threshold END
       WHERE id = ? AND answered = ? AND done = 0`,
      kept.lo,
      kept.hi,
      kept.answered,
      finishedAt,
      reading.precision,
      entry,
      calibrator,
      FIRST_CUT,
      reading.id,
      reading.answered
    )
    if (claimed.meta.changes !== 1) return yield* readingUnavailable
    // Only the answer that finished the reading gets here, so it's counted
    // once. A member's reading goes to their sealed band, never item_stats.
    if (member) {
      if (official(counted)) yield* recordMemberReading(reading.item_ref, range.lo, range.hi)
    } else if (official(counted) && !THREAD_SCOPED.has(reading.item_kind)) {
      // A proposal's readings stay with its thread (step 10).
      yield* run(
        `INSERT INTO item_stats (item_kind, item_ref, reading_count, last_read_at) VALUES (?, ?, 1, ?)
         ON CONFLICT (item_kind, item_ref) DO UPDATE SET reading_count = reading_count + 1, last_read_at = excluded.last_read_at`,
        reading.item_kind,
        reading.item_ref,
        finishedAt
      )
    }
    if (reading.session_id !== null) {
      yield* run(
        `UPDATE calibration_sessions SET ended_at = ? WHERE id = ? AND ended_at IS NULL
           AND item_count <= (SELECT COUNT(*) FROM readings WHERE session_id = ? AND done = 1)`,
        finishedAt,
        reading.session_id,
        reading.session_id
      )
    }
    // A description's approval counts only revealed readings, so this
    // reading counts now unless its session reveals at the end and hasn't
    // ended; then endSession settles it.
    if (reading.item_kind === "description" && official(counted)) yield* settleItems([reading.item_ref])
    // Likewise a proposal's threshold: it may open now, before its reveal.
    if (reading.item_kind === "proposal" && official(counted)) yield* settleProposals([reading.item_ref])
    if (reading.reveal === "end") return { _tag: "Sealed" } satisfies AnswerResult
    return {
      _tag: "Finished",
      reading: yield* revealed({ ...reading, lo: range.lo, hi: range.hi, answered, entry })
    } satisfies AnswerResult
  })

// A finished reading, named. A member is revealed only as a member: no
// name, no level, no range, no id.
const revealed = (
  reading: Pick<ReadingRow, "item_kind" | "item_ref" | "lo" | "hi" | "answered" | "entry">
): Effect.Effect<Reading, never, Env> =>
  reading.item_kind === "member"
    ? Effect.succeed({ _tag: "MemberReading" } as const)
    : revealItem(reading.item_kind, reading.item_ref).pipe(Effect.map((item) => ({
      thing: item?.thing ?? "",
      reference: item?.reference ?? null,
      lo: reading.lo,
      hi: reading.hi,
      answered: reading.answered,
      ...(reading.entry === "hand" ? { byHand: true } : {})
    })))

// Ends the session, if it hasn't ended, and reveals its finished readings
// in the order they were read. Any reading under way is set aside: it is no
// longer the session's live reading, so it shows and takes nothing more.
export const endSession = (sessionId: string, tester: Tester) =>
  Effect.gen(function*() {
    const session = yield* first<SessionRow>("SELECT * FROM calibration_sessions WHERE id = ?", sessionId)
    if (session === null || !belongsTo(session.user_id, tester)) return yield* sessionUnavailable
    yield* run(
      "UPDATE calibration_sessions SET ended_at = COALESCE(ended_at, ?), reading_id = NULL WHERE id = ?",
      now(),
      session.id
    )
    const finished = yield* all<ReadingRow>(
      "SELECT * FROM readings WHERE session_id = ? AND done = 1 ORDER BY finished_at, rowid",
      session.id
    )
    // Its description readings are revealed now, so they count toward
    // approval (step 8).
    yield* settleItems(finished.filter((r) => r.item_kind === "description" && official(r)).map((r) => r.item_ref))
    // And its proposal readings, toward their thresholds (step 10).
    yield* settleProposals(finished.filter((r) => r.item_kind === "proposal" && official(r)).map((r) => r.item_ref))
    return yield* Effect.forEach(finished, revealed)
  })

// A finished reading's item, named, for the tester's own list.
export const revealItem = (kind: string, ref: string) =>
  isItemKind(kind) ? itemKinds[kind].reveal(ref) : Effect.succeed(null)
