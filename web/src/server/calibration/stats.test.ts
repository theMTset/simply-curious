// Step 5: the shared calibration data. Every real reading by a signed-in
// tester joins it; practice and anonymous readings (Matt, 2026-12-18:
// sign-in is required to calibrate) never do; stats are aggregate counts split by resolution,
// with filters, never a reading's row or its tester (unless the tester made
// their readings public); members never have stats; and a reading still
// sealed in a session revealed at the end isn't counted until it's revealed.
import { afterAll, describe, expect, it } from "vitest"
import { type CalibrationStats, MIN_APPROVED_TESTERS } from "#domain/CalibrationStats"
import { topics } from "../catalog/catalog.ts"
import { makeTestApi } from "../testing.ts"
import { histogram } from "./stats.ts"

// Topics only: signed-in testers leave the members' pool (members.test.ts),
// and the migrations' Opinion articles aren't drawn.
const api = await makeTestApi({ statements: true, memberPool: false, seed: "UPDATE opinion_articles SET calibrate = 0;" })
afterAll(() => api.dispose())

// A fresh topic for each test, so their readings don't mix.
let nextTopic = 10
const topic = () => topics[nextTopic++]!

let serial = 0
interface Planted {
  readonly ref: string
  readonly kind?: string
  readonly precision?: number
  readonly lo: number
  readonly hi: number
  readonly practice?: number
  readonly done?: number
  // A signed-in tester by default; null plants an anonymous reading.
  readonly user?: string | null
  readonly signedIn?: number
  readonly version?: string | null
  readonly baselineFailed?: number | null
  readonly permissionNo?: number | null
  readonly reveal?: string
  readonly ended?: boolean
  readonly finishedAt?: string
  // 'guided' by default; 'hand' for a number entered by hand.
  readonly entry?: string
  // 1 when its tester was an approved calibrator as it finished.
  readonly calibrator?: number
}

// Plants a finished reading in a session of its own, as the engine would
// leave it.
const plant = async (r: Planted) => {
  const n = serial++
  const session = `s${n}`
  const user = r.user === undefined ? await defaultUser() : r.user
  const signedIn = r.signedIn ?? (user === null ? 0 : 1)
  const version = r.version === undefined ? "A" : r.version
  await api.db.prepare(
    `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal,
       envelope_version, created_at, ended_at)
     VALUES (?, ?, ?, ?, 'calibration', ?, 1, 1, ?, ?, '2026-12-01T00:00:00Z', ?)`
  ).bind(
    session,
    user,
    signedIn,
    r.practice === 1 ? "practice" : "real",
    r.precision ?? 100,
    r.reveal ?? "each",
    version,
    r.ended === false ? null : "2026-12-01T01:00:00Z"
  ).run()
  const id = `r${n}`
  await api.db.prepare(
    `INSERT INTO readings (id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, finished_at,
       session_id, item_kind, item_ref, signed_in, practice, envelope_version, blind, baseline_failed, permission_no, entry,
       calibrator)
     VALUES (?, ?, ?, ?, ?, 200, 1, 4, ?, '2026-12-01T00:00:00Z', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`
  ).bind(
    id,
    user,
    r.precision ?? 100,
    r.lo,
    r.hi,
    r.done ?? 1,
    r.done === 0 ? null : (r.finishedAt ?? "2026-12-01T00:30:00Z"),
    session,
    r.kind ?? "topic",
    r.ref,
    signedIn,
    r.practice ?? 0,
    version,
    r.baselineFailed ?? null,
    r.permissionNo ?? null,
    r.entry ?? "guided",
    r.calibrator ?? 0
  ).run()
  return { id, session }
}

const addUser = async (email: string, profile?: { username?: string; firstName?: string; isPublic: boolean }) => {
  const id = `u-${serial++}`
  await api.db.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, '2026-01-01')").bind(id, email).run()
  if (profile !== undefined) {
    await api.db.prepare(
      "INSERT INTO profiles (user_id, first_name, username, readings_public, updated_at) VALUES (?, ?, ?, ?, '2026-01-01')"
    ).bind(id, profile.firstName ?? "", profile.username ?? null, profile.isPublic ? 1 : 0).run()
  }
  return id
}

let planter: Promise<string> | null = null
const defaultUser = () => (planter ??= addUser("planter@stats.example"))

