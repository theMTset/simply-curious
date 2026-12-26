import { FIRST_CUT, FIRST_THRESHOLD } from "#domain/narrowing"
import { Effect } from "effect"
import { afterAll, describe, expect, it } from "vitest"
import { MAX_SESSION_ITEMS, SESSIONS_PER_IP_HOUR } from "#domain/Reading"
import { topics } from "../catalog/catalog.ts"
import { Env } from "../Env.ts"
import { makeTestApi } from "../testing.ts"
import { catalogTopics, type Item, itemKinds, lessCalibrated, lessCalibratedPool, POOL_MIN } from "./items.ts"

type Answer = { _tag: "Next"; step: number } | { _tag: "Finished"; reading: { thing: string; reference: string | null; lo: number; hi: number; answered: number } }

// Topics only: signed-in testers leave the members' pool (members.test.ts).
// Keep topic-specific draws deterministic when the migrations seed Opinion articles.
const api = await makeTestApi({ statements: true, memberPool: false, seed: "UPDATE opinion_articles SET calibrate = 0;" })
afterAll(() => api.dispose())

let ip = 0
// Each call from its own address, so the hourly limits stay out of the way.
const fresh = () => ({ "cf-connecting-ip": `192.0.2.${ip++ % 250}-${ip}` })
// Real calibration needs sign-in (Matt, 2026-12-18), so the helpers act as
// a signed-in tester with no special role unless given another cookie, or
// ANON for a signed-out visitor.
const ANON = ""
const tester = await api.signIn("tester@calibration.example")
const withCookie = (cookie: string = tester) => (cookie === ANON ? {} : { cookie })

const open = (settings: Record<string, unknown>, cookie?: string) =>
  api.send("POST", "/api/calibration-sessions", settings, { ...fresh(), ...withCookie(cookie) })
const real = { kind: "real", mode: "calibration", precision: 100, itemCount: 1, reveal: "each" }
const openReal = async (settings: Record<string, unknown> = {}, cookie?: string) =>
  (await (await open({ ...real, ...settings }, cookie)).json() as { id: string }).id
const startIn = (session: string, cookie?: string) =>
  api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), ...withCookie(cookie) })
const readingOf = async (session: string, cookie?: string) => (await (await startIn(session, cookie)).json() as { id: string }).id
const row = (id: string) =>
  api.db.prepare("SELECT * FROM readings WHERE id = ?").bind(id).first<{
    statement_id: number | null
    session_id: string
    item_kind: string
    item_ref: string
    signed_in: number
    practice: number
    user_id: string | null
  }>()
const titleOf = (ref: string) => topics.find((t) => t.id === ref)!.title

// Reads a reading to the end, answering Strong, and returns every response
// body before the last along with the finished reading.
const finish = async (id: string, cookie?: string) => {
  const before: Array<string> = []
  for (let step = 0; step < 12; step++) {
    const picture = await api.call(`/api/readings/${id}/image?step=${step}`, { headers: withCookie(cookie) })
    expect(picture.status).toBe(200)
    expect(picture.headers.get("content-type")).toBe("image/png")
    const text = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, withCookie(cookie))).text()
    const result = JSON.parse(text) as Answer
    if (result._tag === "Finished") return { before, reading: result.reading }
    expect(result).toEqual({ _tag: "Next", step: step + 1 })
    before.push(text)
  }
  throw new Error("the reading never finished")
}

