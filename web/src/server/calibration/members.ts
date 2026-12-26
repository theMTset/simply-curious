// Members as calibration items (PORT-PLAN phase 5b step 9).
//
// A member's level is hidden from every person: the member, admins and the
// site owner. No endpoint or page returns it, in any form: not a number, a
// range or a band. What protects it here:
//
//  - Pseudonyms. A reading of a member is filed under a keyed pseudonym
//    (`pseudonymOf`: an HMAC of the user id under a subkey of the MEMBER_KEY
//    Worker secret), never the user id. Nothing in the database links a
//    pseudonym to a user in plain form; only the Worker, holding the key,
//    can work it out (by hashing each member's id in turn).
//  - Sealed at rest. While a reading of a member runs, its narrowing state
//    (range and threshold) is sealed with AES-GCM in readings.member_state;
//    the plain columns keep only the starting values. When it finishes, the
//    reading keeps no range at all: its band goes, sealed, into the member's
//    row in member_levels, and member_state is cleared.
//  - Coarse bands only. A member's row holds how many of their readings fell
//    in each of Hawkins' three bands (`BANDS`) and the highest band they've
//    been told about: never a number or a range.
//  - Rise only. A member is told only that their level rose a band, and
//    only when their band passes the highest one they've been told about:
//    never the band, never a number, and never that it fell. The notice is
//    kept inside the member's sealed row (`memberNotices`), never in plain
//    form: a plain row naming the member would tell anyone reading the
//    database that they rose, and link their pseudonym to them by its day.
//  - Group stats only for groups of at least GROUP_MIN members, with noise
//    (`groupBandCounts`). Nothing needs them yet, so no endpoint serves them.
//
// Without MEMBER_KEY (outside localhost) no member is in the pool, and a
// reading of a member already under way can't go on.
//
// LATER, not built: splitting the key so no one person can unlock it.
//
// Plainly: whoever can change and deploy the code could still reach the
// levels (the Worker holds the key while it runs). These protections make
// that harder and visible, not impossible.
import { Effect } from "effect"
import { answer, CEILING, nextProbe, type Range, startRange, STEP, wordStatement } from "#domain/narrowing"
import { all, Env, first, isLocalOrigin, run } from "../Env.ts"
import type { Candidates } from "./items.ts"

// The key local development and tests use, in place of MEMBER_KEY: base64
// of the 32 ASCII bytes below. Not secret, so it's honoured only on a
// localhost APP_ORIGIN, never in production, even if MEMBER_KEY is set to it.
export const DEV_MEMBER_KEY = btoa("dev-only-NOT-SECRET-member-level")

const keyBytes = (base64: string): Uint8Array | null => {
  try {
    const bytes = Uint8Array.from(atob(base64.trim()), (c) => c.charCodeAt(0))
    return bytes.length === 32 ? bytes : null
  } catch {
    return null
  }
}

type KeyEnv = Pick<Env["Service"], "memberKey" | "origin"> & { readonly envelopeKey?: string | null }

// The member key: MEMBER_KEY when it's a real 256-bit key of its own, else
// the dev key on a localhost APP_ORIGIN, else none. A MEMBER_KEY that is
// the same secret as ENVELOPE_KEY is refused: whoever holds the envelope
// key would hold the members' levels too, and the two are meant to be
// kept (and later split) apart.
export const memberKeyBytes = (env: KeyEnv): Uint8Array | null => {
  const configured = env.memberKey === null ? null : keyBytes(env.memberKey)
  const shared = env.envelopeKey != null && env.envelopeKey.trim() === env.memberKey?.trim()
  if (configured !== null && !shared && env.memberKey?.trim() !== DEV_MEMBER_KEY) return configured
  return isLocalOrigin(env.origin) ? keyBytes(DEV_MEMBER_KEY) : null
}

// Three subkeys from the one secret, with HKDF, one for each use: the
// pseudonym (HMAC-SHA256), the member's sealed band (AES-GCM) and a running
// reading's sealed state (AES-GCM).
export interface MemberKeys {
  readonly pseudonym: CryptoKey
  readonly level: CryptoKey
  readonly state: CryptoKey
}

