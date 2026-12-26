// Step 9's first protection: no endpoint ever returns a member's level,
// band or range, to anyone. Once member readings exist (finished, revealed
// each way, sealed at the end, one still running) and a member has been
// told their level rose, this calls every endpoint of the API, found by
// reflecting on `Api` (so an endpoint added later is swept too), as the
// member, as their testers and signed out, with every id that could name
// the member or their readings. No response may carry:
//  - the member's pseudonym, its label, their user id or email (no way to
//    tell which member a reading was);
//  - a sealed band or reading state, or a field that would hold one;
//  - anything of a member reading but its tag: no thing, reference, range
//    or count of statements, wherever it is listed.
// Text can't catch a level passed on in another form (a number under an
// ordinary name), so the last test makes every call twice on the same
// database, with the member at the lowest band and then the highest (and a
// running reading of them at two ranges), randomness and the clock held
// still, and requires the same bytes back. Checked by planting a leak (the
// band added to /api/auth/me's count; a band in a notice's id): it fails.
import { HttpApi } from "effect/http-api"
import { Effect } from "effect"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { Api } from "#domain/Api"
import { Env } from "./Env.ts"
import { makeTestApi } from "./testing.ts"
import { memberKeys, memberLabel, pseudonymOf, recordMemberReading, sealMemberState, sealReadingState } from "./calibration/members.ts"

const api = await makeTestApi({ statements: true })
afterAll(() => api.dispose())

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `192.0.2.${ip++ % 250}-${ip}` })

interface Person {
  readonly email: string
  readonly cookie: string
  readonly id: string
  readonly pseudonym: string
}

const person = async (email: string): Promise<Person> => {
  const cookie = await api.signIn(email)
  const { id } = (await api.db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())!
  const keys = (await Effect.runPromise(memberKeys(api.env)))!
  return { email, cookie, id, pseudonym: await pseudonymOf(keys, id) }
}

// Every response the sweep sees, setup included.
const seen: Array<{ readonly where: string; readonly status: number; readonly body: string }> = []
const record = async (where: string, response: Response) => {
  const bytes = new Uint8Array(await response.arrayBuffer())
  const body = response.headers.get("content-type")?.includes("image/png")
    ? Array.from(bytes, (b) => String.fromCharCode(b)).join("")
    : new TextDecoder().decode(bytes)
  seen.push({ where, status: response.status, body })
  return body
}

const json = async (where: string, response: Response) => JSON.parse(await record(where, response)) as unknown

let member: Person
let tester: Person
let other: Person
const memberReadings: Array<string> = []
const sessions: Array<string> = []
// A members-only thread the member started, with a tester in it and a
// sealed proposal, so the thread endpoints (step 10) are swept with real
// ids too: the thread, the tester's membership handle and the proposal.
let threadId = ""
const threadIds: Array<string> = []
// An event the member added (step 11), so the event endpoints are swept
// with an id whose detail names its creator.
let eventId = ""

// Opens a real session and reads the member in it, through the engine.
const readMember = async (who: Person, reveal: "each" | "end", finish: boolean) => {
  const opened = await json("open", await api.send(
    "POST",
    "/api/calibration-sessions",
    { kind: "real", mode: "calibration", precision: 10, itemCount: 1, reveal },
    { ...fresh(), cookie: who.cookie }
  )) as { id: string }
  sessions.push(opened.id)
  const seed = `sweep-seed-${sessions.length}`
  const state = await Effect.runPromise(
    sealReadingState(seed, { lo: 0, hi: 1000, threshold: 200, owner: member.id, filler: false }).pipe(Effect.provideService(Env, api.env))
  )
  await api.db.prepare(
    `INSERT INTO readings (id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, session_id, item_kind,
       item_ref, signed_in, practice, blind, member_state)
     VALUES (?, ?, 10, 0, 1000, 200, 1, 0, 0, ?, ?, 'member', ?, 1, 0, 1, ?)`
  ).bind(seed, who.id, new Date().toISOString(), opened.id, member.pseudonym, state).run()
  await api.db.prepare("UPDATE calibration_sessions SET reading_id = ? WHERE id = ?").bind(seed, opened.id).run()
  const { id } = await json("start", await api.send("POST", `/api/calibration-sessions/${opened.id}/readings`, {}, { ...fresh(), cookie: who.cookie })) as { id: string }
  memberReadings.push(id)
  for (let step = 0; step < 12; step++) {
    await record("image", await api.call(`/api/readings/${id}/image?step=${step}`, { headers: { cookie: who.cookie } }))
    if (!finish && step === 2) return
    const answered = await json("answer", await api.send("POST", `/api/readings/${id}/answer`, { step, strong: step % 3 !== 0 }, { cookie: who.cookie })) as { _tag: string }
    if (answered._tag !== "Next") break
  }
  if (reveal === "end") await record("end", await api.send("POST", `/api/calibration-sessions/${opened.id}/end`, {}, { cookie: who.cookie }))
}