describe("calibration mode: a real session reads catalog topics by title", () => {
  it("picks a topic, keeps it hidden until the last answer, then reveals its title", async () => {
    const opened = await open(real)
    const openedText = await opened.text()
    expect(opened.status).toBe(200)
    expect(Object.keys(JSON.parse(openedText))).toEqual(["id"])
    const started = await startIn(JSON.parse(openedText).id)
    const startedText = await started.text()
    expect(Object.keys(JSON.parse(startedText))).toEqual(["id"])
    const id = JSON.parse(startedText).id as string

    const stored = (await row(id))!
    expect(stored).toMatchObject({ statement_id: null, item_kind: "topic", signed_in: 1, practice: 0 })
    expect(stored.user_id).not.toBeNull()
    const title = titleOf(stored.item_ref)
    const { before, reading } = await finish(id)
    for (const text of [openedText, startedText, ...before]) {
      expect(text.toLowerCase()).not.toContain(title.toLowerCase())
      expect(text).not.toContain(stored.item_ref)
      expect(text).not.toMatch(/title|thing|item|ref|topic/i)
    }
    expect(reading.thing).toBe(title)
    expect(reading.reference).toBeNull()
    expect(reading.hi - (reading.lo === FIRST_CUT ? FIRST_THRESHOLD : reading.lo)).toBeLessThanOrEqual(100)
  })

  it("words a topic's picture by its title", async () => {
    const word = itemKinds.topic.word("sc-academy-awards", true, 200).pipe(Effect.provideService(Env, api.env))
    expect(await Effect.runPromise(word)).toBe("Academy Awards calibrates above 200.")
    const unknown = itemKinds.topic.word("academy-awards", false, 300).pipe(Effect.provideService(Env, api.env))
    expect(await Effect.runPromise(unknown)).toBeNull()
  })

  it("picks at random across the catalog", async () => {
    const picked = new Set<string>()
    for (let i = 0; i < 12; i++) picked.add((await row(await readingOf(await openReal())))!.item_ref)
    expect(picked.size).toBeGreaterThan(6)
  })

  it("reads as many items as the session asked for, then closes", async () => {
    const session = await openReal({ itemCount: 2 })
    // A reading left unfinished doesn't count: the tester can start again.
    await readingOf(session)
    for (let i = 0; i < 2; i++) await finish(await readingOf(session))
    expect((await startIn(session)).status).toBe(404)
    const closed = await api.db.prepare("SELECT ended_at FROM calibration_sessions WHERE id = ?").bind(session).first<{ ended_at: string | null }>()
    expect(closed?.ended_at).not.toBeNull()
    const counts = await api.db.prepare("SELECT COUNT(*) AS n, SUM(done) AS done FROM readings WHERE session_id = ?").bind(session)
      .first<{ n: number; done: number }>()
    expect(counts).toEqual({ n: 3, done: 2 })
    expect((await startIn("not-a-session")).status).toBe(404)
  })

  it("keeps a session on one item until it's read: starting again can't change the item", async () => {
    const session = await openReal()
    const first = await readingOf(session)
    const item = (await row(first))!.item_ref
    const again = [await readingOf(session), await readingOf(session), await readingOf(session)]
    for (const id of again) expect((await row(id))!.item_ref).toBe(item)
    // Only the newest reading runs: the ones left behind show and take nothing.
    for (const old of [first, ...again.slice(0, -1)]) {
      expect((await api.call(`/api/readings/${old}/image?step=0`, { headers: withCookie() })).status).toBe(404)
      expect((await api.send("POST", `/api/readings/${old}/answer`, { step: 0, strong: true }, withCookie())).status).toBe(404)
    }
    expect((await finish(again.at(-1)!)).reading.thing).toBe(titleOf(item))
  })

  it("starts concurrent readings of a session on one item, and finishes it once", async () => {
    const session = await openReal()
    const started = await Promise.all(Array.from({ length: 6 }, () => startIn(session)))
    const ids = await Promise.all(started.filter((r) => r.status === 200).map(async (r) => (await r.json() as { id: string }).id))
    expect(ids.length).toBeGreaterThan(0)
    const items = new Set(await Promise.all(ids.map(async (id) => (await row(id))!.item_ref)))
    expect(items.size).toBe(1)
    const live = []
    for (const id of ids) if ((await api.call(`/api/readings/${id}/image?step=0`, { headers: withCookie() })).status === 200) live.push(id)
    expect(live).toHaveLength(1)
    await finish(live[0]!)
    const done = await api.db.prepare("SELECT COUNT(*) AS n FROM readings WHERE session_id = ? AND done = 1").bind(session).first<{ n: number }>()
    expect(done?.n).toBe(1)
    expect((await startIn(session)).status).toBe(404)
  })

  it("keeps a signed-in tester's session to them, and lists its readings on their dashboard", async () => {
    const ada = await api.signIn("ada@calibration.example")
    const bo = await api.signIn("bo@calibration.example")
    const session = await openReal({}, ada)
    for (const other of [bo, ANON]) expect((await startIn(session, other)).status).toBe(404)
    const id = await readingOf(session, ada)
    expect(await row(id)).toMatchObject({ signed_in: 1, practice: 0 })
    for (const other of [bo, ANON]) {
      expect((await api.call(`/api/readings/${id}/image?step=0`, { headers: withCookie(other) })).status).toBe(404)
    }
    const { reading } = await finish(id, ada)
    type List = { readings: Array<{ id: string; thing: string; reference: string | null }>; total: number }
    const mine = await (await api.call("/api/readings/mine", { headers: { cookie: ada } })).json() as { real: List; practice: List }
    // Real calibrations are listed apart from practice.
    expect(mine.real.readings[0]).toMatchObject({ id, thing: reading.thing, reference: null, blind: true })
    expect(mine.practice).toEqual({ readings: [], total: 0 })
  })

  it("refuses settings it can't run, and a session opened from another site", async () => {
    for (
      const settings of [
        { ...real, itemCount: 0 },
        { ...real, itemCount: MAX_SESSION_ITEMS + 1 },
        { ...real, itemCount: 1.5 },
        { ...real, precision: 7 },
        { ...real, kind: "deck" },
        { ...real, mode: "navigation" }
      ]
    ) {
      expect((await open(settings)).status, JSON.stringify(settings)).toBe(400)
    }
    expect((await api.send("POST", "/api/calibration-sessions", real, { ...fresh(), ...withCookie(), origin: "https://evil.example" })).status).toBe(403)
    const session = await openReal()
    expect((await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...withCookie(), origin: "https://evil.example" })).status).toBe(403)
  })

  it(`opens ${SESSIONS_PER_IP_HOUR} sessions an hour from one address`, async () => {
    const from = (address: string) => api.send("POST", "/api/calibration-sessions", real, { "cf-connecting-ip": address, ...withCookie() })
    for (let i = 0; i < SESSIONS_PER_IP_HOUR; i++) expect((await from("198.18.0.1")).status).toBe(200)
    expect((await from("198.18.0.1")).status).toBe(429)
    expect((await from("198.18.0.2")).status).toBe(200)
  })
})

