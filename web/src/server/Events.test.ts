import { afterAll, describe, expect, it, vi } from "vitest"
import { makeTestApi, makeTestDb } from "./testing.ts"

const s = await makeTestApi()
afterAll(() => s.dispose())
const as = (cookie: string) => ({ cookie })
const now = Math.floor(Date.now() / 1000)

const addEvent = (id: string, startsAt: number, extra: { status?: string; isVirtual?: number; type?: string } = {}) =>
  s.db.prepare(
    "INSERT INTO events (id, title, description, type, is_virtual, starts_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)"
  ).bind(id, `Event ${id}`, `About ${id}.`, extra.type ?? "Workshop", extra.isVirtual ?? 0, startsAt, extra.status ?? "active").run()

describe("events", () => {
  it("lists active upcoming events, soonest first", async () => {
    await addEvent("later", now + 7200, { isVirtual: 1 })
    await addEvent("soon", now + 3600, { type: "study_group" })
    await addEvent("past", now - 3600)
    await addEvent("removed", now + 3600, { status: "removed" })
    const body = await (await s.call("/api/events")).json() as { events: Array<{ id: string; isVirtual: boolean; type: string }> }
    expect(body.events.map((e) => e.id)).toEqual(["soon", "later"])
    expect(body.events[0]).toMatchObject({ type: "study_group", isVirtual: false })
    expect(body.events[1]!.isVirtual).toBe(true)
  })

  it("shows one event to anyone, with who's going", async () => {
    expect(await (await s.call("/api/events/soon")).json()).toMatchObject({ event: { id: "soon" }, going: 0, attending: false })
    expect((await s.call("/api/events/removed")).status).toBe(404)
    expect((await s.call("/api/events/nope")).status).toBe(404)
  })

  it("lets a signed-in member say they're going, and change their mind", async () => {
    const put = (id: string, attending: boolean, headers: Record<string, string> = {}) =>
      s.send("PUT", `/api/events/${id}/attendance`, { attending }, headers)
    expect((await put("soon", true)).status).toBe(401)
    const ada = await s.signIn("ada@example.com")
    const bo = await s.signIn("bo@example.com")
    expect(await (await put("soon", true, as(ada))).json()).toEqual({ going: 1, attending: true })
    // Saying so twice counts once.
    expect(await (await put("soon", true, as(ada))).json()).toEqual({ going: 1, attending: true })
    expect(await (await put("soon", true, as(bo))).json()).toEqual({ going: 2, attending: true })
    expect(await (await s.call("/api/events/soon", { headers: as(ada) })).json()).toMatchObject({ going: 2, attending: true })
    expect(await (await put("soon", false, as(ada))).json()).toEqual({ going: 1, attending: false })
    expect(await (await s.call("/api/events/soon", { headers: as(ada) })).json()).toMatchObject({ going: 1, attending: false })
  })

  it("refuses past and removed events, and changes from another site", async () => {
    const cy = await s.signIn("cy@example.com")
    const put = (id: string, headers: Record<string, string> = as(cy)) =>
      s.send("PUT", `/api/events/${id}/attendance`, { attending: true }, headers)
    expect((await put("past")).status).toBe(409)
    expect((await put("removed")).status).toBe(404)
    expect((await put("later", { ...as(cy), origin: "https://evil.example" })).status).toBe(403)
  })
})

