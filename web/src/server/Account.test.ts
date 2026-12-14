import { afterAll, describe, expect, it } from "vitest"
import { makeTestApi } from "./testing.ts"

const s = await makeTestApi()
afterAll(() => s.dispose())
const as = (cookie: string) => ({ cookie })

describe("account", () => {
  it("needs a session", async () => {
    expect((await s.call("/api/account/profile")).status).toBe(401)
    expect((await s.send("PUT", "/api/account/profile", { firstName: "", username: "", location: "", bio: "" })).status).toBe(401)
  })

  it("starts empty, saves a profile and reads it back", async () => {
    const ada = await s.signIn("ada@example.com")
    expect(await (await s.call("/api/account/profile", { headers: as(ada) })).json()).toEqual({
      firstName: "",
      username: "",
      location: "",
      bio: ""
    })
    const saved = await s.send("PUT", "/api/account/profile", { firstName: " Ada ", username: "Ada_L", location: "London", bio: "Curious." }, as(ada))
    expect(saved.status).toBe(200)
    expect(await saved.json()).toEqual({ firstName: "Ada", username: "ada_l", location: "London", bio: "Curious." })
    expect(await (await s.call("/api/account/profile", { headers: as(ada) })).json()).toMatchObject({ username: "ada_l" })
  })

  it("refuses a bad username, a taken one and a post from another site", async () => {
    const bo = await s.signIn("bo@example.com")
    const profile = (username: string) => ({ firstName: "Bo", username, location: "", bio: "" })
    expect((await s.send("PUT", "/api/account/profile", profile("no spaces"), as(bo))).status).toBe(400)
    expect((await s.send("PUT", "/api/account/profile", profile("ada_l"), as(bo))).status).toBe(409)
    expect((await s.send("PUT", "/api/account/profile", profile("bo"), { ...as(bo), origin: "https://evil.example" })).status).toBe(403)
    // Two members can both leave the username empty.
    expect((await s.send("PUT", "/api/account/profile", profile(""), as(bo))).status).toBe(200)
  })

  it("keeps readings private until the member opts in, and lets them opt out again", async () => {
    expect((await s.call("/api/account/readings-visibility")).status).toBe(401)
    expect((await s.send("PUT", "/api/account/readings-visibility", { public: true })).status).toBe(401)
    const di = await s.signIn("di@example.com")
    const visibility = async () => await (await s.call("/api/account/readings-visibility", { headers: as(di) })).json()
    expect(await visibility()).toEqual({ public: false })
    expect((await s.send("PUT", "/api/account/readings-visibility", { public: true }, { ...as(di), origin: "https://evil.example" })).status)
      .toBe(403)
    expect(await visibility()).toEqual({ public: false })
    // Opting in before saving a profile keeps the profile empty.
    const on = await s.send("PUT", "/api/account/readings-visibility", { public: true }, as(di))
    expect(await on.json()).toEqual({ public: true })
    expect(await visibility()).toEqual({ public: true })
    expect(await (await s.call("/api/account/profile", { headers: as(di) })).json()).toEqual({ firstName: "", username: "", location: "", bio: "" })
    // Saving the profile leaves the choice as it is.
    await s.send("PUT", "/api/account/profile", { firstName: "Di", username: "", location: "", bio: "" }, as(di))
    expect(await visibility()).toEqual({ public: true })
    expect(await (await s.send("PUT", "/api/account/readings-visibility", { public: false }, as(di))).json()).toEqual({ public: false })
    expect(await visibility()).toEqual({ public: false })
  })

  it("lets the member choose which fields others see: names shown, location and bio hidden by default", async () => {
    expect((await s.call("/api/account/profile-visibility")).status).toBe(401)
    const all = { firstName: true, username: true, location: true, bio: true }
    expect((await s.send("PUT", "/api/account/profile-visibility", all)).status).toBe(401)
    const fe = await s.signIn("fe@example.com")
    const visibility = async () => await (await s.call("/api/account/profile-visibility", { headers: as(fe) })).json()
    expect(await visibility()).toEqual({ firstName: true, username: true, location: false, bio: false })
    expect((await s.send("PUT", "/api/account/profile-visibility", all, { ...as(fe), origin: "https://evil.example" })).status).toBe(403)
    expect(await visibility()).toEqual({ firstName: true, username: true, location: false, bio: false })
    const hidden = { firstName: false, username: false, location: true, bio: false }
    expect(await (await s.send("PUT", "/api/account/profile-visibility", hidden, as(fe))).json()).toEqual(hidden)
    // Saving the profile keeps the choices, and the member still sees every field of their own.
    await s.send("PUT", "/api/account/profile", { firstName: "Fe", username: "fe_f", location: "Leeds", bio: "Hi." }, as(fe))
    expect(await visibility()).toEqual(hidden)
    expect(await (await s.call("/api/account/profile", { headers: as(fe) })).json())
      .toEqual({ firstName: "Fe", username: "fe_f", location: "Leeds", bio: "Hi." })
  })

  it("shows others only the names a member shows, wherever their name appears", async () => {
    const gil = await s.signIn("gil@example.com")
    const viewer = await s.signIn("viewer@example.com")
    await s.send("PUT", "/api/account/profile", { firstName: "Gil", username: "gil_g", location: "Bath", bio: "Gil's bio." }, as(gil))
    const thread = await (await s.send(
      "POST",
      "/api/threads",
      { title: "Names on show", body: "Hello.", topic: "questions", about: null, access: "open" },
      as(gil)
    )).json() as { id: string }
    await s.send("POST", `/api/threads/${thread.id}/replies`, { body: "A reply." }, as(gil))
    const startsAt = Math.floor(Date.now() / 1000) + 30 * 86400
    const event = await (await s.send(
      "POST",
      "/api/events",
      { title: "Gil's walk", description: "", type: "Meetup", isVirtual: false, startsAt, endsAt: null, link: "" },
      as(gil)
    )).json() as { id: string }
    const seenBy = async (cookie?: string) => {
      const headers = cookie === undefined ? {} : as(cookie)
      return [
        await (await s.call(`/api/threads/${thread.id}`, { headers })).text(),
        await (await s.call("/api/threads", { headers })).text(),
        await (await s.call(`/api/events/${event.id}`, { headers })).text()
      ].join("\n")
    }
    const choose = (firstName: boolean, username: boolean) =>
      s.send("PUT", "/api/account/profile-visibility", { firstName, username, location: true, bio: true }, as(gil))
    for (const cookie of [viewer, undefined]) {
      expect(await seenBy(cookie)).toContain("gil_g")
    }
    await choose(true, false)
    for (const cookie of [viewer, undefined]) {
      const text = await seenBy(cookie)
      expect(text).not.toContain("gil_g")
      expect(text).toContain(`"Gil"`)
    }
    await choose(false, false)
    for (const cookie of [viewer, undefined]) {
      const text = await seenBy(cookie)
      expect(text).not.toContain("gil_g")
      expect(text).not.toContain(`"Gil"`)
      expect(text).toContain("A member")
      // Location and bio never appear beside a name.
      expect(text).not.toContain("Bath")
      expect(text).not.toContain("Gil's bio.")
    }
  })

  it("keeps navigation runs on by default, and saves the choice", async () => {
    expect((await s.call("/api/account/navigation-runs-choice")).status).toBe(401)
    expect((await s.call("/api/account/navigation-runs")).status).toBe(401)
    const hu = await s.signIn("hu@example.com")
    const choice = async () => await (await s.call("/api/account/navigation-runs-choice", { headers: as(hu) })).json()
    expect(await choice()).toEqual({ keep: true })
    expect((await s.send("PUT", "/api/account/navigation-runs-choice", { keep: false }, { ...as(hu), origin: "https://evil.example" })).status)
      .toBe(403)
    expect(await choice()).toEqual({ keep: true })
    expect(await (await s.send("PUT", "/api/account/navigation-runs-choice", { keep: false }, as(hu))).json()).toEqual({ keep: false })
    expect(await choice()).toEqual({ keep: false })
    expect(await (await s.send("PUT", "/api/account/navigation-runs-choice", { keep: true }, as(hu))).json()).toEqual({ keep: true })
    expect(await choice()).toEqual({ keep: true })
    expect(await (await s.call("/api/account/navigation-runs", { headers: as(hu) })).json()).toEqual({ runs: [] })
  })

  // The column's own default is 0 (0010), so each way a profile row is
  // first made must say keep_navigation_runs = 1 itself.
  it("keeps navigation runs on, whichever setting first makes a member's profile row", async () => {
    const saves: ReadonlyArray<readonly [string, unknown]> = [
      ["/api/account/profile", { firstName: "Io", username: "", location: "", bio: "" }],
      ["/api/account/readings-visibility", { public: false }],
      ["/api/account/profile-visibility", { firstName: true, username: true, location: false, bio: false }],
      ["/api/account/pool", { inPool: false }]
    ]
    for (const [i, [path, body]] of saves.entries()) {
      const cookie = await s.signIn(`first-row-${i}@example.com`)
      expect((await s.send("PUT", path, body, as(cookie))).status).toBe(200)
      const row = await s.db.prepare("SELECT p.keep_navigation_runs AS keep FROM profiles p JOIN users u ON u.id = p.user_id WHERE u.email = ?")
        .bind(`first-row-${i}@example.com`).first<{ keep: number }>()
      expect([path, row]).toEqual([path, { keep: 1 }])
      expect(await (await s.call("/api/account/navigation-runs-choice", { headers: as(cookie) })).json()).toEqual({ keep: true })
    }
  })

  it("names keep_navigation_runs in every insert into profiles in the Worker's code", async () => {
    const { readdirSync, readFileSync } = await import("node:fs")
    const dir = new URL("./", import.meta.url)
    const files = readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    const inserts = files.flatMap((name) =>
      // Any spelling of an insert: OR REPLACE / OR IGNORE, REPLACE INTO,
      // any case or spacing.
      [...readFileSync(new URL(name, dir), "utf8").matchAll(/\b(?:INSERT(?:\s+OR\s+\w+)?|REPLACE)\s+INTO\s+profiles\s*\(([^)]*)\)/gi)]
        .map((m) => [name, m[1]!] as const)
    )
    expect(inserts.length).toBeGreaterThanOrEqual(5)
    for (const [name, columns] of inserts) expect([name, columns]).toEqual([name, expect.stringContaining("keep_navigation_runs")])
  })

  it("signs out on every device", async () => {
    const one = await s.signIn("cy@example.com")
    const two = await s.signIn("cy@example.com")
    const res = await s.send("POST", "/api/account/signout-all", {}, as(one))
    expect(res.status).toBe(200)
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/i)
    expect(await (await s.call("/api/auth/me", { headers: as(two) })).json()).toEqual({ email: null, readings: 0 })
  })
})