const derived = new Map<string, Promise<MemberKeys>>()

const deriveKeys = (key: Uint8Array): Promise<MemberKeys> => {
  const id = btoa(String.fromCharCode(...key))
  const cached = derived.get(id)
  if (cached !== undefined) return cached
  const made = (async () => {
    const master = await crypto.subtle.importKey("raw", key as Uint8Array<ArrayBuffer>, "HKDF", false, ["deriveKey"])
    const params = (use: string) => ({
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(),
      info: new TextEncoder().encode(`simply-curious member ${use}`)
    })
    const aes = (use: string) => crypto.subtle.deriveKey(params(use), master, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"])
    return {
      pseudonym: await crypto.subtle.deriveKey(params("pseudonym"), master, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]),
      level: await aes("level"),
      state: await aes("state")
    }
  })()
  derived.set(id, made)
  return made
}

export const memberKeys = (env: KeyEnv): Effect.Effect<MemberKeys | null> => {
  const key = memberKeyBytes(env)
  return key === null ? Effect.succeed(null) : Effect.promise(() => deriveKeys(key))
}

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")

// A member's pseudonym: the same for the same member under the same key.
export const pseudonymOf = async (keys: MemberKeys, userId: string): Promise<string> =>
  hex(new Uint8Array(await crypto.subtle.sign("HMAC", keys.pseudonym, new TextEncoder().encode(`member:${userId}`))))

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

// Seals a value with AES-GCM under `key`, bound to `context` (the
// additional data), with a random nonce: base64 of the nonce and the
// sealed bytes. `open` returns null for anything that doesn't open.
const seal = async (key: CryptoKey, context: string, value: unknown): Promise<string> => {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(context) },
      key,
      new TextEncoder().encode(JSON.stringify(value))
    )
  )
  const out = new Uint8Array(12 + sealed.length)
  out.set(iv)
  out.set(sealed, 12)
  return toBase64(out)
}

const open = async (key: CryptoKey, context: string, text: string): Promise<unknown> => {
  try {
    const bytes = fromBase64(text)
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12), additionalData: new TextEncoder().encode(context) },
      key,
      bytes.subarray(12) as Uint8Array<ArrayBuffer>
    )
    return JSON.parse(new TextDecoder().decode(plain)) as unknown
  } catch {
    return null
  }
}

// Hawkins' bands on his Map of Consciousness (domain/hawkins.ts): force,
// below 200 (Shame to Pride); power, 200 to 499 (Courage to Reason); and
// the high levels, 500 and up (Love, Joy, Peace, Enlightenment). The only
// resolution a member's level is kept at.
export const BANDS = [
  { name: "force", from: 0 },
  { name: "power", from: 200 },
  { name: "high", from: 500 }
] as const

// The band a finished reading's range falls in, by its midpoint (an exact
// reading, lo === hi, by its number).
export const bandOf = (lo: number, hi: number): number => {
  const mid = (lo + hi) / 2
  let band = 0
  BANDS.forEach((b, i) => {
    if (mid >= b.from) band = i
  })
  return band
}

// A notice that the member's level rose: the day only, and whether they've
// seen it. Never the band.
export interface Notice {
  readonly on: string
  readonly read: boolean
}

// What member_levels keeps for a member, sealed: how many official readings
// fell in each band, the highest band they've been told about (null until
// their band is first settled), and their notices (at most two: there are
// only two rises from the lowest band).
export interface MemberState {
  readonly counts: ReadonlyArray<number>
  readonly told: number | null
  readonly notices: ReadonlyArray<Notice>
}

export const emptyState: MemberState = { counts: BANDS.map(() => 0), told: null, notices: [] }

// A member's band is settled only once they have this many readings.
export const MIN_BAND_READINGS = 3