describe("sign-in is required to calibrate, approval is not (Matt, 2026-12-18)", () => {
  const sessionCount = async () =>
    (await api.db.prepare("SELECT COUNT(*) AS n FROM calibration_sessions").first<{ n: number }>())!.n

  it("refuses to open a real session for a signed-out visitor, with a typed error, and stores nothing", async () => {
    const before = await sessionCount()
    for (const settings of [real, { ...real, reveal: "end", itemCount: 3 }, { ...real, baseline: "passed", permission: "strong" }]) {
      const response = await open(settings, ANON)
      expect(response.status).toBe(401)
      const body = await response.json() as { _tag: string; message: string }
      expect(body._tag).toBe("SignInToCalibrate")
      expect(body.message).toMatch(/sign in/i)
      expect(Object.keys(body).sort()).toEqual(["_tag", "message"])
    }
    expect(await sessionCount()).toBe(before)
  })

  it("keeps practice open to signed-out visitors", async () => {
    for (const blind of [true, false]) {
      const session = (await (await open({ ...real, kind: "practice", blind }, ANON)).json() as { id: string }).id
      const id = await readingOf(session, ANON)
      expect(await row(id)).toMatchObject({ practice: 1, signed_in: 0, user_id: null })
    }
  })

  it("lets any signed-in member calibrate, with no role, flag or approval, and counts their readings", async () => {
    const newcomer = await api.signIn("newcomer@calibration.example")
    const session = await openReal({}, newcomer)
    const id = await readingOf(session, newcomer)
    const stored = (await row(id))!
    expect(stored).toMatchObject({ signed_in: 1, practice: 0, item_kind: "topic" })
    const countOf = async () =>
      (await api.db.prepare("SELECT reading_count FROM item_stats WHERE item_kind = 'topic' AND item_ref = ?").bind(stored.item_ref)
        .first<{ reading_count: number }>())?.reading_count ?? 0
    const before = await countOf()
    await finish(id, newcomer)
    expect(await countOf()).toBe(before + 1)
  })

  it("reads no more in a real session opened anonymously before sign-in was required", async () => {
    await api.db.prepare(
      `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal, envelope_version, created_at)
       VALUES ('legacy-anon', NULL, 0, 'real', 'calibration', 100, 2, 1, 'each', 'A', '2026-12-01T00:00:00Z')`
    ).run()
    for (const who of [ANON, tester]) expect((await startIn("legacy-anon", who)).status).toBe(404)
    const made = await api.db.prepare("SELECT COUNT(*) AS n FROM readings WHERE session_id = 'legacy-anon'").first<{ n: number }>()
    expect(made!.n).toBe(0)
  })
})

