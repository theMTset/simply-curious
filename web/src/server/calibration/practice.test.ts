// Step 4: practice and real sessions. Practice can be blind or not; real
// sessions are always blind. A failed baseline or a "no" on permission
// doesn't stop a session, but tags its readings and leaves them out of the
// collective data. Each reading records whether the tester was signed in.
import { afterAll, describe, expect, it } from "vitest"
import { readDecks } from "../../../scripts/seed-statements.mjs"
import { makeTestApi } from "../testing.ts"
import { OFFICIAL, official } from "./engine.ts"

type Answer = { _tag: "Next"; step: number } | { _tag: "Finished" | "Sealed" }

// Topics only: signed-in testers leave the members' pool (members.test.ts).
const api = await makeTestApi({ statements: true, memberPool: false })
afterAll(() => api.dispose())

const things = (readDecks() as ReadonlyArray<{ items: ReadonlyArray<{ thing: string }> }>).flatMap((d) => d.items.map((i) => i.thing))

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `198.51.100.${ip++ % 250}-${ip}` })
const withCookie = (cookie?: string) => (cookie === undefined ? {} : { cookie })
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
  it("agrees in SQL and in code: real, with no failed baseline and no no on permission, NULL tags counting as clear", async () => {
    const tags = [null, 0, 1]
    for (const practice of [0, 1]) {
      for (const baseline_failed of tags) {
        for (const permission_no of tags) {
          const row = await api.db.prepare(
            `SELECT ${OFFICIAL} AS ok FROM (SELECT ? AS practice, ? AS baseline_failed, ? AS permission_no) r`
          ).bind(practice, baseline_failed, permission_no).first<{ ok: number }>()
          const expected = practice === 0 && baseline_failed !== 1 && permission_no !== 1
          expect({ practice, baseline_failed, permission_no, sql: row!.ok === 1 })
            .toEqual({ practice, baseline_failed, permission_no, sql: expected })
          expect(official({ practice, baseline_failed, permission_no })).toBe(expected)
        }
      }
    }
  })
})

describe("signed in or not", () => {
  it("records whether the tester was signed in, on every reading of every kind of session", async () => {
    const ada = await api.signIn("ada@practice.example")
    for (const settings of [{ kind: "practice", blind: true }, { kind: "practice", blind: false }, { kind: "real" }]) {
      for (const cookie of [ada, undefined]) {
        const session = await openId(settings, cookie)
        const stored = await api.db.prepare("SELECT signed_in, user_id FROM calibration_sessions WHERE id = ?").bind(session)
          .first<{ signed_in: number; user_id: string | null }>()
        expect(stored!.signed_in).toBe(cookie === undefined ? 0 : 1)
        expect(stored!.user_id === null).toBe(cookie === undefined)
        for (let i = 0; i < 2; i++) {
          const id = await start(session, cookie)
          expect((await row(id))!.signed_in).toBe(cookie === undefined ? 0 : 1)
          await finish(id, cookie)
        }
      }
    }
  })
})