describe("adding events", () => {
  const draft = (extra: Record<string, unknown> = {}) => ({
    title: "A curious walk",
    description: "Meet at the old oak.\nBring a friend.",
    type: "Meetup",
    isVirtual: false,
    startsAt: now + 86400,
    endsAt: now + 86400 + 3600,
    link: "",
    ...extra
  })
  const create = (body: unknown, headers: Record<string, string>) => s.send("POST", "/api/events", body, headers)
  const remove = (id: string, headers: Record<string, string>) =>
    s.call(`/api/events/${id}`, { method: "DELETE", headers: { origin: s.env.origin ?? "", ...headers } })
  const userIdOf = async (email: string) =>
    (await s.db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())!.id

  it("needs a session and the site's own origin", async () => {
    expect((await create(draft(), {})).status).toBe(401)
    const di = await s.signIn("di@example.com")
    expect((await create(draft(), { ...as(di), origin: "https://evil.example" })).status).toBe(403)
  })

  it("adds an event, records who added it, and shows only their public name", async () => {
    const ed = await s.signIn("ed@example.com")
    await s.send("PUT", "/api/account/profile", { firstName: "Ed", username: "", location: "", bio: "" }, as(ed))
    const res = await create(draft({ title: "  A curious walk  ", link: "https://example.org/walk" }), as(ed))
    expect(res.status).toBe(200)
    const { id } = await res.json() as { id: string }
    const edId = await userIdOf("ed@example.com")
    const row = await s.db.prepare("SELECT title, created_by, link, status FROM events WHERE id = ?").bind(id).first()
    expect(row).toEqual({ title: "A curious walk", created_by: edId, link: "https://example.org/walk", status: "active" })

    // The creator sees it as theirs; others see the name only.
    const mine = await (await s.call(`/api/events/${id}`, { headers: as(ed) })).text()
    expect(JSON.parse(mine)).toMatchObject({ addedBy: "Ed", mine: true, event: { title: "A curious walk", link: "https://example.org/walk" } })
    const fay = await s.signIn("fay@example.com")
    const theirs = await (await s.call(`/api/events/${id}`, { headers: as(fay) })).text()
    const anyone = await (await s.call(`/api/events/${id}`)).text()
    expect(JSON.parse(theirs)).toMatchObject({ addedBy: "Ed", mine: false })
    expect(JSON.parse(anyone)).toMatchObject({ addedBy: "Ed", mine: false })
    const list = await (await s.call("/api/events")).text()
    expect(list).toContain("A curious walk")
    // The user id never leaves the Worker, nor does the email.
    for (const body of [mine, theirs, anyone, list]) {
      expect(body).not.toContain(edId)
      expect(body).not.toContain("ed@example.com")
      expect(body).not.toMatch(/created_?by/i)
    }
  })

  it("shows events added with SQL as having no creator", async () => {
    await addEvent("old", now + 9000)
    const gus = await s.signIn("gus@example.com")
    expect(await (await s.call("/api/events/old", { headers: as(gus) })).json()).toMatchObject({ addedBy: null, mine: false })
  })

  it("checks every field on the server, as the form does", async () => {
    const hal = await s.signIn("hal@example.com")
    const fieldsOf = async (body: unknown) => {
      const res = await create(body, as(hal))
      expect(res.status).toBe(400)
      const error = await res.json() as { _tag: string; problems: Array<{ field: string }> }
      expect(error._tag).toBe("InvalidEvent")
      return error.problems.map((p) => p.field)
    }
    expect(await fieldsOf(draft({ title: " a ", type: "Party", startsAt: now - 60, endsAt: null }))).toEqual(["title", "type", "startsAt"])
    expect(await fieldsOf(draft({ title: "x".repeat(121) }))).toEqual(["title"])
    expect(await fieldsOf(draft({ title: "Two\nlines" }))).toEqual(["title"])
    expect(await fieldsOf(draft({ startsAt: now + 3 * 366 * 86400, endsAt: null }))).toEqual(["startsAt"])
    expect(await fieldsOf(draft({ endsAt: now + 86400 }))).toEqual(["endsAt"])
    expect(await fieldsOf(draft({ endsAt: now + 86400 + 15 * 86400 }))).toEqual(["endsAt"])
    expect(await fieldsOf(draft({ description: "x".repeat(2001) }))).toEqual(["description"])
    expect(await fieldsOf(draft({ description: "bell\u0007" }))).toEqual(["description"])
    // Only http and https links, with no user name or password.
    for (const link of ["javascript:alert(1)", "data:text/html,<b>x</b>", "ftp://example.org", "example.org", "https://u:p@example.org", "//example.org"]) {
      expect(await fieldsOf(draft({ link }))).toEqual(["link"])
    }
    // A malformed payload is refused before it reaches the checks.
    expect((await create(draft({ startsAt: "tomorrow" }), as(hal))).status).toBe(400)
    expect((await create(draft({ startsAt: 1.5 }), as(hal))).status).toBe(400)
    const n = await s.db.prepare("SELECT COUNT(*) AS n FROM events WHERE created_by = ?").bind(await userIdOf("hal@example.com")).first<{ n: number }>()
    expect(n!.n).toBe(0)
  })

  it("stores markup as plain text", async () => {
    const ivy = await s.signIn("ivy@example.com")
    const { id } = await (await create(draft({ title: "<img src=x onerror=alert(1)>", description: "<script>x</script>" }), as(ivy))).json() as { id: string }
    // The JSON carries the text as typed; the page renders it as text.
    expect(await (await s.call(`/api/events/${id}`)).json()).toMatchObject({
      event: { title: "<img src=x onerror=alert(1)>", description: "<script>x</script>" }
    })
  })

  it("caps a member's upcoming events, at once too", async () => {
    const jo = await s.signIn("jo@example.com")
    const results = await Promise.all(
      Array.from({ length: 7 }, (_, i) => create(draft({ title: `Event number ${i}`, startsAt: now + 3600 * (i + 2), endsAt: null }), as(jo)))
    )
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 200, 429, 429])
    const refused = results.find((r) => r.status === 429)!
    expect(await refused.json()).toMatchObject({ _tag: "TooManyEvents" })
    // Removing one makes room.
    const { id } = await results.find((r) => r.status === 200)!.json() as { id: string }
    expect((await remove(id, as(jo))).status).toBe(200)
    expect((await create(draft(), as(jo))).status).toBe(200)
  })

  it("lets only the creator remove an event", async () => {
    const kit = await s.signIn("kit@example.com")
    const lou = await s.signIn("lou@example.com")
    const { id } = await (await create(draft({ title: "Kit's circle" }), as(kit))).json() as { id: string }
    expect((await remove(id, {})).status).toBe(401)
    expect((await remove(id, { ...as(kit), origin: "https://evil.example" })).status).toBe(403)
    expect((await remove(id, as(lou))).status).toBe(403)
    // Nobody can remove an event added with SQL.
    await addEvent("sql-only", now + 9000)
    expect((await remove("sql-only", as(kit))).status).toBe(403)
    expect((await remove("nope", as(kit))).status).toBe(404)
    expect((await remove(id, as(kit))).status).toBe(200)
    expect((await s.call(`/api/events/${id}`)).status).toBe(404)
    expect((await remove(id, as(kit))).status).toBe(404)
  })

  it("never shows a stored link that isn't http or https", async () => {
    await s.db.prepare(
      "INSERT INTO events (id, title, description, type, is_virtual, starts_at, ends_at, status, link) VALUES ('bad-link', 'Odd', '', 'Other', 1, ?, NULL, 'active', 'javascript:alert(1)')"
    ).bind(now + 9000).run()
    expect(await (await s.call("/api/events/bad-link")).json()).toMatchObject({ event: { link: null } })
  })
})

