import { FIRST_CUT, FIRST_THRESHOLD } from "#domain/narrowing"
import { afterAll, describe, expect, it } from "vitest"
import { readDecks } from "../../scripts/seed-statements.mjs"
import { MIN_DECK_STATEMENTS, READINGS_PER_IP_HOUR, SESSIONS_PER_IP_HOUR } from "#domain/Reading"
import { makeHandler } from "./routes.ts"
import { makeTestEnv } from "./testing.ts"

interface DeckSource { readonly template: string; readonly items: ReadonlyArray<{ readonly thing: string; readonly reference: string | null }> }
const decks = readDecks() as ReadonlyArray<DeckSource>
const things = decks.flatMap((d) => d.items.map((i) => i.thing))

// Anything that would give the statement away: its words, the deck's
// wording around them, or a reference level next to a field name.
const leaks = (text: string): Array<string> => {
  const found = things.filter((thing) => new RegExp(`(?<![\\p{L}])${thing}(?![\\p{L}])`, "iu").test(text))
  for (const deck of decks) {
    for (const part of deck.template.split(/\{[a-z]+\}/)) {
      if (part.trim().split(/\s+/).length >= 2 && text.toLowerCase().includes(part.trim().toLowerCase())) found.push(part.trim())
    }
  }
  if (/reference|statement|thing/i.test(text)) found.push("a statement field")
  return found
}

const setup = () => {
  const t = makeTestEnv({ statements: true })
  const h = makeHandler(t.env)
  afterAll(() => h.dispose())
  const call = (path: string, init: RequestInit = {}) => h.handler(new Request(new URL(path, "http://localhost:8787"), init))
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    call(path, {
      method: "POST",
      headers: { "content-type": "application/json", origin: t.env.origin!, ...headers },
      body: JSON.stringify(body)
    })
  const signIn = async (email: string) => {
    const { testLink } = await (await post("/api/auth/request", { email })).json() as { testLink: string }
    const verified = await call("/api/auth/verify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin: t.env.origin! },
      body: new URLSearchParams({ token: new URL(testLink).searchParams.get("token")! }).toString(),
      redirect: "manual"
    })
    return verified.headers.get("set-cookie")!.split(";")[0]!
  }
  return { ...t, call, post, signIn }
}

type Answer = { _tag: "Next"; step: number } | { _tag: "Finished"; reading: { thing: string; reference: string | null; lo: number; hi: number; answered: number } }