const get = (kind: string, ref: string, query = "") => api.call(`/api/calibration-stats/${kind}/${encodeURIComponent(ref)}${query}`)
const stats = async (ref: string, query = "") => {
  const response = await get("topic", ref, query)
  expect(response.status).toBe(200)
  return await response.json() as CalibrationStats
}
const resolution = (s: { resolutions: CalibrationStats["official"]["resolutions"] }, precision: number) =>
  s.resolutions.find((r) => r.precision === precision)!

describe("the histogram math", () => {
  it("counts every reading above or below 200, and each resolution only its own", () => {
    const h = histogram([
      { precision: 100, lo: 200, hi: 300, count: 3 },
      { precision: 100, lo: 100, hi: 200, count: 1 },
      { precision: 50, lo: 200, hi: 250, count: 2 },
      { precision: 25, lo: 0, hi: 25, count: 4 },
      { precision: 25, lo: 0, hi: 25, count: 1 }
    ])
    expect(h.total).toBe(11)
    expect(h.split).toEqual({ threshold: 200, above: 5, below: 6, total: 11 })
    expect(h.resolutions).toEqual([
      { precision: 100, total: 4, bins: [{ lo: 100, hi: 200, count: 1 }, { lo: 200, hi: 300, count: 3 }] },
      { precision: 50, total: 2, bins: [{ lo: 200, hi: 250, count: 2 }] },
      { precision: 25, total: 5, bins: [{ lo: 0, hi: 25, count: 5 }] },
      { precision: 10, total: 0, bins: [] },
      { precision: 1, total: 0, bins: [] }
    ])
  })

  it("lists every precision, empty ones too, and an older one found only in the data", () => {
    expect(histogram([])).toEqual({
      total: 0,
      split: { threshold: 200, above: 0, below: 0, total: 0 },
      resolutions: [
        { precision: 100, total: 0, bins: [] },
        { precision: 10, total: 0, bins: [] },
        { precision: 1, total: 0, bins: [] }
      ]
    })
    expect(histogram([{ precision: 50, lo: 200, hi: 250, count: 1 }, { precision: 25, lo: 0, hi: 25, count: 1 }]).resolutions.map((r) => r.precision))
      .toEqual([100, 50, 25, 10, 1])
  })

  it("splits 10-wide and exact readings at 200 too: an exact 200 is \"200 and above\"", () => {
    const h = histogram([
      { precision: 10, lo: 190, hi: 200, count: 1 },
      { precision: 10, lo: 200, hi: 210, count: 2 },
      { precision: 1, lo: 199, hi: 199, count: 3 },
      { precision: 1, lo: 200, hi: 200, count: 4 },
      { precision: 1, lo: 0, hi: 0, count: 1 }
    ])
    expect(h.split).toEqual({ threshold: 200, above: 6, below: 5, total: 11 })
    // Since 2026-12-18 a guided reading's first statement cuts at 199,
    // worded "at or above 200": a range above 199 is 200 and above, and one
    // up to 199 below. An older "up to 200" stays below.
    expect(histogram([
      { precision: 10, lo: 199, hi: 210, count: 1 },
      { precision: 100, lo: 199, hi: 300, count: 2 },
      { precision: 10, lo: 190, hi: 199, count: 4 },
      { precision: 100, lo: 100, hi: 200, count: 8 }
    ]).split).toEqual({ threshold: 200, above: 3, below: 12, total: 15 })
    expect(h.resolutions.find((r) => r.precision === 1)).toEqual({
      precision: 1,
      total: 8,
      bins: [{ lo: 0, hi: 0, count: 1 }, { lo: 199, hi: 199, count: 3 }, { lo: 200, hi: 200, count: 4 }]
    })
  })
})

