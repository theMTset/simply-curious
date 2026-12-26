// Step 9: members as calibration items. A member's level is hidden from
// every person; readings of a member are filed under a keyed pseudonym,
// sealed at rest, kept as coarse bands only, revealed only as "a member",
// and the member is told only when their level rises a band.
import { Effect } from "effect"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import { ENVELOPE_BYTES, sealOf } from "#domain/envelope"
import { FIRST_CUT } from "#domain/narrowing"
import { Env } from "../Env.ts"
import { makeTestApi, makeTestEnv } from "../testing.ts"
import { realCandidates } from "./engine.ts"
import { envelopeKey, unseal } from "./envelope.ts"
import { lessCalibrated } from "./items.ts"
import {
  bandOf,
  currentBand,
  DEV_MEMBER_KEY,
  emptyState,
  GROUP_MIN,
  groupBandCounts,
  memberCandidates,
  memberKeyBytes,
  memberKeys,
  memberLabel,
  memberSteps,
  MIN_BAND_READINGS,
  poolMembers,
  pseudonymOf,
  recordMemberReading,
  sealReadingState,
  withReading
} from "./members.ts"

// Keep topic-specific draws deterministic when the migrations seed Opinion articles.
const api = await makeTestApi({ seed: "UPDATE opinion_articles SET calibrate = 0;" })
afterAll(() => api.dispose())

const LOCAL = "http://localhost:5173"
const SITE = "https://simplycurious.example"
const REAL_KEY = btoa("0123456789abcdef0123456789abcdef")

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `203.0.113.${ip++ % 250}-${ip}` })
const withCookie = (cookie?: string) => (cookie === undefined ? {} : { cookie })

const runWith = <A>(effect: Effect.Effect<A, never, Env>, env = api.env) => Effect.runPromise(effect.pipe(Effect.provideService(Env, env)))

let users = 0
const newMember = async () => {
  const email = `member${users++}@example.com`
  const cookie = await api.signIn(email)
  const { id } = (await api.db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())!
  const keys = (await runWith(memberKeys(api.env)))!
  return { cookie, email, id, pseudonym: await pseudonymOf(keys, id) }
}

const openReal = async (cookie: string | undefined, settings: Record<string, unknown> = {}) => {
  const opened = await api.send(
    "POST",
    "/api/calibration-sessions",
    { kind: "real", mode: "calibration", precision: 10, itemCount: 2, reveal: "each", ...settings },
    { ...fresh(), ...withCookie(cookie) }
  )
  expect(opened.status).toBe(200)
  return (await opened.json() as { id: string }).id
}

// A session's live reading set to a member, then started through the
// engine: starting again reads the live item afresh, so this reads the
// member exactly as a drawn one would be read.
let planted = 0
const readMember = async (cookie: string, member: { readonly id: string; readonly pseudonym: string }, settings: Record<string, unknown> = {}, version?: "A" | "B") => {
  const { pseudonym } = member
  const session = await openReal(cookie, settings)
  if (version !== undefined) {
    await api.db.prepare("UPDATE calibration_sessions SET envelope_version = ? WHERE id = ?").bind(version, session).run()
  }
  const seed = `plant${planted++}`
  // Sealed as a drawn member's reading is: its start, and whose it is.
  const state = await runWith(sealReadingState(seed, { lo: 0, hi: 1000, threshold: 200, owner: member.id, filler: false }))
  await api.db.prepare(
    `INSERT INTO readings (id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, session_id, item_kind,
       item_ref, signed_in, practice, blind, member_state)
     SELECT ?, user_id, precision, 0, 1000, 200, 1, 0, 0, ?, id, 'member', ?, 1, 0, 1, ? FROM calibration_sessions WHERE id = ?`
  ).bind(seed, new Date().toISOString(), pseudonym, state, session).run()
  await api.db.prepare("UPDATE calibration_sessions SET reading_id = ? WHERE id = ?").bind(seed, session).run()
  const started = await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), cookie })
  expect(started.status).toBe(200)
  const { id } = await started.json() as { id: string }
  return { session, id }
}