describe("practice sessions run on the same engine", () => {
  it("draw from the practice deck and tag each reading as practice", async () => {
    const session = await openReal({ kind: "practice" })
    const id = await readingOf(session)
    const stored = (await row(id))!
    expect(stored).toMatchObject({ item_kind: "practice", practice: 1, session_id: session })
    expect(stored.item_ref).toBe(String(stored.statement_id))
    const { reading } = await finish(id)
    expect(reading.reference).not.toBeNull()
  })
})

// Every topic gets its own count of readings, in a scrambled order, so the
// pool is exactly the quarter with the lowest counts. Opinion articles sent
// for calibration join the same pool (calibration/opinions.test.ts); here
// none is, so the pool is topics alone.
const counts = new Map(topics.map((t, i) => [t.id, (i * 7919) % topics.length]))
const pooled = await makeTestApi({
  statements: true,
  seed: [
    "UPDATE opinion_articles SET calibrate = 0;",
    ...topics.map((t) => `INSERT INTO item_stats (item_kind, item_ref, reading_count) VALUES ('topic', '${t.id}', ${counts.get(t.id)});`)
  ].join("\n")
})
afterAll(() => pooled.dispose())
// The pooled database's one signed-in tester (so no member is drawn).
const pooledTester = await pooled.signIn("tester@pooled.example")