beforeAll(async () => {
  member = await person("member@sweep.example")
  tester = await person("tester@sweep.example")
  other = await person("other@sweep.example")
  // The tester with the running reading is an approved calibrator, so a
  // number entered by hand reaches it.
  await api.db.prepare("INSERT INTO approved_calibrators (user_id, approved_at) VALUES (?, ?)").bind(other.id, "2026-12-19").run()
  await api.send("PUT", "/api/account/profile", { firstName: "Mira", username: "mira_m", location: "", bio: "" }, { cookie: member.cookie })
  // Both testers make their readings public: a member reading must still never be listed.
  for (const who of [tester, other]) await api.send("PUT", "/api/account/readings-visibility", { public: true }, { cookie: who.cookie })
  await api.send("PUT", "/api/account/profile", { firstName: "Tess", username: "tess_t", location: "", bio: "" }, { cookie: tester.cookie })
  threadId = (await json("thread", await api.send(
    "POST",
    "/api/threads",
    { title: "Sweep circle", body: "Members only.", topic: "practice", about: null, access: "members" },
    { cookie: member.cookie }
  )) as { id: string }).id
  await record("add", await api.send("POST", `/api/threads/${threadId}/members`, { username: "tess_t", role: "member" }, { cookie: member.cookie }))
  const proposal = await json("propose", await api.send(
    "POST",
    `/api/threads/${threadId}/proposals`,
    { statement: "Quiet mornings help.", threshold: 2 },
    { cookie: tester.cookie }
  )) as { id: string }
  await record("join", await api.send("POST", `/api/threads/${threadId}/join`, {}, { cookie: other.cookie }))
  const detail = await json("detail", await api.call(`/api/threads/${threadId}`, { headers: { cookie: member.cookie } })) as {
    members: Array<{ id: string }>
    requests: Array<{ id: string }>
  }
  threadIds.push(threadId, proposal.id, ...detail.members.map((m) => m.id), ...detail.requests.map((r) => r.id))
  const startsAt = Math.floor(Date.now() / 1000) + 30 * 86400
  eventId = (await json("event", await api.send(
    "POST",
    "/api/events",
    { title: "Sweep walk", description: "", type: "Meetup", isVirtual: false, startsAt, endsAt: null, link: "https://example.org/walk" },
    { cookie: member.cookie }
  )) as { id: string }).id
  await record("going", await api.send("PUT", `/api/events/${eventId}/attendance`, { attending: true }, { cookie: tester.cookie }))
  await readMember(tester, "each", true)
  await readMember(tester, "end", true)
  await readMember(other, "each", true)
  await readMember(other, "each", false)
  // From a fresh start, enough readings that the member's band is settled,
  // then rises once: they're told.
  await api.db.prepare("DELETE FROM member_levels").run()
  const provide = Effect.provideService(Env, api.env)
  for (const [lo, hi] of [[250, 275], [250, 275], [250, 275], [600, 625], [600, 625], [600, 625], [600, 625], [600, 625]] as const) {
    await Effect.runPromise(recordMemberReading(member.pseudonym, lo, hi).pipe(provide))
  }

})

// The database as the setup leaves it.
let snapshot: Snapshot = []
beforeAll(async () => {
  snapshot = await snapshotOf()
})