const answer = (id: string, step: number, strong: boolean, cookie: string) =>
  api.send("POST", `/api/readings/${id}/answer`, { step, strong }, { cookie })

// Answers until the reading finishes; returns the last answer's body.
const finish = async (id: string, cookie: string, strong: (step: number) => boolean = () => true, from = 0) => {
  for (let step = from; step < 12; step++) {
    const body = await (await answer(id, step, strong(step), cookie)).json() as { _tag: string }
    if (body._tag !== "Next") return body
  }
  throw new Error("The reading didn't finish.")
}

const readingRow = (id: string) =>
  api.db.prepare("SELECT * FROM readings WHERE id = ?").bind(id).first<Record<string, unknown>>()

beforeEach(async () => {
  await api.db.prepare("DELETE FROM link_requests").run()
  await api.db.prepare("DELETE FROM member_levels").run()
})

describe("the member key", () => {
  it("is MEMBER_KEY, or the dev key on localhost only", () => {
    const dev = Uint8Array.from(atob(DEV_MEMBER_KEY), (c) => c.charCodeAt(0))
    expect(memberKeyBytes({ memberKey: null, origin: LOCAL })).toEqual(dev)
    expect(memberKeyBytes({ memberKey: REAL_KEY, origin: SITE })).toEqual(Uint8Array.from(atob(REAL_KEY), (c) => c.charCodeAt(0)))
    // Without a key in production, members simply aren't in the pool.
    expect(memberKeyBytes({ memberKey: null, origin: SITE })).toBeNull()
    expect(memberKeyBytes({ memberKey: null, origin: null })).toBeNull()
    // The dev key is never used outside localhost, even when set.
    expect(memberKeyBytes({ memberKey: DEV_MEMBER_KEY, origin: SITE })).toBeNull()
    expect(memberKeyBytes({ memberKey: "not base64!", origin: SITE })).toBeNull()
    expect(memberKeyBytes({ memberKey: btoa("too short"), origin: SITE })).toBeNull()
    // Never the envelope key's secret: one leak would open both.
    expect(memberKeyBytes({ memberKey: REAL_KEY, envelopeKey: REAL_KEY, origin: SITE })).toBeNull()
    expect(memberKeyBytes({ memberKey: REAL_KEY, envelopeKey: ` ${REAL_KEY}\n`, origin: SITE })).toBeNull()
    expect(memberKeyBytes({ memberKey: REAL_KEY, envelopeKey: btoa("fedcba9876543210fedcba9876543210"), origin: SITE })).not.toBeNull()
  })

  it("gives each member one pseudonym per key, with nothing of their id in it", async () => {
    const dev = (await runWith(memberKeys({ memberKey: null, origin: LOCAL } as Env["Service"])))!
    const real = (await runWith(memberKeys({ memberKey: REAL_KEY, origin: SITE } as Env["Service"])))!
    const a = await pseudonymOf(dev, "user-a")
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(await pseudonymOf(dev, "user-a")).toBe(a)
    expect(await pseudonymOf(dev, "user-b")).not.toBe(a)
    expect(await pseudonymOf(real, "user-a")).not.toBe(a)
    expect(a).not.toContain("user")
    expect(memberLabel(a)).toBe(`#${a.slice(0, 8)}`)
  })
})