// The member's band: the median band of their readings (the lower one on a
// tie), or null with fewer than MIN_BAND_READINGS.
export const currentBand = (counts: ReadonlyArray<number>): number | null => {
  const total = counts.reduce((n, c) => n + c, 0)
  if (total < MIN_BAND_READINGS) return null
  const middle = Math.ceil(total / 2)
  let seen = 0
  for (let band = 0; band < counts.length; band++) {
    seen += counts[band]!
    if (seen >= middle) return band
  }
  return null
}

// The state after one more reading in `band` on day `on`, and whether the
// member is told their level rose: only when their band passes the highest
// one they've been told about (then a notice for `on` is added). The first
// settled band is noted without a word, and a fall is never told (so a
// later return isn't a rise either).
export const withReading = (
  state: MemberState,
  band: number,
  on: string
): { readonly state: MemberState; readonly rose: boolean } => {
  const counts = state.counts.map((c, i) => (i === band ? c + 1 : c))
  const now = currentBand(counts)
  const keep = { counts, told: state.told, notices: state.notices }
  if (now === null) return { state: keep, rose: false }
  if (state.told === null) return { state: { ...keep, told: now }, rose: false }
  return now > state.told
    ? { state: { counts, told: now, notices: [...state.notices, { on, read: false }] }, rose: true }
    : { state: keep, rose: false }
}

// A sealed state as it opened, or null if it isn't one. Rows sealed before
// notices were kept there read as having none.
const asState = (value: unknown): MemberState | null => {
  if (typeof value !== "object" || value === null) return null
  const { counts, notices = [], told } = value as Partial<MemberState>
  if (!Array.isArray(counts) || counts.length !== BANDS.length || !counts.every((c) => Number.isInteger(c) && c >= 0)) return null
  if (told !== null && !Number.isInteger(told)) return null
  if (!Array.isArray(notices) || !notices.every((n) => typeof n?.on === "string" && typeof n?.read === "boolean")) return null
  return { counts, told: told ?? null, notices }
}

// Seals a member's state into its member_levels form, bound to their
// pseudonym (exported for tests that seed a member's row).
export const sealMemberState = (keys: MemberKeys, pseudonym: string, state: MemberState) => seal(keys.level, pseudonym, state)

// The members in the random pool, with their pseudonyms. A member is in it
// unless they turned it off (profiles.in_pool = 0); one with no profile row
// is in it too. Empty without a member key.
export const poolMembers = Effect.gen(function*() {
  const keys = yield* memberKeys(yield* Env)
  if (keys === null) return []
  const users = yield* all<{ id: string }>(
    "SELECT u.id FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE COALESCE(p.in_pool, 1) = 1"
  )
  return yield* Effect.promise(() => Promise.all(users.map(async ({ id }) => ({ userId: id, pseudonym: await pseudonymOf(keys, id) }))))
})

// Whether this user is in the pool: one indexed query. A running reading
// knows its member's user id (sealed in its state), so checking it never
// scans the pool. The engine runs this same query for every real reading,
// a topic's too, so a member's picture costs the database no more than a
// topic's and can't be told apart by how long it takes.
export const inPool = (userId: string) =>
  first<{ in_pool: number }>(
    "SELECT COALESCE(p.in_pool, 1) AS in_pool FROM users u LEFT JOIN profiles p ON p.user_id = u.id WHERE u.id = ?",
    userId
  ).pipe(Effect.map((row) => row !== null && row.in_pool === 1))

// The members a real session can read: everyone in the pool but the
// tester. Only a signed-in session reads members, so a member never draws
// themselves (a signed-out tester could be anyone, the member included).
// Their counts for the less-calibrated pool come from member_levels, never
// item_stats. Each comes with their user id (`owner`), which the reading
// keeps sealed while it runs.
export const memberCandidates = (tester: string | null): Candidates => {
  const owned = Effect.gen(function*() {
    if (tester === null) return []
    return (yield* poolMembers).filter((m) => m.userId !== tester).map((m) => ({ ref: m.pseudonym, owner: m.userId }))
  })
  return {
    kind: "member",
    refs: Effect.map(owned, (members) => members.map((m) => m.ref)),
    owned,
    counts: all<{ pseudonym: string; reading_count: number }>("SELECT pseudonym, reading_count FROM member_levels").pipe(
      Effect.map((rows) => new Map(rows.map((row) => [row.pseudonym, row.reading_count])))
    )
  }
}

