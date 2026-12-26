// Step 4: practice and real sessions. Practice can be blind or not; real
// sessions are always blind. A failed baseline or a "no" on permission
// doesn't stop a session, but tags its readings and leaves them out of the
// collective data. Each reading records whether the tester was signed in.
import { afterAll, describe, expect, it } from "vitest"
import { readDecks } from "../../../scripts/seed-statements.mjs"
import { makeTestApi } from "../testing.ts"
import { OFFICIAL, official } from "./engine.ts"
import { COUNTING_RULE, COUNTING_RULES, type CountingRule, countsSql, countsUnder } from "./rules.ts"

type Answer = { _tag: "Next"; step: number } | { _tag: "Finished" | "Sealed" }

// Topics only: signed-in testers leave the members' pool (members.test.ts).
// Keep topic-specific draws deterministic when the migrations seed Opinion articles.
const api = await makeTestApi({ statements: true, memberPool: false, seed: "UPDATE opinion_articles SET calibrate = 0;" })
afterAll(() => api.dispose())

const things = (readDecks() as ReadonlyArray<{ items: ReadonlyArray<{ thing: string }> }>).flatMap((d) => d.items.map((i) => i.thing))

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `198.51.100.${ip++ % 250}-${ip}` })
// Real calibration needs sign-in (Matt, 2026-12-18): the helpers act as a
// signed-in tester unless given another cookie, or ANON for a signed-out
// visitor. Practice is open to both.
const ANON = ""
const tester = await api.signIn("tester@practice.example")
const withCookie = (cookie: string = tester) => (cookie === ANON ? {} : { cookie })
const open = (settings: Record<string, unknown>, cookie?: string) =>
  api.send("POST", "/api/calibration-sessions", settings, { ...fresh(), ...withCookie(cookie) })
const base = { mode: "calibration", precision: 100, itemCount: 2, reveal: "each" }
const openId = async (settings: Record<string, unknown>, cookie?: string) => {
  const response = await open({ ...base, ...settings }, cookie)
  expect(response.status).toBe(200)
  return (await response.json() as { id: string }).id
}
const start = async (session: string, cookie?: string) => {
  const response = await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), ...withCookie(cookie) })
  expect(response.status).toBe(200)
  return (await response.json() as { id: string }).id
}
const statementAt = (id: string, step: number, cookie?: string) =>
  api.call(`/api/readings/${id}/statement?step=${step}`, { headers: withCookie(cookie) })
const imageAt = (id: string, step: number, cookie?: string) =>
  api.call(`/api/readings/${id}/image?step=${step}`, { headers: withCookie(cookie) })
const finish = async (id: string, cookie?: string) => {
  for (let step = 0; step < 12; step++) {
    const result = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, withCookie(cookie))).json() as Answer
    if (result._tag !== "Next") return
  }
  throw new Error("the reading never finished")
}
const row = (id: string) =>
  api.db.prepare("SELECT * FROM readings WHERE id = ?").bind(id).first<{
    item_kind: string
    item_ref: string
    signed_in: number
    practice: number
    blind: number
    baseline_failed: number | null
    permission_no: number | null
    envelope_version: string | null
  }>()
const countOf = async (kind: string, ref: string) =>
  (await api.db.prepare("SELECT reading_count FROM item_stats WHERE item_kind = ? AND item_ref = ?").bind(kind, ref)
    .first<{ reading_count: number }>())?.reading_count ?? 0

describe("practice, blind or not", () => {
  it("shows a not-blind practice statement openly, with no envelope, and tags the reading not blind", async () => {
    const session = await openId({ kind: "practice", blind: false })
    const id = await start(session)
    expect(await row(id)).toMatchObject({ practice: 1, blind: 0, envelope_version: null })
    const response = await statementAt(id, 0)
    expect(response.status).toBe(200)
    const body = await response.json() as { words: string }
    expect(Object.keys(body)).toEqual(["words"])
    expect(things.some((thing) => body.words.includes(thing))).toBe(true)
    // No envelope for it, and only the current step is served.
    expect((await imageAt(id, 0)).status).toBe(404)
    expect((await statementAt(id, 1)).status).toBe(404)
    await finish(id)
    expect((await statementAt(id, 0)).status).toBe(404)
  })

  it("never serves a blind reading's statement in words, in practice or a real session", async () => {
    for (const kind of ["practice", "real"]) {
      const id = await start(await openId({ kind }))
      expect(await row(id)).toMatchObject({ blind: 1 })
      expect((await statementAt(id, 0)).status).toBe(404)
      expect((await imageAt(id, 0)).status).toBe(200)
    }
  })

  it("serves only a practice deck's statement in words, never another kind of item", async () => {
    // Plant a not-blind practice tag on a catalog topic's reading: the
    // statement endpoint still refuses it.
    const id = await start(await openId({ kind: "real" }))
    await api.db.prepare("UPDATE readings SET practice = 1, blind = 0 WHERE id = ?").bind(id).run()
    expect((await row(id))!.item_kind).toBe("topic")
    expect((await statementAt(id, 0)).status).toBe(404)
  })

  it("keeps real sessions blind", async () => {
    const response = await open({ ...base, kind: "real", blind: false })
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ _tag: "InvalidSessionSettings" })
  })

  it("never counts practice, blind or not, toward the collective data", async () => {
    for (const blind of [true, false]) {
      const id = await start(await openId({ kind: "practice", blind }))
      const { item_ref } = (await row(id))!
      await finish(id)
      expect(await countOf("practice", item_ref)).toBe(0)
    }
  })
})

