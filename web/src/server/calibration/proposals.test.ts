// Step 10: thread proposals. A member proposes a statement for the thread's
// other members to calibrate; it is read as an item of kind "proposal", in
// the sealed envelope, only in a session calibrating that thread, only by
// its members and never by its proposer. Until its threshold is met its
// statement reaches no one but the proposer, in any response; then it and
// its results show in the thread. Its readings stay with the thread.
import { HttpApi } from "effect/http-api"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Api } from "#domain/Api"
import { sealOf } from "#domain/envelope"
import { makeTestApi } from "../testing.ts"
import { DEV_ENVELOPE_KEY, unseal } from "./envelope.ts"
import { SEALED_PROPOSAL } from "./proposals.ts"

const api = await makeTestApi({ statements: true, memberPool: false })
afterAll(() => api.dispose())

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `203.0.113.${ip++ % 250}-${ip}` })
const people: Record<string, string> = {}
const post = (who: string | undefined, path: string, body: unknown = {}) =>
  api.send("POST", path, body, { ...fresh(), ...(who === undefined ? {} : { cookie: people[who]! }) })
const get = (who: string | undefined, path: string) =>
  api.call(path, { headers: { ...fresh(), ...(who === undefined ? {} : { cookie: people[who]! }) } })

// Every response body a test sees, to search for a statement.
const seen: Array<{ where: string; who: string | undefined; body: string }> = []
const record = async (where: string, who: string | undefined, response: Response) => {
  const bytes = new Uint8Array(await response.arrayBuffer())
  const body = response.headers.get("content-type")?.includes("image/png")
    ? Array.from(bytes, (b) => String.fromCharCode(b)).join("")
    : new TextDecoder().decode(bytes)
  seen.push({ where, who, body })
  return { status: response.status, body, bytes }
}

interface Proposal {
  id: string
  author: string
  yours: boolean
  threshold: number
  readings: number
  opened: boolean
  statement: string | null
  results: { total: number; split: { above: number; below: number } } | null
}
const proposals = async (thread: string, who?: string) => {
  const { body } = await record("detail", who, await get(who, `/api/threads/${thread}`))
  return (JSON.parse(body) as { proposals: Array<Proposal> }).proposals
}

const openSession = (who: string | undefined, thread: string | null, reveal: "each" | "end" = "each", kind = "real", itemCount = 1) =>
  post(who, "/api/calibration-sessions", { kind, mode: "calibration", precision: 100, itemCount, reveal, thread })

const KEY = Uint8Array.from(atob(DEV_ENVELOPE_KEY), (c) => c.charCodeAt(0))

// Reads one proposal of the thread through the engine, every picture and
// answer recorded; returns the reading's id, the words sealed in a version
// B envelope (if it was one) and the last answer.
const readOne = async (who: string, thread: string, reveal: "each" | "end" = "each") => {
  const opened = await openSession(who, thread, reveal)
  expect(opened.status).toBe(200)
  const { id: session } = await opened.json() as { id: string }
  const started = await record("start", who, await post(who, `/api/calibration-sessions/${session}/readings`))
  const { id } = JSON.parse(started.body) as { id: string }
  const item = await api.db.prepare("SELECT item_kind, item_ref FROM readings WHERE id = ?").bind(id).first<{ item_kind: string; item_ref: string }>()
  const words: Array<string> = []
  let last: unknown = null
  for (let step = 0; step < 12; step++) {
    const picture = await record("image", who, await get(who, `/api/readings/${id}/image?step=${step}`))
    expect(picture.status).toBe(200)
    const version = await api.db.prepare("SELECT envelope_version FROM readings WHERE id = ?").bind(id).first<{ envelope_version: string }>()
    if (version?.envelope_version === "B") words.push(await unseal(sealOf(picture.bytes)!, KEY, id, step))
    expect((await record("statement", who, await get(who, `/api/readings/${id}/statement?step=${step}`))).status).toBe(404)
    const answer = await record("answer", who, await post(who, `/api/readings/${id}/answer`, { step, strong: true }))
    last = JSON.parse(answer.body)
    if ((last as { _tag: string })._tag !== "Next") break
  }
  const ended = reveal === "end" ? JSON.parse((await record("end", who, await post(who, `/api/calibration-sessions/${session}/end`))).body) : null
  return { id, session, item: item!, words, last, ended }
}