// How a member is worded inside the envelope: "Member #1a2b3c4d calibrates
// above 200." The label is the start of the pseudonym. No name: the
// tester holds in mind "the member sealed in this envelope", as with every
// sealed item, and the reveal never names the member, so the name is never
// needed. Even someone holding the envelope key learns only the pseudonym.
export const MEMBER_TEMPLATE = "Member {thing} calibrates {dir} {n}."
export const memberLabel = (pseudonym: string) => `#${pseudonym.slice(0, 8)}`

// The step's words for a member. The engine has already checked that the
// member is still in the pool (`inPool`, as it opens the reading), so a
// member who has left it can't be read on.
export const wordMember = (ref: string, above: boolean, threshold: number) =>
  Effect.succeed(wordStatement(MEMBER_TEMPLATE, memberLabel(ref), above, threshold))

// What a finished reading of a member shows: only that it was a member.
export { MEMBER_REVEALED } from "#domain/Reading"

// A running reading's narrowing state, sealed to that reading, with the
// member's user id (`owner`), so each step checks only that one member is
// still in the pool. Sealed from the reading's start; cleared when it
// finishes, so nothing kept links a pseudonym to a user.
export interface ReadingState {
  readonly lo: number
  readonly hi: number
  readonly threshold: number
  readonly owner: string
  // Narrowed already: this step is filler (`memberSteps`).
  readonly filler: boolean
}

// How many steps a member reading takes at this precision: the most any
// reading can need, whatever the member's level, so the count tells the
// tester nothing (within 10, a level below 200 can narrow in 5 steps and
// one above takes up to 8; every member reading takes 8: 4 within 100, 12
// exact). Follows `nextProbe`, whichever narrowing method is in use.
const stepsByPrecision = new Map<number, number>()
export const memberSteps = (precision: number): number => {
  const known = stepsByPrecision.get(precision)
  if (known !== undefined) return known
  const depth = (range: Range, answered: number): number => {
    const threshold = nextProbe({ range, precision, answered })
    if (threshold === null) return answered
    return Math.max(...[true, false].map((strong) => depth(answer(range, { threshold, above: true }, strong), answered + 1)))
  }
  const steps = depth(startRange, 0)
  stepsByPrecision.set(precision, steps)
  return steps
}

// A filler step's threshold: anywhere on the scale's grid, at random. Its
// answer is ignored; it's sealed like any step, so it can't be told apart.
export const fillerThreshold = (): number =>
  STEP * (1 + (crypto.getRandomValues(new Uint32Array(1))[0]! % (CEILING / STEP - 1)))

export const sealReadingState = (readingId: string, state: ReadingState) =>
  Effect.gen(function*() {
    const keys = yield* memberKeys(yield* Env)
    if (keys === null) return null
    return yield* Effect.promise(() => seal(keys.state, `reading:${readingId}`, state))
  })

export const openReadingState = (readingId: string, sealed: string) =>
  Effect.gen(function*() {
    const keys = yield* memberKeys(yield* Env)
    if (keys === null) return null
    const value = yield* Effect.promise(() => open(keys.state, `reading:${readingId}`, sealed))
    if (typeof value !== "object" || value === null) return null
    const { filler, hi, lo, owner, threshold } = value as ReadingState
    return [lo, hi, threshold].every(Number.isInteger) && typeof owner === "string"
      ? { lo, hi, threshold, owner, filler: filler === true }
      : null
  })

const today = () => new Date().toISOString().slice(0, 10)