describe("the stats endpoint", () => {
  it("splits by resolution: above/below 200 from every reading, each resolution from its own", async () => {
    const t = topic()
    await plant({ ref: t.id, precision: 100, lo: 200, hi: 300 })
    await plant({ ref: t.id, precision: 100, lo: 200, hi: 300 })
    await plant({ ref: t.id, precision: 50, lo: 100, hi: 150 })
    await plant({ ref: t.id, precision: 25, lo: 400, hi: 425 })
    const s = await stats(t.id)
    expect(s.item).toEqual({ kind: "topic", ref: t.id })
    expect(s.filters).toEqual({ calibrators: "all", tagged: "exclude", version: "all" })
    expect(s.withheld).toEqual({ official: false, tagged: false })
    expect(s.official.split).toEqual({ threshold: 200, above: 3, below: 1, total: 4 })
    expect(resolution(s.official, 100)).toEqual({ precision: 100, total: 2, bins: [{ lo: 200, hi: 300, count: 2 }] })
    expect(resolution(s.official, 50)).toEqual({ precision: 50, total: 1, bins: [{ lo: 100, hi: 150, count: 1 }] })
    expect(resolution(s.official, 25)).toEqual({ precision: 25, total: 1, bins: [{ lo: 400, hi: 425, count: 1 }] })
    expect(s.tagged).toBeNull()
    expect(s.publicReadings).toEqual([])
  })

  it("is empty for an item no one has calibrated", async () => {
    const s = await stats(topic().id)
    expect(s.official.total).toBe(0)
    expect(s.official.resolutions.every((r) => r.total === 0 && r.bins.length === 0)).toBe(true)
  })

  it("reads a topic by its slug too, under its id", async () => {
    const t = topic()
    await plant({ ref: t.id, lo: 200, hi: 300 })
    const s = await stats(t.slug)
    expect(s.item.ref).toBe(t.id)
    expect(s.official.total).toBe(1)
  })

  it("never counts practice, or a reading not yet finished", async () => {
    const t = topic()
    await plant({ ref: t.id, lo: 200, hi: 300 })
    await plant({ ref: t.id, lo: 200, hi: 300, practice: 1 })
    await plant({ ref: t.id, lo: 0, hi: 1000, done: 0 })
    expect((await stats(t.id, "?tagged=include")).official.total).toBe(1)
    expect((await stats(t.id, "?tagged=include")).tagged!.total).toBe(0)
    // A practice deck's statements have no shared stats at all.
    expect((await get("practice", "1")).status).toBe(404)
  })

  it("counts only signed-in testers' readings: an anonymous real reading counts nowhere, tagged or not", async () => {
    const t = topic()
    const user = await addUser("signed@stats.example")
    await plant({ ref: t.id, lo: 200, hi: 300, user })
    await plant({ ref: t.id, lo: 200, hi: 300, user })
    // Anonymous real readings, as older local data has: clear, and tagged.
    await plant({ ref: t.id, lo: 100, hi: 200, user: null })
    await plant({ ref: t.id, lo: 0, hi: 100, user: null, baselineFailed: 1 })
    expect((await stats(t.id)).official.total).toBe(2)
    expect((await stats(t.id, "?calibrators=all")).official.total).toBe(2)
    const included = await stats(t.id, "?tagged=include")
    expect(included.official.total).toBe(2)
    expect(included.tagged!.total).toBe(0)
  })

  it("shows a typed-in number only from an approved calibrator (the counting rule), tagged ones too", async () => {
    const t = topic()
    await plant({ ref: t.id, precision: 10, lo: 200, hi: 210 })
    await plant({ ref: t.id, precision: 1, lo: 212, hi: 212 })
    // Typed in by approved calibrators: they count.
    await plant({ ref: t.id, precision: 1, lo: 437, hi: 437, entry: "hand", calibrator: 1 })
    await plant({ ref: t.id, precision: 1, lo: 150, hi: 150, entry: "hand", calibrator: 1 })
    await plant({ ref: t.id, precision: 1, lo: 90, hi: 90, entry: "hand", calibrator: 1, baselineFailed: 1 })
    // Typed in by someone not approved (before typing was limited): it
    // shows nowhere, not even with the tagged ones.
    await plant({ ref: t.id, precision: 1, lo: 999, hi: 999, entry: "hand" })
    await plant({ ref: t.id, precision: 1, lo: 998, hi: 998, entry: "hand", permissionNo: 1 })
    const every = await stats(t.id, "?tagged=include")
    expect(every.official.split).toEqual({ threshold: 200, above: 3, below: 1, total: 4 })
    expect(resolution(every.official, 1).bins).toEqual([
      { lo: 150, hi: 150, count: 1 },
      { lo: 212, hi: 212, count: 1 },
      { lo: 437, hi: 437, count: 1 }
    ])
    expect(every.tagged!.total).toBe(1)
  })

  it("shows only approved calibrators' readings in their view, withheld until 5 of them have read the item, with no public readings", async () => {
    expect(MIN_APPROVED_TESTERS).toBe(5)
    const t = topic()
    const calibrators = await Promise.all([0, 1, 2, 3, 4].map((i) => addUser(`cal${i}@stats.example`, { username: `cal_${i}`, isPublic: true })))
    // Ordinary members' readings, and the first four calibrators'.
    await plant({ ref: t.id, lo: 200, hi: 300 })
    await plant({ ref: t.id, lo: 0, hi: 100 })
    for (const user of calibrators.slice(0, 4)) await plant({ ref: t.id, lo: 300, hi: 400, user, calibrator: 1 })
    // One calibrator reading twice is still one calibrator.
    await plant({ ref: t.id, precision: 1, lo: 437, hi: 437, user: calibrators[0]!, entry: "hand", calibrator: 1 })
    const all = await stats(t.id)
    expect(all.official.total).toBe(7)
    expect(all.withheld).toEqual({ official: false, tagged: false })
    expect(all.publicReadings.length).toBe(5)
    const few = await stats(t.id, "?calibrators=approved")
    expect(few.filters.calibrators).toBe("approved")
    expect(few.withheld).toEqual({ official: true, tagged: false })
    expect(few.official.total).toBe(0)
    expect(few.official.split).toEqual({ threshold: 200, above: 0, below: 0, total: 0 })
    expect(few.publicReadings).toEqual([])
    // The fifth calibrator: now it shows, theirs alone.
    await plant({ ref: t.id, lo: 300, hi: 400, user: calibrators[4]!, calibrator: 1 })
    const enough = await stats(t.id, "?calibrators=approved")
    expect(enough.withheld).toEqual({ official: false, tagged: false })
    expect(enough.official.total).toBe(6)
    expect(enough.official.split).toEqual({ threshold: 200, above: 6, below: 0, total: 6 })
    // Never names anyone in this view, so it can't say who is approved.
    expect(enough.publicReadings).toEqual([])
    const text = JSON.stringify(enough)
    for (const i of [0, 1, 2, 3, 4]) expect(text).not.toContain(`cal_${i}`)
    // Tagged readings in this view have their own count of calibrators.
    await plant({ ref: t.id, lo: 0, hi: 100, user: calibrators[0]!, calibrator: 1, baselineFailed: 1 })
    const tagged = await stats(t.id, "?calibrators=approved&tagged=include")
    expect(tagged.withheld).toEqual({ official: false, tagged: true })
    expect(tagged.tagged).toMatchObject({ total: 0, baselineFailed: 0, permissionNo: 0 })
  })

  it("filters by envelope version; readings from before the envelope count only under all", async () => {
    const t = topic()
    await plant({ ref: t.id, lo: 200, hi: 300, version: "A" })
    await plant({ ref: t.id, lo: 200, hi: 300, version: "B" })
    await plant({ ref: t.id, lo: 200, hi: 300, version: "B" })
    await plant({ ref: t.id, lo: 200, hi: 300, version: null })
    expect((await stats(t.id)).official.total).toBe(4)
    expect((await stats(t.id, "?version=A")).official.total).toBe(1)
    expect((await stats(t.id, "?version=B")).official.total).toBe(2)
  })

  it("keeps baseline-failed and permission-no readings out of the official stats, and apart when included", async () => {
    const t = topic()
    await plant({ ref: t.id, lo: 200, hi: 300, baselineFailed: 0, permissionNo: 0 })
    await plant({ ref: t.id, lo: 200, hi: 300 })
    await plant({ ref: t.id, precision: 50, lo: 100, hi: 150, baselineFailed: 1, permissionNo: 0 })
    await plant({ ref: t.id, lo: 0, hi: 100, permissionNo: 1 })
    await plant({ ref: t.id, lo: 0, hi: 100, baselineFailed: 1, permissionNo: 1 })
    const excluded = await stats(t.id)
    expect(excluded.official.total).toBe(2)
    expect(excluded.tagged).toBeNull()
    const included = await stats(t.id, "?tagged=include")
    // The official histogram is the same either way.
    expect(included.official).toEqual(excluded.official)
    expect(included.tagged).toMatchObject({ total: 3, baselineFailed: 2, permissionNo: 2 })
    expect(included.tagged!.split).toEqual({ threshold: 200, above: 0, below: 3, total: 3 })
    expect(resolution(included.tagged!, 100)).toEqual({ precision: 100, total: 2, bins: [{ lo: 0, hi: 100, count: 2 }] })
    expect(resolution(included.tagged!, 50)).toEqual({ precision: 50, total: 1, bins: [{ lo: 100, hi: 150, count: 1 }] })
  })

  it("refuses a filter it doesn't know", async () => {
    const t = topic()
    expect((await get("topic", t.id, "?calibrators=everyone")).status).toBe(400)
    expect((await get("topic", t.id, "?calibrators=hand")).status).toBe(400)
    expect((await get("topic", t.id, "?version=C")).status).toBe(400)
    expect((await get("topic", t.id, "?tagged=yes")).status).toBe(400)
  })

  it("refuses an unknown item or kind", async () => {
    expect((await get("topic", "no-such-topic")).status).toBe(404)
    expect((await get("article", topic().id)).status).toBe(404)
    expect((await get("__proto__", "x")).status).toBe(404)
  })
})