describe("a failed baseline or a no on permission", () => {
  it("lets the session go on, tags each reading and leaves it out of item_stats", async () => {
    for (
      const tags of [
        { settings: { baseline: "failed", permission: "strong" }, row: { baseline_failed: 1, permission_no: 0 } },
        { settings: { baseline: "passed", permission: "weak" }, row: { baseline_failed: 0, permission_no: 1 } },
        { settings: { baseline: "skipped", permission: "weak" }, row: { baseline_failed: null, permission_no: 1 } }
      ]
    ) {
      const session = await openId({ kind: "real", ...tags.settings })
      for (let i = 0; i < 2; i++) {
        const id = await start(session)
        const before = (await row(id))!
        expect(before).toMatchObject({ practice: 0, blind: 1, ...tags.row })
        const count = await countOf(before.item_kind, before.item_ref)
        await finish(id)
        expect(await countOf(before.item_kind, before.item_ref)).toBe(count)
      }
    }
  })

  it("counts a real reading with a clear baseline and a yes on permission", async () => {
    const id = await start(await openId({ kind: "real", baseline: "passed", permission: "strong" }))
    const before = (await row(id))!
    expect(before).toMatchObject({ baseline_failed: 0, permission_no: 0 })
    const count = await countOf(before.item_kind, before.item_ref)
    await finish(id)
    expect(await countOf(before.item_kind, before.item_ref)).toBe(count + 1)
  })
})

describe("what counts as official", () => {
  it("agrees in SQL and in code: real and signed in, with no failed baseline and no no on permission, NULL tags counting as clear, guided or typed by an approved calibrator", async () => {
    const tags = [null, 0, 1]
    for (const user_id of [null, "u1"]) {
      for (const practice of [0, 1]) {
        for (const baseline_failed of tags) {
          for (const permission_no of tags) {
            for (const entry of ["guided", "hand"]) {
              for (const calibrator of [0, 1]) {
                const row = await api.db.prepare(
                  `SELECT ${OFFICIAL} AS ok FROM (SELECT ? AS user_id, ? AS practice, ? AS baseline_failed, ? AS permission_no,
                     ? AS entry, ? AS calibrator) r`
                ).bind(user_id, practice, baseline_failed, permission_no, entry, calibrator).first<{ ok: number }>()
                // The default rule (Matt, 2026-12-18): guided readings count,
                // typed-in ones only from an approved calibrator.
                const expected = user_id !== null && practice === 0 && baseline_failed !== 1 && permission_no !== 1 &&
                  (entry === "guided" || calibrator === 1)
                const reading = { user_id, practice, baseline_failed, permission_no, entry, calibrator }
                expect({ ...reading, sql: row!.ok === 1 }).toEqual({ ...reading, sql: expected })
                expect(official(reading)).toBe(expected)
              }
            }
          }
        }
      }
    }
  })

  it("has one counting setting, its default Matt's rule, and each choice agrees in SQL and in code", async () => {
    expect(COUNTING_RULE).toBe("guided-and-approved-by-hand")
    const expected: Record<CountingRule, (entry: string, calibrator: number) => boolean> = {
      "guided-and-approved-by-hand": (entry, calibrator) => entry === "guided" || calibrator === 1,
      "guided-only": (entry) => entry === "guided",
      "approved-only": (_, calibrator) => calibrator === 1
    }
    for (const rule of COUNTING_RULES) {
      for (const entry of ["guided", "hand"]) {
        for (const calibrator of [0, 1]) {
          const row = await api.db.prepare(`SELECT ${countsSql(rule)} AS ok FROM (SELECT ? AS entry, ? AS calibrator) r`)
            .bind(entry, calibrator).first<{ ok: number }>()
          expect({ rule, entry, calibrator, sql: row!.ok === 1 }).toEqual({ rule, entry, calibrator, sql: expected[rule](entry, calibrator) })
          expect(countsUnder(rule, { entry, calibrator })).toBe(expected[rule](entry, calibrator))
        }
      }
    }
  })

  it("never counts an anonymous real reading, even one made before sign-in was required", async () => {
    // Plant an anonymous real session and reading, as older local data has.
    const id = await start(await openId({ kind: "real" }))
    const { item_ref } = (await row(id))!
    await api.db.prepare("UPDATE readings SET user_id = NULL, signed_in = 0 WHERE id = ?").bind(id).run()
    const before = await countOf("topic", item_ref)
    // Anyone may answer an ownerless reading; it finishes, but counts nowhere.
    await finish(id, ANON)
    expect(await countOf("topic", item_ref)).toBe(before)
  })
})

describe("signed in or not", () => {
  it("records whether the tester was signed in, on every reading of every kind of session", async () => {
    const ada = await api.signIn("ada@practice.example")
    for (const settings of [{ kind: "practice", blind: true }, { kind: "practice", blind: false }, { kind: "real" }]) {
      // A real session needs sign-in; practice is open to both.
      for (const cookie of settings.kind === "real" ? [ada] : [ada, ANON]) {
        const session = await openId(settings, cookie)
        const stored = await api.db.prepare("SELECT signed_in, user_id FROM calibration_sessions WHERE id = ?").bind(session)
          .first<{ signed_in: number; user_id: string | null }>()
        expect(stored!.signed_in).toBe(cookie === ANON ? 0 : 1)
        expect(stored!.user_id === null).toBe(cookie === ANON)
        for (let i = 0; i < 2; i++) {
          const id = await start(session, cookie)
          expect((await row(id))!.signed_in).toBe(cookie === ANON ? 0 : 1)
          await finish(id, cookie)
        }
      }
    }
    const refused = await open({ ...base, kind: "real" }, ANON)
    expect(refused.status).toBe(401)
    expect(await refused.json()).toMatchObject({ _tag: "SignInToCalibrate" })
  })
})