describe("item selection: real sessions draw from the less-calibrated pool", () => {
  const pool = new Set(lessCalibratedPool(topics.map((t) => ({ item: t.id, count: counts.get(t.id)! }))))
  const least = topics.find((t) => counts.get(t.id) === 0)!.id
  const fromPooled = (settings: Record<string, unknown> = {}) =>
    pooled.send("POST", "/api/calibration-sessions", { ...real, ...settings }, { ...fresh(), cookie: pooledTester })
  const startPooled = async (session: string) =>
    (await (await pooled.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), cookie: pooledTester })).json() as {
      id: string
    }).id
  const refOf = async (id: string) =>
    (await pooled.db.prepare("SELECT item_ref FROM readings WHERE id = ?").bind(id).first<{ item_ref: string }>())!.item_ref
  const statsOf = (ref: string) =>
    pooled.db.prepare("SELECT reading_count, last_read_at FROM item_stats WHERE item_kind = 'topic' AND item_ref = ?").bind(ref)
      .first<{ reading_count: number; last_read_at: string | null }>()

  it("picks at random within the pool, never simply the least-calibrated item", async () => {
    expect(pool.size).toBe(Math.ceil(topics.length / 4))
    const picked: Array<string> = []
    for (let i = 0; i < 30; i++) {
      const session = (await (await fromPooled()).json() as { id: string }).id
      picked.push(await refOf(await startPooled(session)))
    }
    for (const ref of picked) expect(pool.has(ref), ref).toBe(true)
    expect(new Set(picked).size).toBeGreaterThan(20)
    expect(picked.filter((ref) => ref === least).length).toBeLessThan(3)
  })

  it("counts each finished real reading in item_stats once, and leaves practice and unfinished readings out", async () => {
    const session = (await (await fromPooled()).json() as { id: string }).id
    // A reading set aside by starting again isn't counted; the one finished is.
    await startPooled(session)
    const id = await startPooled(session)
    const ref = await refOf(id)
    const before = (await statsOf(ref))!.reading_count
    for (let step = 0; ; step++) {
      const result = await (await pooled.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, { cookie: pooledTester })).json() as Answer
      if (result._tag === "Finished") break
    }
    const after = (await statsOf(ref))!
    expect(after.reading_count).toBe(before + 1)
    expect(after.last_read_at).not.toBeNull()

    const practice = (await (await fromPooled({ kind: "practice" })).json() as { id: string }).id
    const practiced = await startPooled(practice)
    for (let step = 0; ; step++) {
      const result = await (await pooled.send("POST", `/api/readings/${practiced}/answer`, { step, strong: true }, { cookie: pooledTester })).json() as Answer
      if (result._tag === "Finished") break
    }
    const kinds = await pooled.db.prepare("SELECT DISTINCT item_kind FROM item_stats").all<{ item_kind: string }>()
    expect(kinds.results).toEqual([{ item_kind: "topic" }])
  })

  it("starts a fresh item's count at one", async () => {
    const fresh = await makeTestApi({ statements: true })
    const cookie = await fresh.signIn("tester@fresh.example")
    const session = (await (await fresh.send("POST", "/api/calibration-sessions", real, { cookie })).json() as { id: string }).id
    const id = (await (await fresh.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { cookie })).json() as { id: string }).id
    for (let step = 0; ; step++) {
      const result = await (await fresh.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, { cookie })).json() as Answer
      if (result._tag === "Finished") break
    }
    const rows = await fresh.db.prepare("SELECT item_ref, reading_count FROM item_stats").all<{ item_ref: string; reading_count: number }>()
    const ref = (await fresh.db.prepare("SELECT item_ref FROM readings WHERE id = ?").bind(id).first<{ item_ref: string }>())!.item_ref
    expect(rows.results).toEqual([{ item_ref: ref, reading_count: 1 }])
    await fresh.dispose()
  })

  // A source over a handful of topics, to see the rule with fewer than
  // POOL_MIN items and the session's own items left out.
  const few = topics.slice(0, 5).map((t) => t.id)
  const fewSource = lessCalibrated([{ kind: "topic", refs: Effect.succeed(few) }])
  const pickFew = (read: ReadonlyArray<Item>) => Effect.runPromise(fewSource.pick(read).pipe(Effect.provideService(Env, pooled.env)))
  const asItem = (ref: string): Item => ({ kind: "topic", ref, statementId: null })

  it(`draws from every item when there are fewer than ${POOL_MIN}, whatever their counts`, async () => {
    // These five have very different counts, and all are in the pool.
    expect(new Set(few.map((ref) => counts.get(ref))).size).toBe(5)
    const picked = new Set<string>()
    for (let i = 0; i < 80; i++) picked.add((await pickFew([]))!.ref)
    expect([...picked].sort()).toEqual([...few].sort())
  })

  it("doesn't repeat an item the session has read, until it has read them all", async () => {
    for (let i = 0; i < 10; i++) expect((await pickFew(few.slice(1).map(asItem)))!.ref).toBe(few[0])
    expect(few).toContain((await pickFew(few.map(asItem)))!.ref)
  })

  it("reads catalog topics as its candidates today", async () => {
    const refs = await Effect.runPromise(catalogTopics.refs.pipe(Effect.provideService(Env, pooled.env)))
    expect(refs).toHaveLength(topics.length)
  })
})

describe("precision within 100, within 10 or exact (Matt, 2026-12-18)", () => {
  it("opens sessions within 100, within 10 and exact, and no longer within 50 or 25", async () => {
    for (const precision of [100, 10, 1]) expect((await open({ ...real, precision })).status, String(precision)).toBe(200)
    for (const precision of [50, 25, 0]) {
      const response = await open({ ...real, precision })
      expect(response.status, String(precision)).toBe(400)
      expect(await response.json()).toMatchObject({ _tag: "InvalidPrecision", message: "Choose within 100, within 10 or exact." })
    }
  })

  it("narrows within 10, and an exact reading down to one number", async () => {
    const ten = await readingOf(await openReal({ precision: 10 }))
    const { reading: within } = await finish(ten)
    expect(within.hi - (within.lo === FIRST_CUT ? FIRST_THRESHOLD : within.lo)).toBeLessThanOrEqual(10)
    expect(within.hi - (within.lo === FIRST_CUT ? FIRST_THRESHOLD : within.lo)).toBeGreaterThan(1)
    for (let i = 0; i < 3; i++) {
      const id = await readingOf(await openReal({ precision: 1 }))
      const { before, reading } = await finish(id)
      expect(reading.lo).toBe(reading.hi)
      expect(before.length).toBeGreaterThanOrEqual(7)
      expect(await api.db.prepare("SELECT lo, hi, precision, entry FROM readings WHERE id = ?").bind(id).first())
        .toEqual({ lo: reading.lo, hi: reading.lo, precision: 1, entry: "guided" })
    }
  })
})

