import { afterAll, describe, expect, it } from "vitest"
import { topics } from "../catalog/catalog.ts"
import { makeTestApi } from "../testing.ts"

// When a session's items are revealed: after each reading, or only once the
// session ends. Revealed at the end, nothing of a finished item, its name or
// its level, reaches the tester until then.
// Topics only: signed-in testers leave the members' pool (members.test.ts).
const api = await makeTestApi({ statements: true, memberPool: false })
afterAll(() => api.dispose())

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `203.0.113.${ip++ % 250}-${ip}` })
// Real calibration needs sign-in (Matt, 2026-12-18): the helpers act as a
// signed-in tester unless given another cookie.
const tester = await api.signIn("tester@reveal.example")
const withCookie = (cookie: string = tester) => ({ cookie })
const settings = (reveal: string, itemCount = 2) => ({ kind: "real", mode: "calibration", precision: 100, itemCount, reveal })

const open = async (reveal: string, itemCount = 2, cookie?: string) =>
  (await (await api.send("POST", "/api/calibration-sessions", settings(reveal, itemCount), { ...fresh(), ...withCookie(cookie) }))
    .json() as { id: string }).id
const start = async (session: string, cookie?: string) => {
  const res = await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), ...withCookie(cookie) })
  return { status: res.status, text: await res.text() }
}
const end = (session: string, cookie?: string, headers: Record<string, string> = {}) =>
  api.send("POST", `/api/calibration-sessions/${session}/end`, {}, { ...withCookie(cookie), ...headers })
const titleOf = async (reading: string) => {
  const row = await api.db.prepare("SELECT item_ref FROM readings WHERE id = ?").bind(reading).first<{ item_ref: string }>()
  return topics.find((t) => t.id === row!.item_ref)!.title
}

// Reads a reading to the end, answering Strong, and returns every response
// body on the way, the last one included.
const finish = async (id: string, cookie?: string) => {
  const bodies: Array<string> = []
  for (let step = 0; step < 12; step++) {
    const picture = await api.call(`/api/readings/${id}/image?step=${step}`, { headers: withCookie(cookie) })
    expect(picture.status).toBe(200)
    const text = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, withCookie(cookie))).text()
    bodies.push(text)
    if (JSON.parse(text)._tag !== "Next") return bodies
  }
  throw new Error("the reading never finished")
}