describe("coarse bands", () => {
  it("are Hawkins' three: force below 200, power to 499, then the high levels", () => {
    expect(bandOf(0, 100)).toBe(0)
    expect(bandOf(150, 200)).toBe(0)
    expect(bandOf(200, 250)).toBe(1)
    expect(bandOf(450, 500)).toBe(1)
    expect(bandOf(500, 550)).toBe(2)
    expect(bandOf(900, 1000)).toBe(2)
  })

  it("settle a member's band from MIN_BAND_READINGS readings, by the median", () => {
    expect(MIN_BAND_READINGS).toBe(3)
    expect(currentBand([0, 0, 0])).toBeNull()
    expect(currentBand([1, 1, 0])).toBeNull()
    expect(currentBand([2, 1, 0])).toBe(0)
    expect(currentBand([1, 1, 1])).toBe(1)
    expect(currentBand([1, 1, 2])).toBe(1)
    expect(currentBand([0, 1, 3])).toBe(2)
  })

  it("tell a member only of a rise past the highest band they've been told of", () => {
    const after = (bands: ReadonlyArray<number>) => {
      let state = emptyState
      const rose: Array<boolean> = []
      for (const band of bands) {
        const next = withReading(state, band, "2026-12-12")
        state = next.state
        rose.push(next.rose)
      }
      return { state, rose }
    }
    // The first settled band is noted silently.
    expect(after([1, 1, 1]).rose).toEqual([false, false, false])
    expect(after([1, 1, 1]).state).toEqual({ counts: [0, 3, 0], told: 1, notices: [] })
    // A rise is told once.
    expect(after([1, 1, 1, 2, 2, 2, 2]).rose).toEqual([false, false, false, false, false, false, true])
    // A fall is never told, and coming back up isn't a rise either.
    const fall = after([1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1])
    expect(fall.rose.every((r) => !r)).toBe(true)
    expect(fall.state.told).toBe(1)
  })
})

describe("group stats", () => {
  it("are refused for a group under GROUP_MIN members", () => {
    expect(GROUP_MIN).toBe(20)
    expect(groupBandCounts(Array.from({ length: GROUP_MIN - 1 }, () => 1))).toBeNull()
    expect(groupBandCounts([])).toBeNull()
  })

  it("count each band with a little noise, never below zero", () => {
    const bands = [...Array.from({ length: 12 }, () => 0), ...Array.from({ length: 8 }, () => 1)]
    // No noise when the draw is the middle of the range.
    expect(groupBandCounts(bands, () => 0.5)).toEqual([12, 8, 0])
    // Noise moves counts a little, and an empty band never goes negative.
    const low = groupBandCounts(bands, () => 0.1)!
    expect(low.every((c) => c >= 0)).toBe(true)
    expect(low[0]).toBeLessThan(12)
    expect(low[2]).toBe(0)
    const draws = Array.from({ length: 200 }, () => groupBandCounts(bands)!)
    expect(draws.every((counts) => counts.every((c) => Number.isInteger(c) && c >= 0))).toBe(true)
    expect(draws.some((counts) => counts[0] !== 12)).toBe(true)
    const mean = draws.reduce((n, counts) => n + counts[0]!, 0) / draws.length
    expect(Math.abs(mean - 12)).toBeLessThan(1)
  })
})