let thread = ""
let moderator = ""

beforeAll(async () => {
  for (const name of ["pia", "ana", "ben", "cal", "dot", "eve"]) {
    people[name] = await api.signIn(`${name}@proposals.example`)
    await api.send("PUT", "/api/account/profile", { firstName: name, username: `${name}_p`, location: "", bio: "" }, { cookie: people[name]! })
  }
  const created = await post("pia", "/api/threads", { title: "Morning practice", body: "What do you start the day with?", topic: "practice", about: null })
  thread = (await created.json() as { id: string }).id
  moderator = "pia"
  for (const name of ["ana", "ben", "cal", "dot"]) {
    expect((await post(moderator, `/api/threads/${thread}/members`, { username: `${name}_p`, role: "member" })).status).toBe(200)
  }
})

describe("thread proposals", () => {
  it("lets members propose, within the limits, and no one else", async () => {
    expect((await post("eve", `/api/threads/${thread}/proposals`, { statement: "Tea first.", threshold: 2 })).status).toBe(403)
    expect((await post(undefined, `/api/threads/${thread}/proposals`, { statement: "Tea first.", threshold: 2 })).status).toBe(401)
    expect((await post("ana", `/api/threads/${thread}/proposals`, { statement: "Hi", threshold: 2 })).status).toBe(400)
    expect((await post("ana", `/api/threads/${thread}/proposals`, { statement: "Tea first.", threshold: 0 })).status).toBe(400)
    expect((await post("ana", `/api/threads/${thread}/proposals`, { statement: "Tea first.", threshold: 26 })).status).toBe(400)
    expect((await post("ana", `/api/threads/${thread}/proposals`, { statement: "x".repeat(201), threshold: 2 })).status).toBe(400)
    // Fits the envelope: at most 400 bytes of UTF-8.
    expect((await post("ana", `/api/threads/${thread}/proposals`, { statement: "🌅".repeat(150), threshold: 2 })).status).toBe(400)
    expect((await post("ana", "/api/threads/nope/proposals", { statement: "Tea first.", threshold: 2 })).status).toBe(404)
  })

  it("only opens a thread session for a signed-in member of the thread, in a real session", async () => {
    // Signed out, no real session opens at all (Matt, 2026-12-18).
    expect((await openSession(undefined, thread)).status).toBe(401)
    expect((await openSession("eve", thread)).status).toBe(400)
    expect((await openSession("ana", thread, "each", "practice")).status).toBe(400)
    expect((await openSession("ana", "nope")).status).toBe(400)
    // A member with nothing to read: no proposals yet.
    expect((await openSession("ana", thread)).status).toBe(503)
  })

  it("keeps a proposal blind until its threshold, never drawn by its proposer, then shows it with its results", async () => {
    const statement = "Sitting quietly before the phone helps the whole day."
    const proposed = await post("pia", `/api/threads/${thread}/proposals`, { statement, threshold: 2 })
    expect(proposed.status).toBe(200)
    const { id } = await proposed.json() as { id: string }

    // The proposer sees their own statement; nobody else does.
    expect((await proposals(thread, "pia"))[0]).toMatchObject({ id, yours: true, statement, opened: false, readings: 0, threshold: 2, results: null })
    for (const who of ["ana", "eve", undefined]) {
      expect((await proposals(thread, who))[0]).toMatchObject({ id, yours: false, statement: null, opened: false, results: null })
    }
    // The proposer never draws their own: nothing else is there to read.
    expect((await openSession("pia", thread)).status).toBe(503)

    // Ana reads it, revealed at once: only that it was a sealed proposal.
    const first = await readOne("ana", thread)
    expect(first.item).toEqual({ item_kind: "proposal", item_ref: id })
    for (const words of first.words) expect(words).toContain(statement)
    expect(first.last).toMatchObject({ _tag: "Finished", reading: { thing: SEALED_PROPOSAL, reference: null } })
    expect((await proposals(thread, "ben"))[0]).toMatchObject({ readings: 1, opened: false, statement: null })
    const anaMine = await record("mine", "ana", await get("ana", "/api/readings/mine"))
    expect(anaMine.body).toContain(SEALED_PROPOSAL)
    // A member reads each proposal once.
    expect((await openSession("ana", thread)).status).toBe(503)

    // Ben reads it in a session of two, revealed at the end: it counts once
    // that session ends, and only then does the proposal open.
    const opened = await openSession("ben", thread, "end", "real", 2)
    const { id: session } = await opened.json() as { id: string }
    const { id: reading } = JSON.parse((await record("start", "ben", await post("ben", `/api/calibration-sessions/${session}/readings`))).body) as { id: string }
    for (let step = 0; step < 12; step++) {
      const answer = JSON.parse((await record("answer", "ben", await post("ben", `/api/readings/${reading}/answer`, { step, strong: false }))).body) as { _tag: string }
      if (answer._tag !== "Next") {
        expect(answer).toEqual({ _tag: "Sealed" })
        break
      }
    }
    expect((await proposals(thread, "cal"))[0]).toMatchObject({ readings: 1, opened: false, statement: null })

    // Before it opened, its statement reached no one but its proposer, in
    // any response: details, lists, pictures, answers, dashboards.
    const list = await record("list", undefined, await get(undefined, "/api/threads"))
    expect(list.body).not.toContain("Sitting quietly")
    for (const response of seen) {
      if (response.who === "pia" && response.where === "detail") continue
      expect(response.body.includes("Sitting quietly"), `${response.where} as ${response.who ?? "signed out"}`).toBe(false)
    }

    const ended = JSON.parse((await record("end", "ben", await post("ben", `/api/calibration-sessions/${session}/end`))).body) as {
      readings: Array<{ thing: string }>
    }
    // Ben's reading opened it, so its reveal names the statement.
    expect(ended.readings[0]!.thing).toBe(`“${statement}”`)
    for (const who of ["cal", "eve", undefined]) {
      const shown = (await proposals(thread, who))[0]!
      expect(shown).toMatchObject({ opened: true, statement, readings: 2 })
      // Both readings, from the thread's members only.
      expect(shown.results).toMatchObject({ total: 2 })
      expect(shown.results!.split.above + shown.results!.split.below).toBe(2)
    }
    // Ana's dashboard now names it too.
    expect((await record("mine", "ana", await get("ana", "/api/readings/mine"))).body).toContain(statement)
  })

  it("counts each member once, only official readings, and never the proposer", async () => {
    const { id } = await (await post("cal", `/api/threads/${thread}/proposals`, { statement: "Cold water wakes the mind.", threshold: 2 })).json() as { id: string }
    // Planted: the proposer's own reading (impossible through the engine),
    // and a reading with a failed baseline: neither counts.
    const plant = async (n: number, user: string, baselineFailed: number | null) => {
      const userId = (await api.db.prepare("SELECT id FROM users WHERE email = ?").bind(`${user}@proposals.example`).first<{ id: string }>())!.id
      await api.db.prepare(
        `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal, envelope_version,
           created_at, ended_at, thread_id)
         VALUES (?, ?, 1, 'real', 'calibration', 100, 1, 1, 'each', 'A', '2026-12-01', '2026-12-01', ?)`
      ).bind(`pp${n}`, userId, thread).run()
      await api.db.prepare(
        `INSERT INTO readings (id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, finished_at, session_id,
           item_kind, item_ref, signed_in, practice, envelope_version, blind, baseline_failed)
         VALUES (?, ?, 100, 300, 400, 200, 1, 4, 1, '2026-12-01', '2026-12-01', ?, 'proposal', ?, 1, 0, 'A', 1, ?)`
      ).bind(`pr${n}`, userId, `pp${n}`, id, baselineFailed).run()
    }
    await plant(1, "cal", null)
    await plant(2, "ben", 1)
    const read = await readOne("dot", thread)
    expect(read.item.item_ref).toBe(id)
    expect((await proposals(thread, "ana")).find((p) => p.id === id)).toMatchObject({ readings: 1, opened: false, statement: null })
    await readOne("ana", thread)
    expect((await proposals(thread, "ana")).find((p) => p.id === id)).toMatchObject({ readings: 2, opened: true })
  })

  it("keeps proposal readings with the thread: no item_stats, no shared stats", async () => {
    const counted = await api.db.prepare("SELECT COUNT(*) AS n FROM item_stats WHERE item_kind = 'proposal'").first<{ n: number }>()
    expect(counted?.n).toBe(0)
    const ref = (await api.db.prepare("SELECT id FROM thread_proposals LIMIT 1").first<{ id: string }>())!.id
    expect((await get(undefined, `/api/calibration-stats/proposal/${ref}`)).status).toBe(404)
    // An ordinary real session never draws a proposal.
    const opened = await openSession("eve", null)
    const { id: session } = await opened.json() as { id: string }
    const { id } = await (await post("eve", `/api/calibration-sessions/${session}/readings`)).json() as { id: string }
    const item = await api.db.prepare("SELECT item_kind FROM readings WHERE id = ?").bind(id).first<{ item_kind: string }>()
    expect(item?.item_kind).not.toBe("proposal")
  })

  it("stops a reading when its reader is removed from the thread", async () => {
    await post("ben", `/api/threads/${thread}/proposals`, { statement: "Walking counts as practice.", threshold: 3 })
    const opened = await openSession("dot", thread)
    const { id: session } = await opened.json() as { id: string }
    const { id } = await (await post("dot", `/api/calibration-sessions/${session}/readings`)).json() as { id: string }
    expect((await get("dot", `/api/readings/${id}/image?step=0`)).status).toBe(200)
    const detail = await (await get("pia", `/api/threads/${thread}`)).json() as { members: Array<{ id: string; name: string }> }
    const dot = detail.members.find((m) => m.name === "dot_p")!.id
    expect((await post("pia", `/api/threads/${thread}/members/remove`, { member: dot })).status).toBe(200)
    expect((await get("dot", `/api/readings/${id}/image?step=0`)).status).toBe(404)
    expect((await post("dot", `/api/readings/${id}/answer`, { step: 0, strong: true })).status).toBe(404)
    expect((await openSession("dot", thread)).status).toBe(400)
  })
})