describe("blind readings", () => {
  const s = setup()
  const as = (cookie?: string) => (cookie === undefined ? {} : { cookie })
  let address = 0
  const practice = { kind: "practice", mode: "calibration", precision: 100, itemCount: 1, reveal: "each" }
  // A one-item practice session's reading, each from its own address.
  const openSession = (cookie?: string) =>
    s.post("/api/calibration-sessions", practice, { ...as(cookie), "cf-connecting-ip": `203.0.113.${address++}` })
  const start = async (cookie?: string) => {
    const session = (await (await openSession(cookie)).json() as { id: string }).id
    return (await (await s.post(`/api/calibration-sessions/${session}/readings`, {}, as(cookie))).json() as { id: string }).id
  }
  const image = (id: string, step: number, cookie?: string) =>
    s.call(`/api/readings/${id}/image?step=${step}`, { headers: as(cookie) })
  const send = (id: string, step: number, strong: boolean, cookie?: string) =>
    s.post(`/api/readings/${id}/answer`, { step, strong }, as(cookie))

  // Answers Strong until the reading finishes, checking every response on
  // the way for anything that gives the statement away.
  const finish = async (id: string, cookie?: string) => {
    for (let step = 0; step < 12; step++) {
      const picture = await image(id, step, cookie)
      expect(picture.status).toBe(200)
      expect(picture.headers.get("content-type")).toBe("image/png")
      const bytes = new Uint8Array(await picture.arrayBuffer())
      expect([...bytes.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47])
      const res = await send(id, step, true, cookie)
      const text = await res.text()
      const result = JSON.parse(text) as Answer
      if (result._tag === "Finished") return result.reading
      expect(leaks(text)).toEqual([])
      expect(result).toEqual({ _tag: "Next", step: step + 1 })
    }
    throw new Error("the reading never finished")
  }

  it("has no deck list: the tester doesn't choose a deck", async () => {
    expect((await s.call("/api/readings/decks")).status).toBe(404)
  })

  it("gives nothing away before the final answer, then reveals the statement", async () => {
    const opened = await openSession()
    const session = await opened.text()
    expect(opened.status).toBe(200)
    expect(Object.keys(JSON.parse(session))).toEqual(["id"])
    expect(leaks(session)).toEqual([])
    const res = await s.post(`/api/calibration-sessions/${JSON.parse(session).id}/readings`, {})
    const text = await res.text()
    expect(res.status).toBe(200)
    expect(Object.keys(JSON.parse(text))).toEqual(["id"])
    expect(leaks(text)).toEqual([])
    const reading = await finish(JSON.parse(text).id)
    expect(things).toContain(reading.thing)
    expect(reading.reference).not.toBeNull()
    expect(reading.hi - (reading.lo === FIRST_CUT ? FIRST_THRESHOLD : reading.lo)).toBeLessThanOrEqual(100)
  })

  it("draws the same picture for a step however often it's asked for", async () => {
    const id = await start()
    const a = new Uint8Array(await (await image(id, 0)).arrayBuffer())
    const b = new Uint8Array(await (await image(id, 0)).arrayBuffer())
    expect(b).toEqual(a)
  })

  it("refuses the wrong step, and a finished reading", async () => {
    const id = await start()
    expect((await image(id, 1)).status).toBe(404)
    expect((await image(id, -1)).status).toBe(404)
    expect((await s.call(`/api/readings/${id}/image?step=0.5`)).status).toBe(404)
    expect((await send(id, 1, true)).status).toBe(404)
    await finish(id)
    for (let step = 0; step < 12; step++) {
      expect((await image(id, step)).status).toBe(404)
      expect((await send(id, step, true)).status).toBe(404)
    }
    expect((await image("not-a-reading", 0)).status).toBe(404)
  })

  it("counts only one of two answers to the same step", async () => {
    const id = await start()
    const results = await Promise.all([send(id, 0, true), send(id, 0, false)])
    expect(results.map((r) => r.status).sort()).toEqual([200, 404])
  })

  it("keeps a signed-in reader's reading to them, and saves it", async () => {
    const ada = await s.signIn("ada@example.com")
    const bo = await s.signIn("bo@example.com")
    const id = await start(ada)
    for (const other of [bo, undefined]) {
      expect((await image(id, 0, other)).status).toBe(404)
      expect((await send(id, 0, true, other)).status).toBe(404)
    }
    const reading = await finish(id, ada)

    type List = { readings: Array<{ id: string; thing: string; blind: boolean }>; total: number }
    const mine = await (await s.call("/api/readings/mine", { headers: { cookie: ada } })).json() as { real: List; practice: List }
    // Practice is listed apart from real calibrations.
    expect(mine.practice.total).toBe(1)
    expect(mine.real).toEqual({ readings: [], total: 0 })
    expect(mine.practice.readings[0]).toMatchObject({ id, thing: reading.thing, blind: true, baselineFailed: false, permissionNo: false })
    expect(await (await s.call("/api/auth/me", { headers: { cookie: ada } })).json()).toEqual({ email: "ada@example.com", readings: 1 })
    expect((await (await s.call("/api/readings/mine", { headers: { cookie: bo } })).json() as { practice: List }).practice.total).toBe(0)
    expect((await s.call("/api/readings/mine")).status).toBe(401)
  })

  it("records the method in use and how long each walkthrough answer took (0025)", async () => {
    // Named by the walkthrough, signed out.
    const named = await s.post("/api/calibration-sessions", { ...practice, method: "body-sway" }, { "cf-connecting-ip": "198.51.100.7" })
    const session = (await named.json() as { id: string }).id
    const id = (await (await s.post(`/api/calibration-sessions/${session}/readings`, {})).json() as { id: string }).id
    expect((await image(id, 0)).status).toBe(200)
    expect((await s.post(`/api/readings/${id}/answer`, { step: 0, strong: true, ms: 1234, slow: false })).status).toBe(200)
    // A refused answer (the same step again) records no time.
    expect((await s.post(`/api/readings/${id}/answer`, { step: 0, strong: false, ms: 9000, slow: true })).status).toBe(404)
    expect((await s.post(`/api/readings/${id}/answer`, { step: 1, strong: false, ms: 999_999_999, slow: true })).status).toBe(200)
    expect(await s.db.prepare("SELECT method FROM readings WHERE id = ?").bind(id).first()).toEqual({ method: "body-sway" })
    expect((await s.db.prepare("SELECT step, ms, slow FROM reading_answers WHERE reading_id = ? ORDER BY step").bind(id).all()).results)
      .toEqual([{ step: 0, ms: 1234, slow: 0 }, { step: 1, ms: 600_000, slow: 1 }])
    // An unknown method is refused.
    expect((await s.post("/api/calibration-sessions", { ...practice, method: "guessing" })).status).toBe(400)

    // A signed-in member's profile choice is used when the session names none.
    const cy = await s.signIn("cy@example.com")
    const saved = await s.call("/api/account/testing-method", {
      method: "PUT",
      headers: { "content-type": "application/json", origin: s.env.origin!, cookie: cy },
      body: JSON.stringify({ method: "finger-ring" })
    })
    expect(await saved.json()).toEqual({ method: "finger-ring" })
    expect(await (await s.call("/api/account/testing-method", { headers: { cookie: cy } })).json()).toEqual({ method: "finger-ring" })
    const theirs = await start(cy)
    expect(await s.db.prepare("SELECT method FROM readings WHERE id = ?").bind(theirs).first()).toEqual({ method: "finger-ring" })
    // Answers without a time record none.
    expect((await image(theirs, 0, cy)).status).toBe(200)
    expect((await send(theirs, 0, true, cy)).status).toBe(200)
    expect((await s.db.prepare("SELECT COUNT(*) AS n FROM reading_answers WHERE reading_id = ?").bind(theirs).first())).toEqual({ n: 0 })
  })

  it("refuses an odd precision and a post from another site", async () => {
    expect((await s.post("/api/calibration-sessions", { ...practice, precision: 7 })).status).toBe(400)
    expect((await s.post("/api/calibration-sessions", practice, { origin: "https://evil.example" })).status).toBe(403)
    const id = await start()
    expect((await send(id, 0, true, undefined)).status).toBe(200)
    expect((await s.post(`/api/readings/${id}/answer`, { step: 1, strong: true }, { origin: "https://evil.example" })).status).toBe(403)
  })
})

