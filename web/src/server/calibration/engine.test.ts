import { Effect } from "effect"
import { afterAll, describe, expect, it } from "vitest"
import { MAX_SESSION_ITEMS, SESSIONS_PER_IP_HOUR } from "#domain/Reading"
import { topics } from "../catalog/catalog.ts"
import { Env } from "../Env.ts"
import { makeTestApi } from "../testing.ts"
import { catalogTopics, type Item, itemKinds, lessCalibrated, lessCalibratedPool, POOL_MIN } from "./items.ts"

type Answer = { _tag: "Next"; step: number } | { _tag: "Finished"; reading: { thing: string; reference: string | null; lo: number; hi: number; answered: number } }

// Topics only: signed-in testers leave the members' pool (members.test.ts).
const api = await makeTestApi({ statements: true, memberPool: false })
afterAll(() => api.dispose())

let ip = 0
// Each call from its own address, so the hourly limits stay out of the way.
const fresh = () => ({ "cf-connecting-ip": `192.0.2.${ip++ % 250}-${ip}` })
const withCookie = (cookie?: string) => (cookie === undefined ? {} : { cookie })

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
    expect(stored).toMatchObject({ statement_id: null, item_kind: "topic", signed_in: 0, practice: 0, user_id: null })
    const title = titleOf(stored.item_ref)
    const { before, reading } = await finish(id)
    for (const text of [openedText, startedText, ...before]) {
      expect(text.toLowerCase()).not.toContain(title.toLowerCase())
      expect(text).not.toContain(stored.item_ref)
      expect(text).not.toMatch(/title|thing|item|ref|topic/i)
    }
    expect(reading.thing).toBe(title)
    expect(reading.reference).toBeNull()
    expect(reading.hi - reading.lo).toBeLessThanOrEqual(100)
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
      expect((await api.call(`/api/readings/${old}/image?step=0`)).status).toBe(404)
      expect((await api.send("POST", `/api/readings/${old}/answer`, { step: 0, strong: true })).status).toBe(404)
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
    for (const id of ids) if ((await api.call(`/api/readings/${id}/image?step=0`)).status === 200) live.push(id)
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
    for (const other of [bo, undefined]) expect((await startIn(session, other)).status).toBe(404)
    const id = await readingOf(session, ada)
    expect(await row(id)).toMatchObject({ signed_in: 1, practice: 0 })
    for (const other of [bo, undefined]) {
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
    expect((await api.send("POST", "/api/calibration-sessions", real, { ...fresh(), origin: "https://evil.example" })).status).toBe(403)
    const session = await openReal()
    expect((await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { origin: "https://evil.example" })).status).toBe(403)
  })

  it(`opens ${SESSIONS_PER_IP_HOUR} sessions an hour from one address`, async () => {
    const from = (address: string) => api.send("POST", "/api/calibration-sessions", real, { "cf-connecting-ip": address })
    for (let i = 0; i < SESSIONS_PER_IP_HOUR; i++) expect((await from("198.18.0.1")).status).toBe(200)
    expect((await from("198.18.0.1")).status).toBe(429)
    expect((await from("198.18.0.2")).status).toBe(200)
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
// pool is exactly the quarter with the lowest counts.
const counts = new Map(topics.map((t, i) => [t.id, (i * 7919) % topics.length]))
const pooled = await makeTestApi({
  statements: true,
  seed: topics.map((t) => `INSERT INTO item_stats (item_kind, item_ref, reading_count) VALUES ('topic', '${t.id}', ${counts.get(t.id)});`)
    .join("\n")
})
afterAll(() => pooled.dispose())

describe("item selection: real sessions draw from the less-calibrated pool", () => {
  const pool = new Set(lessCalibratedPool(topics.map((t) => ({ item: t.id, count: counts.get(t.id)! }))))
  const least = topics.find((t) => counts.get(t.id) === 0)!.id
  const fromPooled = (settings: Record<string, unknown> = {}) =>
    pooled.send("POST", "/api/calibration-sessions", { ...real, ...settings }, fresh())
  const startPooled = async (session: string) =>
    (await (await pooled.send("POST", `/api/calibration-sessions/${session}/readings`, {}, fresh())).json() as { id: string }).id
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
      const result = await (await pooled.send("POST", `/api/readings/${id}/answer`, { step, strong: true })).json() as Answer
      if (result._tag === "Finished") break
    }
    const after = (await statsOf(ref))!
    expect(after.reading_count).toBe(before + 1)
    expect(after.last_read_at).not.toBeNull()

    const practice = (await (await fromPooled({ kind: "practice" })).json() as { id: string }).id
    const practiced = await startPooled(practice)
    for (let step = 0; ; step++) {
      const result = await (await pooled.send("POST", `/api/readings/${practiced}/answer`, { step, strong: true })).json() as Answer
      if (result._tag === "Finished") break
    }
    const kinds = await pooled.db.prepare("SELECT DISTINCT item_kind FROM item_stats").all<{ item_kind: string }>()
    expect(kinds.results).toEqual([{ item_kind: "topic" }])
  })

  it("starts a fresh item's count at one", async () => {
    const fresh = await makeTestApi({ statements: true })
    const session = (await (await fresh.send("POST", "/api/calibration-sessions", real, {})).json() as { id: string }).id
    const id = (await (await fresh.send("POST", `/api/calibration-sessions/${session}/readings`, {})).json() as { id: string }).id
    for (let step = 0; ; step++) {
      const result = await (await fresh.send("POST", `/api/readings/${id}/answer`, { step, strong: true })).json() as Answer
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
