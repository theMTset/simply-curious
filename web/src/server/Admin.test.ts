// Approving calibrators (Matt, 2026-12-18): only a site admin (ADMIN_EMAILS)
// lists members or changes who is approved; anyone else gets the same
// refusal whatever they ask, and a member learns only their own status.
import { afterAll, describe, expect, it } from "vitest"
import { SITE_SESSION_DEFAULTS } from "#domain/sessionDefaults"
import { makeTestApi } from "./testing.ts"

const s = await makeTestApi({ admins: ["admin@example.com"] })
afterAll(() => s.dispose())
const as = (cookie: string) => ({ cookie })
const idOf = async (email: string) => (await s.db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())!.id

const admin = await s.signIn("admin@example.com")
const ada = await s.signIn("ada@example.com")
const bo = await s.signIn("bo@example.com")
const adaId = await idOf("ada@example.com")
const boId = await idOf("bo@example.com")

const setup = async (cookie: string) =>
  await (await s.call("/api/account/calibration-setup", { headers: as(cookie) })).json() as {
    defaults: unknown
    approvedCalibrator: boolean
    admin: boolean
  }

describe("approving calibrators", () => {
  it("lists members, with name and email, only for an admin", async () => {
    expect((await s.call("/api/admin/calibrators")).status).toBe(401)
    const refused = await s.call("/api/admin/calibrators", { headers: as(ada) })
    expect(refused.status).toBe(404)
    expect(await refused.json()).toEqual({ _tag: "AdminOnly", message: "This page is for site admins." })
    const list = await (await s.call("/api/admin/calibrators", { headers: as(admin) })).json() as {
      members: Array<{ id: string; email: string; approved: boolean; name: string }>
    }
    expect(list.members.map((m) => m.email).sort()).toEqual(["ada@example.com", "admin@example.com", "bo@example.com"])
    expect(list.members.every((m) => !m.approved)).toBe(true)
    for (const m of list.members) expect(Object.keys(m).sort()).toEqual(["approved", "email", "id", "name"])
  })

  it("approves and removes, recording which admin approved", async () => {
    const approve = (id: string, approved: boolean, cookie = admin, headers = {}) =>
      s.send("PUT", `/api/admin/calibrators/${id}`, { approved }, { ...as(cookie), ...headers })
    const approved = await approve(adaId, true)
    expect(approved.status).toBe(200)
    const list = await approved.json() as { members: Array<{ email: string; approved: boolean }> }
    // Approved members come first.
    expect(list.members[0]).toMatchObject({ email: "ada@example.com", approved: true })
    expect(await s.db.prepare("SELECT approved_by FROM approved_calibrators WHERE user_id = ?").bind(adaId).first()).toEqual({
      approved_by: await idOf("admin@example.com")
    })
    // Approving twice changes nothing.
    expect((await approve(adaId, true)).status).toBe(200)
    expect((await setup(ada)).approvedCalibrator).toBe(true)
    expect((await approve(adaId, false)).status).toBe(200)
    expect((await setup(ada)).approvedCalibrator).toBe(false)
    expect((await s.db.prepare("SELECT COUNT(*) AS n FROM approved_calibrators").first<{ n: number }>())!.n).toBe(0)
  })

  it("refuses anyone but an admin the same way, whoever they ask about", async () => {
    await s.send("PUT", `/api/admin/calibrators/${adaId}`, { approved: true }, as(admin))
    const bodies = new Set<string>()
    for (const id of [adaId, boId, "no-such-member"]) {
      for (const approved of [true, false]) {
        const response = await s.send("PUT", `/api/admin/calibrators/${id}`, { approved }, as(bo))
        expect(response.status).toBe(404)
        bodies.add(await response.text())
      }
    }
    expect(bodies.size).toBe(1)
    expect((await s.send("PUT", `/api/admin/calibrators/${boId}`, { approved: true })).status).toBe(401)
    // Nothing changed.
    expect((await setup(ada)).approvedCalibrator).toBe(true)
    expect((await setup(bo)).approvedCalibrator).toBe(false)
    await s.send("PUT", `/api/admin/calibrators/${adaId}`, { approved: false }, as(admin))
  })

  it("refuses an unknown member and a change from another site", async () => {
    const unknown = await s.send("PUT", "/api/admin/calibrators/no-such-member", { approved: true }, as(admin))
    expect(unknown.status).toBe(404)
    expect(await unknown.json()).toMatchObject({ _tag: "MemberNotFound" })
    const elsewhere = await s.send("PUT", `/api/admin/calibrators/${boId}`, { approved: true }, { ...as(admin), origin: "https://evil.example" })
    expect(elsewhere.status).toBe(403)
    expect((await setup(bo)).approvedCalibrator).toBe(false)
  })
})

describe("a member's calibration setup", () => {
  it("needs a session, and tells a member only their own status", async () => {
    expect((await s.call("/api/account/calibration-setup")).status).toBe(401)
    expect(await setup(bo)).toEqual({ defaults: null, approvedCalibrator: false, admin: false })
    expect(await setup(admin)).toEqual({ defaults: null, approvedCalibrator: false, admin: true })
    await s.send("PUT", `/api/admin/calibrators/${adaId}`, { approved: true }, as(admin))
    // Ada's approval shows to Ada, and Bo's answer stays the same.
    expect((await setup(ada)).approvedCalibrator).toBe(true)
    expect(await setup(bo)).toEqual({ defaults: null, approvedCalibrator: false, admin: false })
    await s.send("PUT", `/api/admin/calibrators/${adaId}`, { approved: false }, as(admin))
  })

  it("saves a member's own session defaults, checked, and from this site only", async () => {
    const save = (defaults: unknown, headers: Record<string, string> = as(bo)) => s.send("PUT", "/api/account/session-defaults", defaults, headers)
    const mine = { ...SITE_SESSION_DEFAULTS, precision: 10, length: 5, reveal: "each", animate: false }
    expect((await save(mine, {})).status).toBe(401)
    expect((await save(mine, { ...as(bo), origin: "https://evil.example" })).status).toBe(403)
    expect((await save({ ...mine, precision: 7 })).status).toBe(400)
    expect((await save({ ...mine, length: 999 })).status).toBe(400)
    expect((await setup(bo)).defaults).toBeNull()
    const saved = await save(mine)
    expect(saved.status).toBe(200)
    expect((await saved.json() as { defaults: unknown }).defaults).toEqual(mine)
    expect((await setup(bo)).defaults).toEqual(mine)
    // Saving again replaces them; another member's stay their own.
    await save({ ...mine, precision: 100 })
    expect((await setup(bo)).defaults).toEqual({ ...mine, precision: 100 })
    expect((await setup(ada)).defaults).toBeNull()
  })
})