describe("the pool", () => {
  it("holds every member unless they turned it off, and never the tester", async () => {
    const a = await newMember()
    const b = await newMember()
    const pool = await runWith(poolMembers)
    expect(pool.map((m) => m.pseudonym)).toEqual(expect.arrayContaining([a.pseudonym, b.pseudonym]))
    const refs = await runWith(memberCandidates(a.id).refs)
    expect(refs).toContain(b.pseudonym)
    expect(refs).not.toContain(a.pseudonym)
    // Turned off: out of the pool.
    expect((await api.send("PUT", "/api/account/pool", { inPool: false }, { cookie: b.cookie })).status).toBe(200)
    expect(await runWith(memberCandidates(a.id).refs)).not.toContain(b.pseudonym)
    await api.send("PUT", "/api/account/pool", { inPool: true }, { cookie: b.cookie })
    expect(await runWith(memberCandidates(a.id).refs)).toContain(b.pseudonym)
  })

  it("is open only to signed-in sessions, so a member never draws themselves", async () => {
    const a = await newMember()
    expect(await runWith(memberCandidates(null).refs)).toEqual([])
    // With only the tester left in the pool, a draw never gives a member.
    await api.db.prepare("UPDATE profiles SET in_pool = 0 WHERE user_id != ?").bind(a.id).run()
    await api.db.prepare(
      "INSERT INTO profiles (user_id, in_pool, updated_at) SELECT id, 0, 'x' FROM users WHERE id != ? AND id NOT IN (SELECT user_id FROM profiles)"
    ).bind(a.id).run()
    expect(await runWith(memberCandidates(a.id).refs)).toEqual([])
    for (let i = 0; i < 20; i++) {
      const item = await runWith(lessCalibrated(realCandidates(a.id)).pick([]))
      expect(item?.kind).toBe("topic")
    }
    await api.db.prepare("UPDATE profiles SET in_pool = 1").run()
  })

  it("has members drawn like any item, counted from member_levels and never item_stats", async () => {
    const a = await newMember()
    const b = await newMember()
    const onlyMembers = lessCalibrated([memberCandidates(a.id)])
    const drawn = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const item = (await runWith(onlyMembers.pick([])))!
      expect(item.kind).toBe("member")
      expect(item.ref).not.toBe(a.pseudonym)
      expect(item.ref).not.toBe(b.id)
      drawn.add(item.ref)
    }
    expect(drawn).toContain(b.pseudonym)
    const counts = await runWith(memberCandidates(a.id).counts!)
    expect(counts).toBeInstanceOf(Map)
  })

  it("has no members without a key outside localhost, and has them with a real key", async () => {
    const a = await newMember()
    const site = { ...api.env, origin: SITE, memberKey: null }
    expect(await runWith(poolMembers, site)).toEqual([])
    expect(await runWith(memberCandidates(a.id).refs, site)).toEqual([])
    const keyed = { ...api.env, origin: SITE, memberKey: REAL_KEY }
    const pool = await runWith(poolMembers, keyed)
    expect(pool.length).toBeGreaterThan(0)
    // Another key, other pseudonyms.
    expect(pool.find((m) => m.userId === a.id)!.pseudonym).not.toBe(a.pseudonym)
  })
})