// What no response may carry.
const forbiddenText = async () => {
  const sealed = await api.db.prepare("SELECT band_enc FROM member_levels").all<{ band_enc: string }>()
  const states = await api.db.prepare("SELECT member_state FROM readings WHERE member_state IS NOT NULL").all<{ member_state: string }>()
  expect(sealed.results.length).toBeGreaterThan(0)
  expect(states.results.length).toBeGreaterThan(0)
  return [
    member.pseudonym,
    memberLabel(member.pseudonym),
    member.pseudonym.slice(0, 8),
    member.id,
    ...sealed.results.map((r) => r.band_enc),
    ...states.results.map((r) => r.member_state)
  ]
}
const FORBIDDEN_KEYS = new Set(["band", "bands", "band_enc", "bandEnc", "pseudonym", "member_state", "memberState", "memberLevel", "level"])
// `byHand` is the tester's own choice of how to read, never anything of the member.
const MEMBER_READING_KEYS = new Set(["_tag", "id", "precision", "finishedAt", "blind", "baselineFailed", "permissionNo", "byHand"])

const walk = (value: unknown, visit: (object: Record<string, unknown>) => void) => {
  if (Array.isArray(value)) for (const item of value) walk(item, visit)
  else if (typeof value === "object" && value !== null) {
    visit(value as Record<string, unknown>)
    for (const item of Object.values(value)) walk(item, visit)
  }
}

// A response may echo what the caller sent it (an id in the path, say):
// that tells the caller nothing new, so only text not in the request counts.
const check = (forbidden: ReadonlyArray<string>, response: { where: string; body: string }) => {
  for (const text of forbidden) {
    if (response.where.includes(encodeURIComponent(text))) continue
    expect(response.body.includes(text), `${response.where} carries "${text.slice(0, 24)}…"`).toBe(false)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(response.body)
  } catch {
    return
  }
  walk(parsed, (object) => {
    for (const key of Object.keys(object)) expect(FORBIDDEN_KEYS.has(key), `${response.where} has a "${key}" field`).toBe(false)
    if (object["_tag"] === "MemberReading") {
      for (const key of Object.keys(object)) expect(MEMBER_READING_KEYS.has(key), `${response.where}: a member reading with "${key}"`).toBe(true)
    }
    // A member reading listed by its id carries nothing of the item or level.
    if (typeof object["id"] === "string" && memberReadings.includes(object["id"])) {
      for (const key of ["thing", "reference", "lo", "hi", "answered", "name"]) {
        expect(key in object, `${response.where} lists a member reading with "${key}"`).toBe(false)
      }
    }
  })
}