// Changes a member's sealed state with a compare-and-set, retrying while
// another change writes, so changes made at once all count. `change` gets
// the current state (emptyState with no row yet) and returns the next, or
// null to leave it. A row sealed under another key can't be read; it's left
// be. Returns the state written, or null.
const changeMemberState = (pseudonym: string, change: (state: MemberState) => MemberState | null) =>
  Effect.gen(function*() {
    const keys = yield* memberKeys(yield* Env)
    if (keys === null) return null
    for (let attempt = 0; attempt < 20; attempt++) {
      const row = yield* first<{ band_enc: string }>("SELECT band_enc FROM member_levels WHERE pseudonym = ?", pseudonym)
      const opened = row === null ? emptyState : asState(yield* Effect.promise(() => open(keys.level, pseudonym, row.band_enc)))
      if (opened === null) return null
      const next = change(opened)
      if (next === null) return null
      const sealed = yield* Effect.promise(() => seal(keys.level, pseudonym, next))
      const count = next.counts.reduce((n, c) => n + c, 0)
      const written = row === null
        ? yield* run(
          "INSERT INTO member_levels (pseudonym, band_enc, reading_count, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (pseudonym) DO NOTHING",
          pseudonym,
          sealed,
          count,
          today()
        )
        : yield* run(
          "UPDATE member_levels SET band_enc = ?, reading_count = ?, updated_at = ? WHERE pseudonym = ? AND band_enc = ?",
          sealed,
          count,
          today(),
          pseudonym,
          row.band_enc
        )
      if (written.meta.changes === 1) return next
    }
    return null
  })

// Adds a finished, official reading of a member to their sealed band; if
// their level rose a band, the notice goes into the same sealed row. The
// engine has checked, as it took the last answer, that the member is still
// in the pool.
export const recordMemberReading = (pseudonym: string, lo: number, hi: number) =>
  Effect.gen(function*() {
    const band = bandOf(lo, hi)
    const on = today()
    yield* changeMemberState(pseudonym, (state) => withReading(state, band, on).state)
  })

// The member's own notices, newest first: only that their level rose, and
// the day. Their row is found by their pseudonym, worked out from their id
// with the key; nothing else in the database names it.
export const memberNotices = (userId: string) =>
  Effect.gen(function*() {
    const keys = yield* memberKeys(yield* Env)
    if (keys === null) return []
    const pseudonym = yield* Effect.promise(() => pseudonymOf(keys, userId))
    const row = yield* first<{ band_enc: string }>("SELECT band_enc FROM member_levels WHERE pseudonym = ?", pseudonym)
    if (row === null) return []
    const state = asState(yield* Effect.promise(() => open(keys.level, pseudonym, row.band_enc)))
    return state === null ? [] : [...state.notices].reverse()
  })

// Marks every notice of the member read.
export const markNoticesRead = (userId: string) =>
  Effect.gen(function*() {
    const keys = yield* memberKeys(yield* Env)
    if (keys === null) return
    const pseudonym = yield* Effect.promise(() => pseudonymOf(keys, userId))
    if ((yield* first("SELECT 1 FROM member_levels WHERE pseudonym = ?", pseudonym)) === null) return
    yield* changeMemberState(pseudonym, (state) =>
      state.notices.every((n) => n.read) ? null : { ...state, notices: state.notices.map((n) => ({ ...n, read: true })) })
  })

// Stats over a group of members' bands, should anything ever need them
// (nothing does yet, so no endpoint serves them): how many members are in
// each band, or null for a group smaller than GROUP_MIN. Each count gets a
// little noise (Laplace, scale NOISE_SCALE, rounded, never below 0), so no
// one member's band can be told from the difference between two groups.
// `random` is uniform on [0, 1).
export const GROUP_MIN = 20
export const NOISE_SCALE = 1

export const laplace = (random: () => number, scale: number): number => {
  const u = random() - 0.5
  return -scale * Math.sign(u) * Math.log(1 - 2 * Math.abs(u))
}

export const groupBandCounts = (
  bands: ReadonlyArray<number>,
  random: () => number = Math.random
): ReadonlyArray<number> | null => {
  if (bands.length < GROUP_MIN) return null
  return BANDS.map((_, band) => {
    const exact = bands.filter((b) => b === band).length
    return Math.max(0, Math.round(exact + laplace(random, NOISE_SCALE)))
  })
}