// Session-scoped blindness when a proposal opens: an opened proposal's
// statement shows in the thread, so it is no longer drawn, and someone
// still reading it when it opens (or waiting for an end-of-session reveal)
// doesn't see it in the thread until their reading is revealed.
describe("a proposal that opens while it is being read", () => {
  let circle = ""
  beforeAll(async () => {
    const created = await post("pia", "/api/threads", { title: "Evening practice", body: "How do you wind down?", topic: "practice", about: null })
    circle = (await created.json() as { id: string }).id
    for (const name of ["ana", "ben", "cal", "eve"]) {
      expect((await post("pia", `/api/threads/${circle}/members`, { username: `${name}_p`, role: "member" })).status).toBe(200)
    }
  })

  // A session of two, so one finished reading doesn't end it.
  const startOne = async (who: string, reveal: "each" | "end" = "each") => {
    const opened = await openSession(who, circle, reveal, "real", 2)
    expect(opened.status).toBe(200)
    const { id: session } = await opened.json() as { id: string }
    const { id } = await (await post(who, `/api/calibration-sessions/${session}/readings`)).json() as { id: string }
    return { session, id }
  }
  const finish = async (who: string, id: string) => {
    for (let step = 0; step < 12; step++) {
      const answer = await (await post(who, `/api/readings/${id}/answer`, { step, strong: true })).json() as { _tag: string }
      if (answer._tag !== "Next") return answer
    }
    throw new Error("the reading didn't finish")
  }

  it("stays sealed to a reader until their reading finishes, and is never drawn once open", async () => {
    const statement = "Dimming the lights an hour before bed."
    const { id: proposal } = await (await post("ana", `/api/threads/${circle}/proposals`, { statement, threshold: 1 })).json() as { id: string }
    const ben = await startOne("ben")
    expect((await api.db.prepare("SELECT item_ref FROM readings WHERE id = ?").bind(ben.id).first<{ item_ref: string }>())?.item_ref).toBe(proposal)
    // Ben can't draw the same proposal again in another session while he reads it.
    expect((await openSession("ben", circle)).status).toBe(503)
    // Cal's reading opens it.
    const cal = await readOne("cal", circle)
    expect(cal.item.item_ref).toBe(proposal)
    expect(cal.last).toMatchObject({ _tag: "Finished", reading: { thing: `“${statement}”` } })
    for (const who of ["eve", "pia", undefined]) {
      expect((await proposals(circle, who)).find((p) => p.id === proposal)).toMatchObject({ opened: true, statement })
    }
    // Still sealed to Ben, who is reading it.
    const seenByBen = await (await get("ben", `/api/threads/${circle}`)).text()
    expect(seenByBen).not.toContain(statement)
    expect((await proposals(circle, "ben")).find((p) => p.id === proposal)).toMatchObject({ opened: false, statement: null, results: null })
    // Open now: nobody else draws it.
    expect((await openSession("eve", circle)).status).toBe(503)
    // Once Ben's reading finishes, it's revealed to him, and shows.
    expect(await finish("ben", ben.id)).toMatchObject({ _tag: "Finished", reading: { thing: `“${statement}”` } })
    expect((await proposals(circle, "ben")).find((p) => p.id === proposal)).toMatchObject({ opened: true, statement })
  })

  it("stays sealed to a reader whose session reveals at the end until it ends", async () => {
    const statement = "A warm bath settles the body."
    const made = await post("ana", `/api/threads/${circle}/proposals`, { statement, threshold: 1 })
    const { id: proposal } = await made.json() as { id: string }
    const eve = await startOne("eve", "end")
    expect(await finish("eve", eve.id)).toEqual({ _tag: "Sealed" })
    // Eve's reading isn't revealed yet, so it doesn't count; Cal's opens it.
    await readOne("cal", circle)
    expect((await proposals(circle, "ben")).find((p) => p.id === proposal)).toMatchObject({ opened: true, statement })
    expect(await (await get("eve", `/api/threads/${circle}`)).text()).not.toContain(statement)
    await post("eve", `/api/calibration-sessions/${eve.session}/end`)
    expect((await proposals(circle, "eve")).find((p) => p.id === proposal)).toMatchObject({ opened: true, statement })
  })
})