describe("no endpoint returns a member's level", () => {
  it("in the readings that made it", async () => {
    const forbidden = await forbiddenText()
    expect(seen.length).toBeGreaterThan(20)
    for (const response of seen) check(forbidden, response)
    // These sessions read only the member: every reveal in them says only
    // "a member", each way.
    for (const response of seen.filter((r) => r.where === "answer" || r.where === "end")) {
      const body = JSON.parse(response.body) as { _tag?: string; reading?: unknown; readings?: Array<unknown> }
      if (body._tag === "Finished") expect(body.reading).toEqual({ _tag: "MemberReading" })
      for (const reading of body.readings ?? []) expect(reading).toEqual({ _tag: "MemberReading" })
    }
    expect(seen.some((r) => r.body === JSON.stringify({ _tag: "Finished", reading: { _tag: "MemberReading" } }))).toBe(true)
    expect(seen.some((r) => r.body === JSON.stringify({ readings: [{ _tag: "MemberReading" }] }))).toBe(true)
  })

  it("from any endpoint, to anyone, with any id that could name the member", { timeout: 400_000 }, async () => {
    const forbidden = await forbiddenText()
    let calls = 0
    // Signing out last, so every other call still has its session.
    const all = everyCall()
    for (const request of [...all.filter((r) => !/signout/.test(r.path)), ...all.filter((r) => /signout/.test(r.path))]) {
      calls++
      const body = await record(request.where, await request.send(fresh()))
      check(forbidden, { where: request.where, body })
    }
    expect(calls).toBeGreaterThan(500)
    // The member was told their level rose, and nothing more.
    const told = seen.filter((r) => r.where === "GET /api/account/notifications" && r.status === 200).map((r) => r.body)
    expect(told).toContainEqual(expect.stringContaining(`"kind":"levelRose"`))
  })

  // Text and field names can't catch a level passed on in some other form
  // (a number under an ordinary name, a count, a status). So every call is
  // made twice on the same database, once with the member at the lowest
  // band and once at the highest (and a running reading of them at two
  // different ranges), with randomness and the clock held still: every
  // response must be the same, byte for byte.
  it("answers the same whatever the member's band or a running reading's range", { timeout: 400_000 }, async () => {
    const keys = (await Effect.runPromise(memberKeys(api.env)))!
    const running = memberReadings.at(-1)!
    const runningRow = (await api.db.prepare("SELECT answered, member_state FROM readings WHERE id = ?").bind(running).first<{
      answered: number
      member_state: string | null
    }>())!
    expect(runningRow.member_state).not.toBeNull()
    const provide = Effect.provideService(Env, api.env)
    const notices = [{ on: "2026-12-01", read: false }]
    const world = async (counts: ReadonlyArray<number>, told: number, range: { lo: number; hi: number }) => ({
      band: await sealMemberState(keys, member.pseudonym, { counts, told, notices }),
      state: await Effect.runPromise(sealReadingState(running, { ...range, threshold: 600, owner: member.id, filler: false }).pipe(provide))
    })
    const low = await world([5, 0, 0], 0, { lo: 200, hi: 1000 })
    const high = await world([0, 0, 5], 2, { lo: 400, hi: 800 })
    // The database as the setup left it (the sweep above signed everyone
    // out, among other things).
    await restore(snapshot)
    // Each call starts from the snapshot: put back whenever the last call
    // changed anything (most change nothing, so this stays quick).
    const changes = async () => (await api.db.prepare("SELECT total_changes() AS n").first<{ n: number }>())!.n
    let clean = -1
    const enter = async (w: { band: string; state: string | null }) => {
      if ((await changes()) !== clean) await restore(snapshot)
      await api.db.prepare("UPDATE member_levels SET band_enc = ? WHERE pseudonym = ?").bind(w.band, member.pseudonym).run()
      await api.db.prepare("UPDATE readings SET member_state = ? WHERE id = ?").bind(w.state, running).run()
      clean = await changes()
    }
    let seed = 0
    const random = vi.spyOn(globalThis.crypto, "getRandomValues").mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      if (array !== null) {
        const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
        for (let i = 0; i < bytes.length; i++) bytes[i] = (seed = (seed * 1103515245 + 12345) >>> 0) >>> 24
      }
      return array
    })
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() })
    try {
      let calls = 0
      let differed = 0
      const reached = new Set<string>()
      // Fewer ids than the sweep above (each is made twice, from the same
      // database): the member's, the running reading's and its session's.
      for (const request of everyCall([member.pseudonym, member.id, "member", running, sessions.at(-1)!, threadId, eventId])) {
        const headers = { "cf-connecting-ip": `198.51.100.${calls % 250}` }
        const answers: Array<string> = []
        for (const w of [low, high]) {
          await enter(w)
          seed = calls
          const response = await request.send(headers)
          const bytes = new Uint8Array(await response.arrayBuffer())
          const text = response.headers.get("content-type")?.includes("json") === true
            ? new TextDecoder().decode(bytes)
            : Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
          answers.push(`${response.status} ${text}`)
        }
        calls++
        if (answers[0]!.startsWith("200 ")) reached.add(request.where)
        if (answers[0] !== answers[1]) differed++
        expect(answers[1], `${request.where} differs with the member's band`).toBe(answers[0])
      }
      expect(differed).toBe(0)
      expect(calls).toBeGreaterThan(500)
      // It really did reach the member: their notices, and the running
      // reading's picture and next step.
      expect(reached).toContain("GET /api/account/notifications")
      expect(reached).toContain(`GET /api/readings/${running}/image`)
      expect(reached).toContain(`POST /api/readings/${running}/answer`)
      expect(reached).toContain(`POST /api/readings/${running}/enter`)
      // And the thread endpoints, with the member's own thread.
      expect(reached).toContain(`GET /api/threads/${threadId}`)
      // And the member's own event.
      expect(reached).toContain(`GET /api/events/${eventId}`)
    } finally {
      random.mockRestore()
      vi.useRealTimers()
      await restore(snapshot)
    }
  })
})