describe("reading limits", () => {
  const s = setup()
  const settings = { kind: "practice", mode: "calibration", precision: 100, itemCount: 1, reveal: "each" }
  it(`allows ${READINGS_PER_IP_HOUR} readings and ${SESSIONS_PER_IP_HOUR} sessions an hour from one address`, async () => {
    const open = (ip: string) => s.post("/api/calibration-sessions", settings, { "cf-connecting-ip": ip })
    const session = (await (await open("203.0.113.9")).json() as { id: string }).id
    // Readings left unfinished don't use up the session's one item.
    const from = (ip: string) => s.post(`/api/calibration-sessions/${session}/readings`, {}, { "cf-connecting-ip": ip })
    for (let i = 0; i < READINGS_PER_IP_HOUR; i++) expect((await from("203.0.113.7")).status).toBe(200)
    expect((await from("203.0.113.7")).status).toBe(429)
    expect((await from("203.0.113.8")).status).toBe(200)
    for (let i = 1; i < SESSIONS_PER_IP_HOUR; i++) expect((await open("203.0.113.9")).status).toBe(200)
    expect((await open("203.0.113.9")).status).toBe(429)
  })
})

// Decision A: a session picks what to calibrate at random. Nothing a reader
// sends can choose the statement.
describe("choosing what to calibrate", () => {
  // Another deck in the database, as the remote one may still hold the old
  // Build-the-site deck: a session never reads it.
  const other = `INSERT INTO decks (id, title, blurb, template) VALUES ('site', 'Site deck', 'Next steps.', '{thing} reads {dir} {n}.');
    INSERT INTO statements (deck, thing, reference) VALUES ('site', 'one thing', NULL), ('site', 'another thing', NULL),
      ('site', 'a third thing', NULL);`
  const t = makeTestEnv({ statements: true, seed: other })
  const h = makeHandler(t.env)
  afterAll(() => h.dispose())
  const post = (path: string, body: unknown, ip: string) =>
    h.handler(new Request(`http://localhost:8787${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: t.env.origin!, "cf-connecting-ip": ip },
      body: JSON.stringify(body)
    }))
  const extra = { statement: 1, statementId: 1, thing: "Shame", article: "sc-firm", item: "sc-firm", topic: "sc-firm", ref: "1" }
  // Opens a one-item session with `body`, then starts its reading with
  // `extra` in the body too.
  const start = async (body: Record<string, unknown>, ip: string) => {
    const opened = await post("/api/calibration-sessions", { kind: "practice", mode: "calibration", itemCount: 1, reveal: "each", ...body }, ip)
    if (opened.status !== 200) return opened
    return post(`/api/calibration-sessions/${(await opened.json() as { id: string }).id}/readings`, extra, ip)
  }
  const statementOf = async (id: string) =>
    (await t.db.prepare("SELECT statement_id AS s FROM readings WHERE id = ?").bind(id).first<{ s: number }>())!.s

  it("takes no statement or article id: anything extra is ignored, and the pick is random", async () => {
    const target = (await t.db.prepare("SELECT id FROM statements WHERE deck = 'practice' ORDER BY id LIMIT 1").first<{ id: number }>())!.id
    const picked = new Set<number>()
    for (let i = 0; i < 40; i++) {
      const res = await start(
        { deck: "site", precision: 100, ...extra, statement: target, statementId: target },
        `198.51.100.${i}`
      )
      expect(res.status).toBe(200)
      picked.add(await statementOf((await res.json() as { id: string }).id))
    }
    // 40 picks from 16 statements: all landing on the requested one is
    // practically impossible if the pick is random. A deck named in the
    // settings is ignored: every pick is from the practice deck.
    expect(picked.size).toBeGreaterThan(4)
    const decks = await t.db.prepare(
      `SELECT DISTINCT s.deck FROM readings r JOIN statements s ON s.id = r.statement_id`
    ).all<{ deck: string }>()
    expect(decks.results.map((d) => d.deck)).toEqual(["practice"])
  })

  it("reads the practice deck even in a stored session that names another deck", async () => {
    // Sessions opened before the deck picker was removed may name the old deck.
    await t.db.prepare(
      `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, deck, blind, reveal, created_at)
       VALUES ('old-site-session', NULL, 0, 'practice', 'calibration', 100, 10, 'site', 1, 'end', '2026-12-01')`
    ).run()
    const res = await post("/api/calibration-sessions/old-site-session/readings", {}, "198.51.100.201")
    expect(res.status).toBe(200)
    const deck = await t.db.prepare("SELECT s.deck FROM readings r JOIN statements s ON s.id = r.statement_id WHERE r.id = ?")
      .bind((await res.json() as { id: string }).id).first<{ deck: string }>()
    expect(deck).toEqual({ deck: "practice" })
  })

  it(`opens a practice session only on a practice deck of ${MIN_DECK_STATEMENTS} or more statements`, async () => {
    const small = `INSERT INTO decks (id, title, blurb, template) VALUES ('practice', 'Practice deck', 'Levels.', '{thing} reads {dir} {n}.');
      ${Array.from({ length: MIN_DECK_STATEMENTS - 1 }, (_, i) => `INSERT INTO statements (deck, thing) VALUES ('practice', 'thing ${i}');`).join("\n")}`
    const few = makeHandler(makeTestEnv({ seed: small }).env)
    const res = await few.handler(new Request("http://localhost:8787/api/calibration-sessions", {
      method: "POST",
      headers: { "content-type": "application/json", origin: t.env.origin!, "cf-connecting-ip": "198.51.100.200" },
      body: JSON.stringify({ kind: "practice", mode: "calibration", itemCount: 1, precision: 100, reveal: "each" })
    }))
    await few.dispose()
    expect(res.status).toBe(503)
    expect(await res.json()).toMatchObject({ _tag: "NothingToCalibrate" })
  })

  it("has no readings endpoint that takes a statement, thing, topic or article", async () => {
    const { Api } = await import("#domain/Api")
    const { HttpApi } = await import("effect/http-api")
    // The property names of an object schema, from its AST.
    const fieldsOf = (schema: { readonly ast: unknown } | undefined): Array<string> =>
      ((schema?.ast as { propertySignatures?: ReadonlyArray<{ name: PropertyKey }> } | undefined)?.propertySignatures ?? [])
        .map((p) => String(p.name))
    const inputs: Record<string, Array<string>> = {}
    HttpApi.reflect(Api, {
      predicate: ({ group }) => group.identifier === "readings",
      onGroup: () => {},
      onEndpoint: ({ endpoint }) => {
        inputs[endpoint.identifier] = [
          ...fieldsOf(endpoint.params),
          ...fieldsOf(endpoint.query),
          ...[...endpoint.payload.values()].flatMap((p) => p.schemas.flatMap(fieldsOf))
        ].sort()
      }
    })
    // `thread` names a thread whose proposals to calibrate (step 10), never
    // a proposal: the server picks each at random. `method` is how the
    // tester muscle tests, and `ms` and `slow` how long an answer took
    // (the walkthrough, 0025): none names an item.
    expect(inputs).toEqual({
      openSession: ["baseline", "blind", "itemCount", "kind", "method", "mode", "permission", "precision", "reveal", "thread"],
      startReading: ["id"],
      image: ["id", "step"],
      statement: ["id", "step"],
      answer: ["id", "ms", "slow", "step", "strong"],
      enter: ["id", "level", "step"],
      endSession: ["id"],
      mine: []
    })
  })
})