describe("reading a member", () => {
  it("reveals only that it was a member, after each reading", async () => {
    const tester = await newMember()
    const member = await newMember()
    const { id } = await readMember(tester.cookie, member)
    const last = await finish(id, tester.cookie)
    expect(last).toEqual({ _tag: "Finished", reading: { _tag: "MemberReading" } })
  })

  it("reveals only that it was a member at the end, and on the dashboard", async () => {
    const tester = await newMember()
    const member = await newMember()
    const { id, session } = await readMember(tester.cookie, member, { reveal: "end", itemCount: 1 })
    expect(await finish(id, tester.cookie)).toEqual({ _tag: "Sealed" })
    const ended = await (await api.send("POST", `/api/calibration-sessions/${session}/end`, {}, { cookie: tester.cookie })).json()
    expect(ended).toEqual({ readings: [{ _tag: "MemberReading" }] })
    const mine = await (await api.call("/api/readings/mine", { headers: { cookie: tester.cookie } })).json() as {
      real: { readings: Array<Record<string, unknown>> }
    }
    const listed = mine.real.readings.find((r) => r["id"] === id)!
    expect(Object.keys(listed).sort()).toEqual(["_tag", "baselineFailed", "blind", "byHand", "finishedAt", "id", "permissionNo", "precision"])
    expect(listed["_tag"]).toBe("MemberReading")
  })

  it("files the reading under the pseudonym, seals its range while it runs and keeps none after", async () => {
    const tester = await newMember()
    const member = await newMember()
    const { id } = await readMember(tester.cookie, member)
    const started = (await readingRow(id))!
    expect(started["item_kind"]).toBe("member")
    expect(started["item_ref"]).toBe(member.pseudonym)
    // Sealed from the start: nothing in plain form says whose it is.
    expect(typeof started["member_state"]).toBe("string")
    expect(String(started["member_state"])).not.toContain(member.id)
    // Two steps in: the plain columns still show only the start.
    await answer(id, 0, true, tester.cookie)
    await answer(id, 1, false, tester.cookie)
    const running = (await readingRow(id))!
    expect([running["lo"], running["hi"], running["threshold"]]).toEqual([0, 1000, FIRST_CUT])
    expect(typeof running["member_state"]).toBe("string")
    expect(String(running["member_state"])).not.toMatch(/"lo"|"hi"|threshold/)
    await finish(id, tester.cookie, (step) => step >= 2, 2)
    const done = (await readingRow(id))!
    expect(done["done"]).toBe(1)
    expect([done["lo"], done["hi"], done["threshold"], done["answered"], done["member_state"]]).toEqual([0, 1000, FIRST_CUT, 0, null])
    // No row anywhere names the member: not the reading, not member_levels.
    for (const table of ["readings", "member_levels", "item_stats"]) {
      const rows = await api.db.prepare(`SELECT * FROM ${table}`).all<Record<string, unknown>>()
      expect(JSON.stringify(rows.results)).not.toContain(member.id)
      expect(JSON.stringify(rows.results)).not.toContain(member.email)
    }
    // Its band went, sealed, to member_levels; nothing to item_stats.
    const level = (await api.db.prepare("SELECT * FROM member_levels WHERE pseudonym = ?").bind(member.pseudonym).first<Record<string, unknown>>())!
    expect(Object.keys(level).sort()).toEqual(["band_enc", "pseudonym", "reading_count", "updated_at"])
    expect(level["reading_count"]).toBe(1)
    expect(String(level["band_enc"])).not.toMatch(/counts|told|\[/)
    expect(String(level["updated_at"])).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect((await api.db.prepare("SELECT COUNT(*) AS n FROM item_stats WHERE item_kind = 'member'").first<{ n: number }>())!.n).toBe(0)
  })

  it("keeps the envelope the same size, and seals the member in version B without a name", async () => {
    const tester = await newMember()
    const member = await newMember()
    await api.send("PUT", "/api/account/profile", { firstName: "Grace", username: "grace_h", location: "", bio: "" }, { cookie: member.cookie })
    const { id } = await readMember(tester.cookie, member, {}, "B")
    const png = new Uint8Array(await (await api.call(`/api/readings/${id}/image?step=0`, { headers: { cookie: tester.cookie } })).arrayBuffer())
    expect(png.length).toBe(ENVELOPE_BYTES)
    const words = await unseal(sealOf(png)!, envelopeKey(api.env)!, id, 0)
    expect(words).toMatch(new RegExp(`^Member ${memberLabel(member.pseudonym)} calibrates (at or above|below) 200\\.$`))
    expect(words).not.toMatch(/Grace|grace_h|member\d+@/)
    // Version A carries nothing of the member, at the same size.
    const a = await readMember(tester.cookie, member, {}, "A")
    const aPng = new Uint8Array(await (await api.call(`/api/readings/${a.id}/image?step=0`, { headers: { cookie: tester.cookie } })).arrayBuffer())
    expect(aPng.length).toBe(ENVELOPE_BYTES)
  })

  it("can't go on once the member leaves the pool, or without the key", async () => {
    const tester = await newMember()
    const member = await newMember()
    const { id } = await readMember(tester.cookie, member)
    await answer(id, 0, true, tester.cookie)
    await api.send("PUT", "/api/account/pool", { inPool: false }, { cookie: member.cookie })
    expect((await api.call(`/api/readings/${id}/image?step=1`, { headers: { cookie: tester.cookie } })).status).toBe(404)
    await api.send("PUT", "/api/account/pool", { inPool: true }, { cookie: member.cookie })
    expect((await api.call(`/api/readings/${id}/image?step=1`, { headers: { cookie: tester.cookie } })).status).toBe(200)
    // The same database, served without a member key outside localhost.
    const noKey = makeTestEnv({ origin: SITE })
    const { makeHandler } = await import("../routes.ts")
    const h = makeHandler({ ...noKey.env, db: api.db })
    try {
      const response = await h.handler(new Request(`http://localhost:8787/api/readings/${id}/image?step=1`, { headers: { cookie: tester.cookie } }))
      expect(response.status).toBe(404)
    } finally {
      await h.dispose()
    }
  })

  it("always takes the same number of steps, whatever the member's level", async () => {
    expect([100, 10, 1].map(memberSteps)).toEqual([4, 8, 12])
    // Readings opened at an older precision still run to a fixed length.
    expect([50, 25].map(memberSteps)).toEqual([5, 6])
    const tester = await newMember()
    const member = await newMember()
    for (const precision of [100, 10, 1]) {
      // All Strong, all Weak and mixed: with the wording drawn at random,
      // these reach levels below 200 and above it.
      for (const strong of [() => true, () => false, (s: number) => s % 2 === 0, (s: number) => s % 3 === 0]) {
        for (let round = 0; round < 3; round++) {
          const { id } = await readMember(tester.cookie, member, { precision })
          let steps = 0
          for (; steps < 16; steps++) {
            const body = await (await answer(id, steps, strong(steps), tester.cookie)).json() as { _tag: string }
            if (body._tag !== "Next") break
          }
          expect(steps + 1, `precision ${precision}`).toBe(memberSteps(precision))
        }
      }
    }
    // Each still counted once.
    const row = (await api.db.prepare("SELECT reading_count FROM member_levels WHERE pseudonym = ?").bind(member.pseudonym).first<{ reading_count: number }>())!
    expect(row.reading_count).toBe(36)
  })

  it("keeps the narrowed range through filler steps", async () => {
    const tester = await newMember()
    const member = await newMember()
    const { id } = await readMember(tester.cookie, member, { precision: 100 })
    // Plant the wording so all Weak narrows to 0-100 in 2 steps: "above"
    // every time (Weak moves the top down).
    const readings: Array<string> = []
    for (let step = 0; step < 4; step++) {
      await api.db.prepare("UPDATE readings SET above = 1 WHERE id = ?").bind(id).run()
      readings.push((await (await answer(id, step, false, tester.cookie)).json() as { _tag: string })._tag)
    }
    expect(readings).toEqual(["Next", "Next", "Next", "Finished"])
    // Filler answers didn't move it: one force-band reading.
    for (let i = 0; i < 2; i++) {
      const again = await readMember(tester.cookie, member, { precision: 100 })
      for (let step = 0; step < 4; step++) {
        await api.db.prepare("UPDATE readings SET above = 1 WHERE id = ?").bind(again.id).run()
        // Strong on the filler steps would move the range up if counted.
        await answer(again.id, step, step >= 2, tester.cookie)
      }
    }
    // Three force readings settle the band at force: a rise from it later is told.
    for (let i = 0; i < 4; i++) await runWith(recordMemberReading(member.pseudonym, 600, 625))
    const notices = await (await api.call("/api/account/notifications", { headers: { cookie: member.cookie } })).json() as { notifications: Array<unknown> }
    expect(notices.notifications.length).toBe(1)
  })

  it("counts only official readings toward the member's band", async () => {
    const tester = await newMember()
    const member = await newMember()
    const { id } = await readMember(tester.cookie, member, { baseline: "failed" })
    await finish(id, tester.cookie)
    expect(await api.db.prepare("SELECT * FROM member_levels WHERE pseudonym = ?").bind(member.pseudonym).first()).toBeNull()
  })

  it("never shows up in a topic's stats, and members have none", async () => {
    const tester = await newMember()
    const member = await newMember()
    const { id } = await readMember(tester.cookie, member)
    await finish(id, tester.cookie)
    for (const ref of [member.pseudonym, member.id, memberLabel(member.pseudonym)]) {
      expect((await api.call(`/api/calibration-stats/member/${encodeURIComponent(ref)}`)).status).toBe(404)
    }
  })
})

describe("telling a member their level rose", () => {
  const record = (pseudonym: string, lo: number, hi: number) => runWith(recordMemberReading(pseudonym, lo, hi))
  const notices = async (cookie: string) =>
    (await (await api.call("/api/account/notifications", { headers: { cookie } })).json() as { notifications: Array<unknown> }).notifications

  it("tells them once when they rise a band, never the band, and never a fall", async () => {
    const member = await newMember()
    for (let i = 0; i < 3; i++) await record(member.pseudonym, 250, 300)
    expect(await notices(member.cookie)).toEqual([])
    for (let i = 0; i < 4; i++) await record(member.pseudonym, 600, 650)
    expect(await notices(member.cookie)).toEqual([
      { id: "level-rose-1", kind: "levelRose", createdOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), read: false }
    ])
    // Falling back is never told.
    for (let i = 0; i < 10; i++) await record(member.pseudonym, 50, 100)
    expect((await notices(member.cookie)).length).toBe(1)
    // Marked read, and still never anything but the day.
    const read = await (await api.send("POST", "/api/account/notifications/read", {}, { cookie: member.cookie })).json()
    expect(read).toEqual({ notifications: [{ id: "level-rose-1", kind: "levelRose", createdOn: expect.any(String), read: true }] })
  })

  it("keeps the notice sealed in the member's row: nothing in plain form names them", async () => {
    const member = await newMember()
    for (let i = 0; i < 3; i++) await record(member.pseudonym, 250, 300)
    for (let i = 0; i < 4; i++) await record(member.pseudonym, 600, 650)
    expect((await notices(member.cookie)).length).toBe(1)
    const tables = await api.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all<{ name: string }>()
    expect(tables.results.map((t) => t.name)).not.toContain("notifications")
    for (const { name } of tables.results) {
      const rows = JSON.stringify((await api.db.prepare(`SELECT * FROM "${name}"`).all()).results)
      if (["users", "sessions", "profiles", "login_tokens", "link_requests"].includes(name)) continue
      expect(rows, name).not.toContain(member.id)
    }
    // Another member sees none of it.
    const other = await newMember()
    expect(await notices(other.cookie)).toEqual([])
  })

  it("counts two readings that finish at once", async () => {
    const member = await newMember()
    await Promise.all(Array.from({ length: 6 }, () => record(member.pseudonym, 250, 300)))
    const row = (await api.db.prepare("SELECT reading_count FROM member_levels WHERE pseudonym = ?").bind(member.pseudonym).first<{ reading_count: number }>())!
    expect(row.reading_count).toBe(6)
  })

  it("skips a member who left the pool: the last answer isn't taken", async () => {
    const tester = await newMember()
    const member = await newMember()
    // Within 10 every reading takes at least 5 answers.
    const { id } = await readMember(tester.cookie, member, { precision: 10 })
    let step = 0
    for (; ; step++) {
      const body = await (await answer(id, step, true, tester.cookie)).json() as { _tag: string; step?: number }
      // Stop one answer short of the end.
      const next = await api.call(`/api/readings/${id}/image?step=${step + 1}`, { headers: { cookie: tester.cookie } })
      if (body._tag !== "Next" || next.status !== 200) throw new Error("finished too early")
      if (step === 2) break
    }
    await api.send("PUT", "/api/account/pool", { inPool: false }, { cookie: member.cookie })
    for (let s = step + 1; s < 12; s++) expect((await answer(id, s, true, tester.cookie)).status).toBe(404)
    expect(await api.db.prepare("SELECT * FROM member_levels WHERE pseudonym = ?").bind(member.pseudonym).first()).toBeNull()
  })
})