describe("entering a number by hand (Matt, 2026-12-18)", () => {
  const enter = (id: string, step: number, level: number, cookie?: string, headers: Record<string, string> = {}) =>
    api.send("POST", `/api/readings/${id}/enter`, { step, level }, { ...withCookie(cookie), ...headers })
  const userIdOf = async (email: string) =>
    (await api.db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())!.id
  // Only a site admin approves calibrators (server/Admin.ts); the engine
  // reads the list.
  const approve = async (email: string) =>
    api.db.prepare("INSERT OR IGNORE INTO approved_calibrators (user_id, approved_at) VALUES (?, '2026-12-18')").bind(await userIdOf(email)).run()
  const unapprove = async (email: string) =>
    api.db.prepare("DELETE FROM approved_calibrators WHERE user_id = ?").bind(await userIdOf(email)).run()
  const notACalibrator = { _tag: "NotACalibrator", message: "Entering a number is for approved calibrators. Answer Strong or Weak instead." }

  it("refuses anyone who isn't an approved calibrator the same way for every reading, before looking at it, and changes nothing", async () => {
    const plain = await api.signIn("plain@calibration.example")
    const session = await openReal({ precision: 100 }, plain)
    const id = await readingOf(session, plain)
    const before = await row(id)
    const answered = await openReal({ precision: 100 }, plain).then((s) => readingOf(s, plain))
    await api.send("POST", `/api/readings/${answered}/answer`, { step: 0, strong: true }, withCookie(plain))
    const bodies = new Set<string>()
    for (const [reading, step, level, cookie] of [
      [id, 0, 437, plain],
      [id, 5, 437, plain],
      [id, 0, -1, plain],
      [answered, 1, 437, plain],
      ["no-such-reading", 0, 437, plain],
      [id, 0, 437, ANON],
      [id, 0, 437, tester]
    ] as const) {
      const response = await enter(reading, step, level, cookie)
      expect(response.status).toBe(403)
      bodies.add(await response.text())
    }
    expect([...bodies].map((b) => JSON.parse(b))).toEqual([notACalibrator])
    expect(await row(id)).toEqual(before)
  })

  it("refuses typing in practice too, signed in or not, unless approved", async () => {
    for (const blind of [true, false]) {
      const session = (await (await open({ ...real, kind: "practice", blind }, ANON)).json() as { id: string }).id
      const id = await readingOf(session, ANON)
      const response = await enter(id, 0, 0, ANON)
      expect([response.status, await response.json()]).toEqual([403, notACalibrator])
    }
  })

  it("finishes an approved calibrator's sealed reading with the number, revealing the item only then, tagged by hand and exact", async () => {
    await approve("tester@calibration.example")
    const session = await openReal({ precision: 100 })
    const id = await readingOf(session)
    const stored = (await row(id))!
    const title = titleOf(stored.item_ref)
    const countOf = async () =>
      (await api.db.prepare("SELECT reading_count FROM item_stats WHERE item_kind = 'topic' AND item_ref = ?").bind(stored.item_ref)
        .first<{ reading_count: number }>())?.reading_count ?? 0
    const before = await countOf()
    // One guided step first, then the number: either way works.
    const first = await (await api.send("POST", `/api/readings/${id}/answer`, { step: 0, strong: true }, withCookie())).text()
    expect(first.toLowerCase()).not.toContain(title.toLowerCase())
    // Off the scale, or not a whole number: refused, and the reading goes on.
    for (const level of [-1, 1001, 2.5]) {
      const refused = await enter(id, 1, level)
      expect(refused.status, String(level)).toBe(400)
      const text = await refused.text()
      expect(JSON.parse(text)).toEqual({ _tag: "InvalidLevel", message: "Enter a whole number from 0 to 1000." })
      expect(text.toLowerCase()).not.toContain(title.toLowerCase())
    }
    // A wrong step, another approved tester, or another site: refused.
    // Someone not approved gets the same refusal as for any reading.
    expect((await enter(id, 0, 437)).status).toBe(404)
    const other = await api.signIn("someone-else@calibration.example")
    expect((await enter(id, 1, 437, other)).status).toBe(403)
    await approve("someone-else@calibration.example")
    expect((await enter(id, 1, 437, other)).status).toBe(404)
    expect((await enter(id, 1, 437, ANON)).status).toBe(403)
    expect((await enter(id, 1, 437, undefined, { origin: "https://evil.example" })).status).toBe(403)
    const entered = await enter(id, 1, 437)
    expect(entered.status).toBe(200)
    expect(await entered.json()).toEqual({
      _tag: "Finished",
      reading: { thing: title, reference: null, lo: 437, hi: 437, answered: 1, byHand: true }
    })
    expect(await api.db.prepare("SELECT lo, hi, precision, entry, done, answered, calibrator FROM readings WHERE id = ?").bind(id).first())
      .toEqual({ lo: 437, hi: 437, precision: 1, entry: "hand", done: 1, answered: 1, calibrator: 1 })
    // Official like a guided reading (Matt, 2026-12-18: "Yes, count them"):
    // counted once toward the less-calibrated pool, and on the dashboard.
    expect(await countOf()).toBe(before + 1)
    expect((await enter(id, 1, 437)).status).toBe(404)
    const mine = await (await api.call("/api/readings/mine", { headers: withCookie() })).json() as {
      real: { readings: Array<{ id: string; byHand: boolean; precision: number; lo: number; hi: number }> }
    }
    expect(mine.real.readings.find((r) => r.id === id)).toMatchObject({ byHand: true, precision: 1, lo: 437, hi: 437 })
  })

  it("keeps the item sealed until the end in a session revealed at the end", async () => {
    const session = await openReal({ reveal: "end", itemCount: 2 })
    const id = await readingOf(session)
    const title = titleOf((await row(id))!.item_ref)
    const entered = await (await enter(id, 0, 150)).text()
    expect(JSON.parse(entered)).toEqual({ _tag: "Sealed" })
    expect(entered.toLowerCase()).not.toContain(title.toLowerCase())
    const ended = await (await api.send("POST", `/api/calibration-sessions/${session}/end`, {}, withCookie())).json() as {
      readings: Array<unknown>
    }
    expect(ended.readings).toEqual([{ thing: title, reference: null, lo: 150, hi: 150, answered: 0, byHand: true }])
  })

  it("stops once approval is removed, and the earlier readings keep what they counted for", async () => {
    const email = "removed@calibration.example"
    const cookie = await api.signIn(email)
    await approve(email)
    const first = await readingOf(await openReal({}, cookie), cookie)
    expect((await enter(first, 0, 300, cookie)).status).toBe(200)
    await unapprove(email)
    const second = await readingOf(await openReal({}, cookie), cookie)
    expect([((await enter(second, 0, 300, cookie)).status)]).toEqual([403])
    // Guided readings go on as ever, now marked as not an approved
    // calibrator's; the earlier typed one stays theirs.
    await finish(second, cookie)
    expect(await api.db.prepare("SELECT id, entry, calibrator FROM readings WHERE id IN (?, ?) ORDER BY id = ?").bind(first, second, second).all())
      .toMatchObject({ results: [{ id: first, entry: "hand", calibrator: 1 }, { id: second, entry: "guided", calibrator: 0 }] })
  })

  it("is open in practice to an approved calibrator, blind or not", async () => {
    await approve("tester@calibration.example")
    for (const blind of [true, false]) {
      const session = (await (await open({ ...real, kind: "practice", blind })).json() as { id: string }).id
      const id = await readingOf(session)
      const result = await (await enter(id, 0, 0)).json() as { _tag: string; reading: { lo: number; byHand: boolean } }
      expect(result).toMatchObject({ _tag: "Finished", reading: { lo: 0, hi: 0, byHand: true } })
      expect(await api.db.prepare("SELECT entry, practice FROM readings WHERE id = ?").bind(id).first()).toEqual({ entry: "hand", practice: 1 })
    }
  })
})