// Every endpoint of the API (found by reflection, so new ones are swept
// too), as the proposer, their thread mates, a moderator, someone outside
// the thread and signed out, with every id that could reach a sealed
// proposal: while one member is mid-reading it, another has finished
// (revealed at once) and a third waits for an end-of-session reveal. Its
// statement may reach only its proposer, in the thread's detail.
describe("a sealed proposal, swept", () => {
  const secret = "Lavender oil at dusk deepens sleep."
  const ids: Array<string> = []
  let circle = ""
  beforeAll(async () => {
    const created = await post("pia", "/api/threads", { title: "Sleep", body: "What helps?", topic: "practice", about: null, access: "members" })
    circle = (await created.json() as { id: string }).id
    for (const name of ["ana", "ben", "cal", "eve"]) await post("pia", `/api/threads/${circle}/members`, { username: `${name}_p`, role: "member" })
    const { id: proposal } = await (await post("ana", `/api/threads/${circle}/proposals`, { statement: secret, threshold: 25 })).json() as { id: string }
    const cal = await readOne("cal", circle)
    const end = await openSession("eve", circle, "end", "real", 2)
    const { id: eveSession } = await end.json() as { id: string }
    const { id: eveReading } = await (await post("eve", `/api/calibration-sessions/${eveSession}/readings`)).json() as { id: string }
    for (let step = 0; step < 12; step++) {
      const answer = await (await post("eve", `/api/readings/${eveReading}/answer`, { step, strong: false })).json() as { _tag: string }
      if (answer._tag !== "Next") break
    }
    const live = await openSession("ben", circle)
    const { id: benSession } = await live.json() as { id: string }
    const { id: benReading } = await (await post("ben", `/api/calibration-sessions/${benSession}/readings`)).json() as { id: string }
    for (let step = 0; step < 2; step++) await post("ben", `/api/readings/${benReading}/answer`, { step, strong: true })
    const members = (await (await get("pia", `/api/threads/${circle}`)).json() as { members: Array<{ id: string }> }).members
    ids.push(circle, proposal, cal.id, cal.session, eveSession, eveReading, benSession, benReading, members[1]!.id)
  })

  it("reaches no one but its proposer, from any endpoint", { timeout: 300_000 }, async () => {
    const endpoints: Array<{ method: string; path: string }> = []
    HttpApi.reflect(Api, { onGroup: () => {}, onEndpoint: ({ endpoint }) => void endpoints.push({ method: endpoint.method, path: endpoint.path }) })
    expect(endpoints.some((e) => e.path === "/api/threads/:id/proposals")).toBe(true)
    // Signing out last, so every other call still has its session.
    endpoints.sort((a, b) => Number(/signout/.test(a.path)) - Number(/signout/.test(b.path)))
    expect(await (await get("ana", `/api/threads/${circle}`)).text()).toContain(secret)
    const fill = (path: string): Array<string> => {
      const match = path.match(/:([a-z]+)/i)
      return match === null ? [path] : ids.flatMap((id) => fill(path.replace(match[0], encodeURIComponent(id))))
    }
    const payload = { step: 2, strong: true, thread: circle, kind: "real", mode: "calibration", precision: 100, itemCount: 1, reveal: "each" }
    let calls = 0
    let reachedDetail = 0
    for (const endpoint of endpoints) {
      for (const path of fill(endpoint.path)) {
        for (const who of ["ana", "ben", "cal", "eve", "pia", "dot", undefined]) {
          const sends = endpoint.method === "GET" ? ["", "?step=2"].map((q) => () => get(who, `${path}${q}`)) : [{}, payload].map((body) => () =>
            api.send(endpoint.method, path, body, { ...fresh(), ...(who === undefined ? {} : { cookie: people[who]! }) })
          )
          for (const send of sends) {
            const response = await send()
            const bytes = new Uint8Array(await response.arrayBuffer())
            const body = response.headers.get("content-type")?.includes("image/png")
              ? Array.from(bytes, (b) => String.fromCharCode(b)).join("")
              : new TextDecoder().decode(bytes)
            calls++
            const where = `${endpoint.method} ${path} as ${who ?? "signed out"}`
            // The proposer's own view (until the sweep has her leave).
            if (who === "ana" && endpoint.method === "GET" && path === `/api/threads/${circle}`) continue
            if (endpoint.method === "GET" && path === `/api/threads/${circle}` && response.status === 200) {
              if (who !== undefined && who !== "dot" && body.includes('"canRead":true')) reachedDetail++
            }
            expect(body.includes(secret), `${where} carries the sealed statement`).toBe(false)
          }
        }
      }
    }
    expect(calls).toBeGreaterThan(500)
    // The thread mates really did read the thread's detail.
    expect(reachedDetail).toBeGreaterThan(0)
    // Still sealed: the sweep's own calls couldn't open it.
    expect((await api.db.prepare("SELECT opened_at FROM thread_proposals WHERE id = ?").bind(ids[1]).first<{ opened_at: string | null }>())?.opened_at)
      .toBeNull()
  })
})