describe("how long a member's step takes", () => {
  // Counts the queries a call makes on the test D1.
  const counting = async (call: () => Promise<Response>) => {
    const prepare = api.db.prepare.bind(api.db)
    const sqls: Array<string> = []
    ;(api.db as { prepare: typeof prepare }).prepare = (sql: string) => {
      sqls.push(sql)
      return prepare(sql)
    }
    try {
      expect((await call()).status).toBe(200)
    } finally {
      ;(api.db as { prepare: typeof prepare }).prepare = prepare
    }
    return sqls
  }

  it("asks the database the same, however many members there are, as a topic's step does", async () => {
    const tester = await newMember()
    const member = await newMember()
    for (let i = 0; i < 5; i++) await newMember()
    const { id } = await readMember(tester.cookie, member)
    const memberSqls = await counting(() => api.call(`/api/readings/${id}/image?step=0`, { headers: { cookie: tester.cookie } }))
    // A topic in a real session of the same tester. Everyone leaves the
    // pool for the draw, members without a profile row too (they count as
    // in it), so the draw can only give a topic.
    await api.db.prepare("UPDATE profiles SET in_pool = 0").run()
    await api.db.prepare(
      "INSERT INTO profiles (user_id, in_pool, updated_at) SELECT id, 0, 'x' FROM users WHERE id NOT IN (SELECT user_id FROM profiles)"
    ).run()
    const session = await openReal(tester.cookie)
    const started = await (await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), cookie: tester.cookie })).json() as { id: string }
    await api.db.prepare("UPDATE profiles SET in_pool = 1").run()
    expect((await readingRow(started.id))!["item_kind"]).toBe("topic")
    const topicSqls = await counting(() => api.call(`/api/readings/${started.id}/image?step=0`, { headers: { cookie: tester.cookie } }))
    expect(memberSqls).toEqual(topicSqls)
    // No scan of every member: each query looks up rows by a key.
    for (const sql of memberSqls) expect(sql).toMatch(/WHERE [\s\S]*= \?/)
  })
})