describe("members", () => {
  it("never get stats, whatever readings there are", async () => {
    await plant({ kind: "member", ref: "pseudonym-1", lo: 200, hi: 300 })
    await plant({ kind: "member", ref: "pseudonym-1", lo: 400, hi: 500 })
    for (const query of ["", "?tagged=include", "?calibrators=approved", "?version=A"]) {
      const response = await get("member", "pseudonym-1", query)
      expect(response.status).toBe(404)
      const body = await response.text()
      expect(body).not.toMatch(/200|300|400|500|total|split/)
    }
  })
})

describe("anonymity and the opt-in", () => {
  it("returns only counts: no reading, session or tester, and no name unless they opted in", async () => {
    const t = topic()
    const user = await addUser("private@stats.example", { username: "quiet_one", firstName: "Quinn", isPublic: false })
    const planted = await plant({ ref: t.id, lo: 200, hi: 300, user })
    const response = await get("topic", t.id, "?tagged=include")
    const text = await response.text()
    const body = JSON.parse(text) as CalibrationStats
    expect(body.official.total).toBe(1)
    expect(body.publicReadings).toEqual([])
    for (const secret of [planted.id, planted.session, user, "private@stats.example", "quiet_one", "Quinn", "2026-12-01"]) {
      expect(text).not.toContain(secret)
    }
    expect(Object.keys(body).sort()).toEqual(["filters", "item", "official", "publicReadings", "tagged", "withheld"])
  })

  it("lists an opted-in member's readings under their public name, and only theirs", async () => {
    const t = topic()
    const open = await addUser("open@stats.example", { username: "open_book", firstName: "Olive", isPublic: true })
    const named = await addUser("named@stats.example", { firstName: "Nia", isPublic: true })
    const closed = await addUser("closed@stats.example", { username: "closed_book", isPublic: false })
    const mine = await plant({ ref: t.id, lo: 200, hi: 300, user: open, finishedAt: "2026-12-02T08:15:00Z" })
    await plant({ ref: t.id, precision: 50, lo: 250, hi: 300, user: named, finishedAt: "2026-12-03T09:00:00Z" })
    await plant({ ref: t.id, lo: 200, hi: 300, user: closed })
    await plant({ ref: t.id, lo: 100, hi: 200 })
    await plant({ ref: t.id, lo: 0, hi: 100, user: open, baselineFailed: 1, finishedAt: "2026-12-04T10:00:00Z" })
    const s = await stats(t.id)
    // Every reading is still in the counts, the public ones included once.
    expect(s.official.total).toBe(4)
    expect(s.publicReadings).toEqual([
      { name: "Nia", lo: 250, hi: 300, precision: 50, finishedOn: "2026-12-03", official: true },
      { name: "open_book", lo: 200, hi: 300, precision: 100, finishedOn: "2026-12-02", official: true }
    ])
    const text = JSON.stringify(s)
    for (const secret of [mine.id, mine.session, open, "open@stats.example", "closed_book", "08:15"]) expect(text).not.toContain(secret)
    // A tagged public reading is listed only when tagged readings are included.
    expect((await stats(t.id, "?tagged=include")).publicReadings.map((r) => [r.name, r.official])).toEqual([
      ["open_book", false],
      ["Nia", true],
      ["open_book", true]
    ])
    // A number typed in by an approved calibrator is listed like any exact
    // reading: whether it was typed in would say they're approved.
    await plant({ ref: t.id, precision: 1, lo: 437, hi: 437, user: named, entry: "hand", calibrator: 1, finishedAt: "2026-12-05T09:00:00Z" })
    expect((await stats(t.id)).publicReadings[0]).toEqual(
      { name: "Nia", lo: 437, hi: 437, precision: 1, finishedOn: "2026-12-05", official: true }
    )
    await api.db.prepare("DELETE FROM readings WHERE entry = 'hand' AND item_ref = ?").bind(t.id).run()
    // Opting out hides them again.
    await api.db.prepare("UPDATE profiles SET readings_public = 0 WHERE user_id = ?").bind(open).run()
    expect((await stats(t.id)).publicReadings.map((r) => r.name)).toEqual(["Nia"])
  })

  it("follows the choice saved in Settings", async () => {
    const t = topic()
    const cookie = await api.signIn("settings@stats.example")
    await api.send("PUT", "/api/account/profile", { firstName: "Sol", username: "", location: "", bio: "" }, { cookie })
    const me = await api.db.prepare("SELECT id FROM users WHERE email = ?").bind("settings@stats.example").first<{ id: string }>()
    await plant({ ref: t.id, lo: 200, hi: 300, user: me!.id })
    expect((await stats(t.id)).publicReadings).toEqual([])
    await api.send("PUT", "/api/account/readings-visibility", { public: true }, { cookie })
    expect((await stats(t.id)).publicReadings.map((r) => r.name)).toEqual(["Sol"])
  })
})