describe("revealed at the end", () => {
  it("sends nothing of a finished item, its name or its level, until the session ends", async () => {
    const ada = await api.signIn("ada@reveal.example")
    const session = await open("end", 2, ada)
    const bodies: Array<string> = []
    const titles: Array<string> = []
    for (let i = 0; i < 2; i++) {
      const started = await start(session, ada)
      expect(started.status).toBe(200)
      const id = JSON.parse(started.text).id as string
      titles.push(await titleOf(id))
      const read = await finish(id, ada)
      // The last answer says only that the reading is done.
      expect(read.at(-1)).toBe(`{"_tag":"Sealed"}`)
      bodies.push(started.text, ...read)
      // Not on the dashboard yet either, while the session runs.
      if (i === 0) {
        const mine = await (await api.call("/api/readings/mine", { headers: { cookie: ada } })).text()
        bodies.push(mine)
        expect(JSON.parse(mine)).toEqual({ real: { readings: [], total: 0 }, practice: { readings: [], total: 0 } })
      }
    }
    for (const body of bodies) {
      for (const title of titles) expect(body.toLowerCase()).not.toContain(title.toLowerCase())
      expect(body).not.toMatch(/thing|reference|"lo"|"hi"/)
    }

    // The last reading closed the session, so the dashboard has them now;
    // ending it reveals both, in order.
    const ended = await end(session, ada)
    expect(ended.status).toBe(200)
    const { readings } = await ended.json() as { readings: Array<{ thing: string; lo: number; hi: number }> }
    expect(readings.map((r) => r.thing)).toEqual(titles)
    const mine = await (await api.call("/api/readings/mine", { headers: { cookie: ada } })).json() as { real: { total: number } }
    expect(mine.real.total).toBe(2)
    // Asking again reveals the same readings.
    expect((await (await end(session, ada)).json() as { readings: Array<unknown> }).readings).toHaveLength(2)
  })

  it("ends a session early: sets ended_at, sets aside the reading under way, and reveals the finished ones", async () => {
    const session = await open("end", 3)
    const first = JSON.parse((await start(session)).text).id as string
    await finish(first)
    const underWay = JSON.parse((await start(session)).text).id as string
    expect((await api.call(`/api/readings/${underWay}/image?step=0`, { headers: withCookie() })).status).toBe(200)

    const ended = await end(session)
    expect(ended.status).toBe(200)
    expect((await ended.json() as { readings: Array<{ thing: string }> }).readings.map((r) => r.thing)).toEqual([await titleOf(first)])
    const row = await api.db.prepare("SELECT ended_at, reading_id FROM calibration_sessions WHERE id = ?").bind(session)
      .first<{ ended_at: string | null; reading_id: string | null }>()
    expect(row!.ended_at).not.toBeNull()
    expect(row!.reading_id).toBeNull()
    // The reading under way shows and takes nothing more, and nothing new starts.
    expect((await api.call(`/api/readings/${underWay}/image?step=0`, { headers: withCookie() })).status).toBe(404)
    expect((await api.send("POST", `/api/readings/${underWay}/answer`, { step: 0, strong: true }, withCookie())).status).toBe(404)
    expect((await start(session)).status).toBe(404)
  })

  it("counts a sealed reading nowhere until its session ends, and lists readings from before the envelope", async () => {
    const cy = await api.signIn("cy@reveal.example")
    const me = async () => (await (await api.call("/api/auth/me", { headers: { cookie: cy } })).json() as { readings: number }).readings
    const mine = async () => (await (await api.call("/api/readings/mine", { headers: { cookie: cy } })).json() as { real: { total: number } }).real.total
    const session = await open("end", 2, cy)
    await finish(JSON.parse((await start(session, cy)).text).id as string, cy)
    expect([await me(), await mine()]).toEqual([0, 0])

    // A session from before the envelope was stored as 'end' but named each
    // item at its last answer; left unfinished, its readings still list.
    const { user_id } = (await api.db.prepare("SELECT user_id FROM calibration_sessions WHERE id = ?").bind(session)
      .first<{ user_id: string }>())!
    await api.db.prepare(
      `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, deck, blind, reveal, envelope_version, created_at)
       VALUES ('before-envelope', ?, 1, 'real', 'calibration', 100, 3, NULL, NULL, 'end', NULL, '2026-12-01')`
    ).bind(user_id).run()
    await api.db.prepare(
      `INSERT INTO readings (id, statement_id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, finished_at,
         session_id, item_kind, item_ref, signed_in, practice)
       VALUES ('before-envelope-1', NULL, ?, 100, 300, 400, 350, 1, 4, 1, '2026-12-01', '2026-12-01', 'before-envelope', 'topic', ?, 1, 0)`
    ).bind(user_id, topics[0]!.id).run()
    expect([await me(), await mine()]).toEqual([1, 1])

    await end(session, cy)
    expect([await me(), await mine()]).toEqual([2, 2])
  })

  it("lets only the session's tester end it, from the site", async () => {
    const ada = await api.signIn("ada2@reveal.example")
    const bo = await api.signIn("bo2@reveal.example")
    const session = await open("end", 1, ada)
    expect((await end(session, bo)).status).toBe(404)
    expect((await api.send("POST", `/api/calibration-sessions/${session}/end`, {}, {})).status).toBe(404)
    expect((await end("not-a-session")).status).toBe(404)
    expect((await end(session, ada, { origin: "https://evil.example" })).status).toBe(403)
    const row = await api.db.prepare("SELECT ended_at FROM calibration_sessions WHERE id = ?").bind(session).first<{ ended_at: string | null }>()
    expect(row!.ended_at).toBeNull()
  })
})

describe("revealed after each reading", () => {
  it("names each item with its last answer, and ending the session lists them", async () => {
    const session = await open("each", 2)
    const things: Array<string> = []
    for (let i = 0; i < 2; i++) {
      const id = JSON.parse((await start(session)).text).id as string
      const last = JSON.parse((await finish(id)).at(-1)!) as { _tag: string; reading: { thing: string } }
      expect(last._tag).toBe("Finished")
      expect(last.reading.thing).toBe(await titleOf(id))
      things.push(last.reading.thing)
    }
    expect((await (await end(session)).json() as { readings: Array<{ thing: string }> }).readings.map((r) => r.thing)).toEqual(things)
  })

  it("refuses a session with no reveal, or an unknown one", async () => {
    for (const reveal of [undefined, "never"]) {
      const res = await api.send("POST", "/api/calibration-sessions", { ...settings("each"), reveal }, fresh())
      expect(res.status).toBe(400)
    }
  })
})