describe("entering a member's number by hand", () => {
  it("finishes the reading as a member, counts it toward their band, and keeps nothing of the number", async () => {
    const tester = await newMember()
    const member = await newMember()
    // Only an approved calibrator types a number in.
    await api.db.prepare("INSERT INTO approved_calibrators (user_id, approved_at) VALUES (?, ?)").bind(tester.id, "2026-12-19").run()
    const { id } = await readMember(tester.cookie, member)
    expect((await answer(id, 0, true, tester.cookie)).status).toBe(200)
    const enter = (step: number, level: number) => api.send("POST", `/api/readings/${id}/enter`, { step, level }, { cookie: tester.cookie })
    // Off the scale: refused before the reading is even looked at, the same
    // for every item, and the reading goes on.
    const off = await enter(1, 1001)
    expect(off.status).toBe(400)
    expect(await off.text()).toContain("Enter a whole number from 0 to 1000.")
    expect((await enter(1, 2.5)).status).toBe(400)
    expect((await enter(0, 640)).status).toBe(404)
    const entered = await enter(1, 640)
    expect(await entered.json()).toEqual({ _tag: "Finished", reading: { _tag: "MemberReading" } })
    expect(await readingRow(id)).toMatchObject({
      done: 1,
      lo: 0,
      hi: 1000,
      answered: 0,
      threshold: FIRST_CUT,
      member_state: null,
      entry: "hand",
      precision: 1
    })
    const row = await api.db.prepare("SELECT reading_count FROM member_levels WHERE pseudonym = ?").bind(member.pseudonym)
      .first<{ reading_count: number }>()
    expect(row!.reading_count).toBe(1)
    // Finished: no second entry.
    expect((await enter(1, 640)).status).toBe(404)
  })
})