// Every endpoint of `Api` (found by reflection, so new ones are swept
// too), with every id that could name the member or their readings in each
// path parameter, as the member, each tester and signed out, with a few
// queries or payloads.
const everyCall = (
  ids = [member.pseudonym, memberLabel(member.pseudonym), member.id, "member", "mira_m", ...memberReadings, ...sessions, ...threadIds, eventId]
) => {
  const endpoints: Array<{ method: string; path: string }> = []
  HttpApi.reflect(Api, { onGroup: () => {}, onEndpoint: ({ endpoint }) => void endpoints.push({ method: endpoint.method, path: endpoint.path }) })
  expect(endpoints.length).toBeGreaterThan(30)
  const fill = (path: string): Array<string> => {
    const match = path.match(/:([a-z]+)/i)
    if (match === null) return [path]
    return ids.flatMap((id) => fill(path.replace(match[0], encodeURIComponent(id))))
  }
  // The running reading is at step 2: its picture, both answers, and a
  // number entered by hand (on the scale, and off it).
  const queries = ["", "?step=0", "?step=2", "?step=1&calibrators=all&tagged=include&version=all"]
  // The last names the member and the thread's handles to the thread
  // endpoints (their schemas ignore the keys they don't read).
  const payloads = [{}, { step: 0, strong: true }, { step: 2, strong: true }, { step: 2, strong: false }, { step: 2, level: 150 }, {
    step: 2,
    level: 5000
  }, { inPool: true }, { public: true }, {
    username: "mira_m",
    role: "admin",
    member: threadIds[2] ?? "",
    request: threadIds.at(-1) ?? "",
    accept: true,
    statement: "Mira is calm.",
    threshold: 1,
    body: "Hello.",
    thread: threadId
  }]
  return endpoints.flatMap((endpoint) =>
    fill(endpoint.path).flatMap((path) =>
      [member.cookie, tester.cookie, other.cookie, undefined].flatMap((cookie) => {
        const where = `${endpoint.method} ${path}`
        const withCookie = (headers: Record<string, string>) => ({ ...headers, ...(cookie === undefined ? {} : { cookie }) })
        return endpoint.method === "GET"
          ? queries.map((q) => ({ where, path, method: endpoint.method, send: (headers: Record<string, string>) => api.call(`${path}${q}`, { headers: withCookie(headers) }) }))
          : payloads.map((p) => ({ where, path, method: endpoint.method, send: (headers: Record<string, string>) => api.send(endpoint.method, path, p, withCookie(headers)) }))
      })
    )
  )
}

// The whole database, to put back between calls (the decks never change).
type Snapshot = ReadonlyArray<{ readonly table: string; readonly rows: ReadonlyArray<Record<string, unknown>> }>
const snapshotOf = async (): Promise<Snapshot> => {
  const tables = await api.db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT IN ('decks', 'statements', 'd1_migrations')"
  ).all<{ name: string }>()
  return Promise.all(tables.results.map(async ({ name }) => ({
    table: name,
    rows: (await api.db.prepare(`SELECT * FROM "${name}"`).all<Record<string, unknown>>()).results
  })))
}
const restore = async (snapshot: Snapshot) => {
  // Foreign keys are checked once all rows are back.
  const statements = [api.db.prepare("PRAGMA defer_foreign_keys = ON"), ...snapshot.flatMap(({ rows, table }) => [
    api.db.prepare(`DELETE FROM "${table}"`),
    ...rows.map((row) => {
      const columns = Object.keys(row)
      return api.db.prepare(`INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`)
        .bind(...Object.values(row))
    })
  ])]
  await api.db.batch(statements)
}