// Matt's answers of 2026-12-13: creators change their own events; site
// admins (ADMIN_EMAILS) remove any event.
const a = await makeTestApi({ admins: ["admin@example.com"] })
afterAll(() => a.dispose())

describe("changing and removing events", () => {
  const draft = (extra: Record<string, unknown> = {}) => ({
    title: "Tea and questions",
    description: "Bring a cup.",
    type: "Meetup",
    isVirtual: false,
    startsAt: now + 86400,
    endsAt: null,
    link: "",
    ...extra
  })
  const create = async (cookie: string, extra: Record<string, unknown> = {}) =>
    (await (await a.send("POST", "/api/events", draft(extra), as(cookie))).json() as { id: string }).id
  const update = (id: string, body: unknown, headers: Record<string, string>) => a.send("PATCH", `/api/events/${id}`, body, headers)
  const remove = (id: string, headers: Record<string, string>) =>
    a.call(`/api/events/${id}`, { method: "DELETE", headers: { origin: a.env.origin ?? "", ...headers } })
  const detail = async (id: string, cookie?: string) =>
    await (await a.call(`/api/events/${id}`, { headers: cookie === undefined ? {} : as(cookie) })).json() as Record<string, unknown>

  it("lets the creator change their upcoming event, checked by the same rules as a new one", async () => {
    const mo = await a.signIn("mo@example.com")
    const id = await create(mo)
    expect(await detail(id, mo)).toMatchObject({ mine: true, canEdit: true, canRemove: true })
    const res = await update(id, draft({ title: " Tea, questions and cake ", type: "Workshop", isVirtual: true, link: "https://example.org/tea" }), as(mo))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ id })
    expect(await detail(id)).toMatchObject({
      event: { id, title: "Tea, questions and cake", type: "Workshop", isVirtual: true, link: "https://example.org/tea" },
      addedBy: expect.any(String)
    })
    const bad = await update(id, draft({ title: " x ", startsAt: now - 60, link: "javascript:alert(1)" }), as(mo))
    expect(bad.status).toBe(400)
    expect((await bad.json() as { problems: Array<{ field: string }> }).problems.map((p) => p.field)).toEqual(["title", "startsAt", "link"])
    expect((await detail(id)).event).toMatchObject({ title: "Tea, questions and cake" })
  })

  it("needs a session and the site's own origin, and lets no one else change it, admins included", async () => {
    const ned = await a.signIn("ned@example.com")
    const ola = await a.signIn("ola@example.com")
    const admin = await a.signIn("admin@example.com")
    const id = await create(ned)
    expect(await detail(id, ola)).toMatchObject({ mine: false, canEdit: false, canRemove: false })
    expect(await detail(id)).toMatchObject({ mine: false, canEdit: false, canRemove: false })
    expect((await update(id, draft({ title: "Hijacked" }), {})).status).toBe(401)
    expect((await update(id, draft({ title: "Hijacked" }), { ...as(ned), origin: "https://evil.example" })).status).toBe(403)
    const other = await update(id, draft({ title: "Hijacked" }), as(ola))
    expect(other.status).toBe(403)
    expect(await other.json()).toMatchObject({ _tag: "NotYourEvent" })
    expect((await update(id, draft({ title: "Hijacked" }), as(admin))).status).toBe(403)
    expect((await update("nope", draft(), as(ned))).status).toBe(404)
    await a.db.prepare("INSERT INTO events (id, title, type, starts_at) VALUES ('sql-made', 'By hand', 'Other', ?)").bind(now + 9000).run()
    expect((await update("sql-made", draft(), as(ned))).status).toBe(403)
    expect((await detail(id)).event).toMatchObject({ title: "Tea and questions" })
  })

  it("can't change an event once it has started, so a past event can't be moved back under the cap", async () => {
    const pia = await a.signIn("pia@example.com")
    const ids = await Promise.all(Array.from({ length: 5 }, (_, i) => create(pia, { title: `Pia's event ${i}`, startsAt: now + 3600 * (i + 2) })))
    // One of them is now in the past: it no longer counts, so there's room.
    await a.db.prepare("UPDATE events SET starts_at = ? WHERE id = ?").bind(now - 60, ids[0]).run()
    expect(await detail(ids[0]!, pia)).toMatchObject({ mine: true, canEdit: false, canRemove: true })
    const started = await update(ids[0]!, draft({ startsAt: now + 7 * 86400 }), as(pia))
    expect(started.status).toBe(409)
    expect(await started.json()).toMatchObject({ _tag: "EventStarted" })
    expect((await a.send("POST", "/api/events", draft({ title: "Pia's sixth" }), as(pia))).status).toBe(200)
    // Five upcoming again: changing an upcoming one keeps it upcoming, and
    // the cap holds.
    expect((await update(ids[1]!, draft({ startsAt: now + 9 * 86400 }), as(pia))).status).toBe(200)
    expect((await a.send("POST", "/api/events", draft({ title: "Pia's seventh" }), as(pia))).status).toBe(429)
    const upcoming = await a.db.prepare(
      "SELECT COUNT(*) AS n FROM events e JOIN users u ON u.id = e.created_by WHERE u.email = 'pia@example.com' AND e.status = 'active' AND e.starts_at > ?"
    ).bind(now).first<{ n: number }>()
    expect(upcoming!.n).toBe(5)
  })

  it("can't change a removed event", async () => {
    const quin = await a.signIn("quin@example.com")
    const id = await create(quin)
    expect((await remove(id, as(quin))).status).toBe(200)
    expect((await update(id, draft(), as(quin))).status).toBe(404)
  })

  it("lets a site admin remove any event, softly, and tells no one else who is an admin", async () => {
    const ray = await a.signIn("ray@example.com")
    const sam = await a.signIn("sam@example.com")
    const admin = await a.signIn("Admin@Example.com")
    const id = await create(ray)
    const asAdmin = await (await a.call(`/api/events/${id}`, { headers: as(admin) })).text()
    expect(JSON.parse(asAdmin)).toMatchObject({ mine: false, canEdit: false, canRemove: true })
    for (const cookie of [ray, sam, undefined]) {
      const body = await (await a.call(`/api/events/${id}`, { headers: cookie === undefined ? {} : as(cookie) })).text()
      expect(body).not.toContain("admin@example.com")
      expect(body).not.toMatch(/admin/i)
    }
    expect((await remove(id, as(sam))).status).toBe(403)
    expect((await remove(id, { ...as(admin), origin: "https://evil.example" })).status).toBe(403)
    expect((await remove(id, as(admin))).status).toBe(200)
    expect((await a.call(`/api/events/${id}`)).status).toBe(404)
    // A soft remove: the row stays, marked removed.
    expect(await a.db.prepare("SELECT status FROM events WHERE id = ?").bind(id).first()).toEqual({ status: "removed" })
    // An event added with SQL too.
    await a.db.prepare("INSERT INTO events (id, title, type, starts_at) VALUES ('sql-admin', 'By hand', 'Other', ?)").bind(now + 9000).run()
    expect((await remove("sql-admin", as(sam))).status).toBe(403)
    expect((await remove("sql-admin", as(admin))).status).toBe(200)
  })
})