describe("sealed readings", () => {
  it("aren't counted, or listed, until their session revealed at the end has ended", async () => {
    const t = topic()
    const user = await addUser("sealed@stats.example", { username: "sealed_reader", isPublic: true })
    const { session } = await plant({ ref: t.id, lo: 200, hi: 300, user, reveal: "end", ended: false })
    await plant({ ref: t.id, lo: 100, hi: 200, reveal: "end", ended: false, baselineFailed: 1 })
    const before = await stats(t.id, "?tagged=include")
    expect(before.official.total).toBe(0)
    expect(before.tagged!.total).toBe(0)
    expect(before.publicReadings).toEqual([])
    await api.db.prepare("UPDATE calibration_sessions SET ended_at = '2026-12-05T00:00:00Z' WHERE id = ?").bind(session).run()
    const after = await stats(t.id, "?tagged=include")
    expect(after.official.total).toBe(1)
    expect(after.tagged!.total).toBe(0)
    expect(after.publicReadings.map((r) => r.name)).toEqual(["sealed_reader"])
  })

  it("stay out of the stats through a real session until it ends, then join them", async () => {
    const cookie = await api.signIn("sealed-tester@stats.example")
    const open = await api.send(
      "POST",
      "/api/calibration-sessions",
      { kind: "real", mode: "calibration", precision: 100, itemCount: 2, reveal: "end" },
      { "cf-connecting-ip": "192.0.2.55", cookie }
    )
    const session = (await open.json() as { id: string }).id
    const started = await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { "cf-connecting-ip": "192.0.2.55", cookie })
    const id = (await started.json() as { id: string }).id
    const { item_ref } = (await api.db.prepare("SELECT item_ref FROM readings WHERE id = ?").bind(id).first<{ item_ref: string }>())!
    const total = async () => (await stats(item_ref)).official.total
    const start = await total()
    for (let step = 0; step < 12; step++) {
      const result = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, { cookie })).json() as { _tag: string }
      if (result._tag !== "Next") break
    }
    expect((await api.db.prepare("SELECT done FROM readings WHERE id = ?").bind(id).first<{ done: number }>())!.done).toBe(1)
    // Finished, but sealed until the session ends: the stats can't tell
    // which item it was.
    expect(await total()).toBe(start)
    expect((await api.send("POST", `/api/calibration-sessions/${session}/end`, {}, { cookie })).status).toBe(200)
    expect(await total()).toBe(start + 1)
  })
})

it("separates accounts from distinct released testers and keeps practice and hidden items out", async () => {
  const totals = async () => (await (await api.call("/api/calibration-participation")).json()) as {
    signups: number; testers: number
  }
  const before = await totals()
  const user = await addUser("guide-count@stats.example")
  const base = {user, ref:topic().id,lo:350,hi:360}
  await plant({...base,practice:1})
  await plant({...base,reveal:"end",ended:false})
  await plant({...base,baselineFailed:1})
  await plant({...base,kind:"member"})
  expect(await totals()).toEqual({...before,signups:before.signups+1})
  await plant(base)
  await plant(base)
  expect(await totals()).toEqual({signups:before.signups+1,testers:before.testers+1})
})