describe("ADMIN_EMAILS", () => {
  it("reads addresses separated by commas, spaces or lines, lowercased, and drops anything else", async () => {
    const { adminEmails } = await import("./Env.ts")
    expect(adminEmails(undefined)).toEqual([])
    expect(adminEmails("")).toEqual([])
    expect(adminEmails(" Matt@Example.com, ada@example.org\nbo@example.net  ")).toEqual(["matt@example.com", "ada@example.org", "bo@example.net"])
    expect(adminEmails("Matt <matt@example.com>, not-an-address")).toEqual([])
  })
})

// The Worker's own reading of the ADMIN_EMAILS binding (worker.ts), end to
// end: the secret as Matt would type it, matched against the signed-in
// member's verified address.
describe("ADMIN_EMAILS in the Worker", () => {
  const boot = async (ADMIN_EMAILS: string | undefined) => {
    vi.resetModules()
    const { default: worker } = await import("./worker.ts")
    const origin = "http://localhost:8787"
    const env = {
      DB: makeTestDb(),
      ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
      APP_ORIGIN: origin,
      AUTH_TEST_LINKS: "1",
      ...(ADMIN_EMAILS === undefined ? {} : { ADMIN_EMAILS })
    }
    const call = (path: string, init: RequestInit = {}) => worker.fetch(new Request(`${origin}${path}`, init), env as never)
    const json = (method: string, path: string, body: unknown, cookie?: string) =>
      call(path, {
        method,
        headers: { "content-type": "application/json", origin, ...(cookie === undefined ? {} : { cookie }) },
        body: JSON.stringify(body)
      })
    const signIn = async (email: string) => {
      const { testLink } = await (await json("POST", "/api/auth/request", { email })).json() as { testLink: string }
      const verified = await call("/api/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin },
        body: new URLSearchParams({ token: new URL(testLink).searchParams.get("token")! }).toString(),
        redirect: "manual"
      })
      return verified.headers.get("set-cookie")!.split(";")[0]!
    }
    const canRemove = async (email: string) => {
      const owner = await signIn("owner@example.com")
      const draft = { title: "Tea", description: "", type: "Meetup", isVirtual: false, startsAt: now + 86400, endsAt: null, link: "" }
      const { id } = await (await json("POST", "/api/events", draft, owner)).json() as { id: string }
      const viewer = await signIn(email)
      const detail = await (await call(`/api/events/${id}`, { headers: { cookie: viewer } })).json() as { canRemove: boolean }
      return detail.canRemove
    }
    return { canRemove }
  }

  it("makes the listed addresses admins, whatever their case or spacing", async () => {
    const w = await boot(" Matt@Example.com ,\nada@example.org")
    expect(await w.canRemove("matt@example.com")).toBe(true)
    expect(await w.canRemove("ADA@example.org")).toBe(true)
    expect(await w.canRemove("someone@example.com")).toBe(false)
  })

  it("has no admins when unset or blank", async () => {
    for (const value of [undefined, "", " , "]) {
      const w = await boot(value)
      expect(await w.canRemove("matt@example.com")).toBe(false)
    }
  })

  it("logs how many entries it ignored, never the entries", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const w = await boot("matt@example.com; ada@example.org")
    expect(await w.canRemove("matt@example.com")).toBe(false)
    expect(error).toHaveBeenCalledTimes(1)
    const logged = String(error.mock.calls[0]![0])
    expect(logged).toContain("ADMIN_EMAILS")
    expect(logged).not.toContain("example")
    error.mockClear()
    await (await boot("matt@example.com")).canRemove("matt@example.com")
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })
})
