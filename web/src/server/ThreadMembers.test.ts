// Thread membership and moderation (phase 5b step 10): who reads and
// replies, asking to join, what moderators, admins and members may do,
// removal, and starting a similar thread.
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { makeTestApi } from "./testing.ts"

const s = await makeTestApi()
afterAll(() => s.dispose())
const as = (cookie: string) => ({ cookie })

interface Detail {
  thread: { body: string; access: string; similarTo: { id: string; title: string } | null; topic: string }
  replies: Array<{ body: string }>
  viewer: { role: string | null; request: string | null; canRead: boolean }
  memberCount: number
  members: Array<{ id: string; name: string; role: string; creator: boolean; you: boolean }>
  requests: Array<{ id: string; name: string }>
  proposals: Array<unknown>
}

const people: Record<string, string> = {}
const person = async (name: string) => {
  const cookie = await s.signIn(`${name}@example.com`)
  await s.send("PUT", "/api/account/profile", { firstName: name, username: name, location: "", bio: "" }, as(cookie))
  people[name] = cookie
  return cookie
}
const detail = async (id: string, who?: string) =>
  await (await s.call(`/api/threads/${id}`, who === undefined ? {} : { headers: as(people[who]!) })).json() as Detail
const post = (who: string, path: string, body: unknown = {}) => s.send("POST", path, body, as(people[who]!))
const startThread = async (who: string, extra: Record<string, unknown> = {}) =>
  (await (await post(who, "/api/threads", { title: "Inner quiet", body: "What helps you settle?", topic: "practice", about: null, ...extra })).json() as { id: string }).id
const handleOf = async (id: string, name: string) => (await detail(id, "mona")).members.find((m) => m.name === name)!.id

beforeAll(async () => {
  for (const name of ["mona", "adel", "mira", "otto", "nell", "cora"]) await person(name)
})

describe("thread membership", () => {
  it("makes the creator the moderator, and keeps open threads open to everyone", async () => {
    const id = await startThread("mona")
    const mine = await detail(id, "mona")
    expect(mine.viewer).toEqual({ role: "moderator", request: null, canRead: true })
    expect(mine.members).toEqual([{ id: expect.any(String), name: "mona", role: "moderator", creator: true, you: true }])
    // Open: anyone reads it, and anyone signed in replies, member or not.
    const anyone = await detail(id)
    expect(anyone.thread.body).toBe("What helps you settle?")
    expect(anyone.viewer).toEqual({ role: null, request: null, canRead: true })
    // Only members see who the members are.
    expect(anyone.members).toEqual([])
    expect(anyone.memberCount).toBe(1)
    expect((await post("otto", `/api/threads/${id}/replies`, { body: "Slow breaths." })).status).toBe(200)
  })

  it("keeps a members-only thread's body and replies to its members", async () => {
    const id = await startThread("mona", { access: "members", title: "Members circle", body: "Our private notes." })
    await post("mona", `/api/threads/${id}/replies`, { body: "A first note." })
    for (const who of [undefined, "otto"]) {
      const seen = await detail(id, who)
      expect(seen.thread.body).toBe("")
      expect(seen.replies).toEqual([])
      expect(seen.viewer.canRead).toBe(false)
      expect(JSON.stringify(seen)).not.toContain("Our private notes.")
      expect(JSON.stringify(seen)).not.toContain("A first note.")
    }
    // The title still shows in the list, so people can ask to join; its
    // body isn't searched.
    const list = await (await s.call("/api/threads?q=private")).json() as { total: number }
    expect(list.total).toBe(0)
    const byTitle = await (await s.call("/api/threads?q=circle")).json() as { threads: Array<{ id: string; access: string }> }
    expect(byTitle.threads).toEqual([expect.objectContaining({ id, access: "members" })])
    expect((await post("otto", `/api/threads/${id}/replies`, { body: "Hello?" })).status).toBe(403)
  })

  it("takes a request to join, which a moderator or admin accepts or declines", async () => {
    const id = await startThread("mona", { access: "members" })
    expect((await s.send("POST", `/api/threads/${id}/join`, {})).status).toBe(401)
    expect(await (await post("mira", `/api/threads/${id}/join`)).json()).toEqual({ status: "pending" })
    expect((await detail(id, "mira")).viewer).toEqual({ role: null, request: "pending", canRead: false })
    // Requests are for those who decide them.
    expect((await detail(id, "mira")).requests).toEqual([])
    const [request] = (await detail(id, "mona")).requests
    expect(request).toMatchObject({ name: "mira" })
    // A non-member can't decide it.
    expect((await post("otto", `/api/threads/${id}/requests/decide`, { request: request!.id, accept: true })).status).toBe(403)
    expect((await post("mona", `/api/threads/${id}/requests/decide`, { request: request!.id, accept: true })).status).toBe(200)
    expect((await detail(id, "mira")).viewer).toEqual({ role: "member", request: null, canRead: true })
    expect((await detail(id, "mira")).thread.body).toBe("What helps you settle?")
    expect(await (await post("mira", `/api/threads/${id}/join`)).json()).toEqual({ status: "member" })

    // Declined: asking again stays declined.
    await post("otto", `/api/threads/${id}/join`)
    const [outRequest] = (await detail(id, "mona")).requests
    expect((await post("mona", `/api/threads/${id}/requests/decide`, { request: outRequest!.id, accept: false })).status).toBe(200)
    expect(await (await post("otto", `/api/threads/${id}/join`)).json()).toEqual({ status: "declined" })
    expect((await detail(id, "otto")).viewer).toEqual({ role: null, request: "declined", canRead: false })
    // A decided request can't be decided again.
    expect((await post("mona", `/api/threads/${id}/requests/decide`, { request: outRequest!.id, accept: true })).status).toBe(404)
  })

  it("lets a moderator add moderators, admins and members; an admin adds members only", async () => {
    const id = await startThread("mona")
    expect((await post("mona", `/api/threads/${id}/members`, { username: "adel", role: "admin" })).status).toBe(200)
    expect((await post("mona", `/api/threads/${id}/members`, { username: "@CORA", role: "moderator" })).status).toBe(200)
    expect((await post("mona", `/api/threads/${id}/members`, { username: "nobody", role: "member" })).status).toBe(404)
    expect((await post("mona", `/api/threads/${id}/members`, { username: "adel", role: "member" })).status).toBe(400)
    // A hidden username reads like one no one has (step 12).
    const hidden = await s.signIn("hidden@example.com")
    await s.send("PUT", "/api/account/profile", { firstName: "Hidden", username: "hidden", location: "", bio: "" }, as(hidden))
    await s.send("PUT", "/api/account/profile-visibility", { firstName: true, username: false, location: false, bio: false }, as(hidden))
    const probe = await post("mona", `/api/threads/${id}/members`, { username: "hidden", role: "member" })
    const missing = await post("mona", `/api/threads/${id}/members`, { username: "nobody", role: "member" })
    expect(probe.status).toBe(404)
    expect(await probe.json()).toEqual(await missing.json())
    // An admin adds members, never admins or moderators.
    expect((await post("adel", `/api/threads/${id}/members`, { username: "mira", role: "admin" })).status).toBe(403)
    expect((await post("adel", `/api/threads/${id}/members`, { username: "mira", role: "member" })).status).toBe(200)
    // A member adds no one.
    expect((await post("mira", `/api/threads/${id}/members`, { username: "nell", role: "member" })).status).toBe(403)
    // Nor does someone outside it, or signed out.
    expect((await post("otto", `/api/threads/${id}/members`, { username: "nell", role: "member" })).status).toBe(403)
    expect((await s.send("POST", `/api/threads/${id}/members`, { username: "nell", role: "member" })).status).toBe(401)
    const members = (await detail(id, "mira")).members
    expect(members.map((m) => [m.name, m.role])).toEqual([["mona", "moderator"], ["cora", "moderator"], ["adel", "admin"], ["mira", "member"]])
    expect(members.find((m) => m.you)?.name).toBe("mira")
    // No account id leaves the Worker: members are named by an opaque handle.
    const ids = await s.db.prepare("SELECT id FROM users").all<{ id: string }>()
    const text = JSON.stringify(await detail(id, "mona"))
    for (const { id: userId } of ids.results) expect(text).not.toContain(userId)
  })

  it("lets only moderators change roles, and only the creator another moderator's", async () => {
    const id = await startThread("mona")
    for (const [username, role] of [["cora", "moderator"], ["adel", "admin"], ["mira", "member"]]) {
      await post("mona", `/api/threads/${id}/members`, { username, role })
    }
    const me = await handleOf(id, "mira")
    const ad = await handleOf(id, "adel")
    const co = await handleOf(id, "cora")
    const mo = await handleOf(id, "mona")
    expect((await post("adel", `/api/threads/${id}/members/role`, { member: me, role: "admin" })).status).toBe(403)
    expect((await post("mira", `/api/threads/${id}/members/role`, { member: me, role: "moderator" })).status).toBe(403)
    expect((await post("cora", `/api/threads/${id}/members/role`, { member: me, role: "admin" })).status).toBe(200)
    // The creator stays a moderator, whoever asks.
    expect((await post("cora", `/api/threads/${id}/members/role`, { member: mo, role: "member" })).status).toBe(403)
    expect((await post("mona", `/api/threads/${id}/members/role`, { member: mo, role: "member" })).status).toBe(403)
    // Another moderator's role is the creator's to change.
    await post("cora", `/api/threads/${id}/members/role`, { member: ad, role: "moderator" })
    expect((await post("cora", `/api/threads/${id}/members/role`, { member: ad, role: "member" })).status).toBe(403)
    expect((await post("mona", `/api/threads/${id}/members/role`, { member: co, role: "member" })).status).toBe(200)
    expect((await post("mona", `/api/threads/${id}/members/role`, { member: "nope", role: "member" })).status).toBe(404)
    const roles = (await detail(id, "mona")).members.map((m) => [m.name, m.role])
    expect(roles).toEqual([["mona", "moderator"], ["adel", "moderator"], ["mira", "admin"], ["cora", "member"]])
  })

  it("removes people: moderators anyone but the creator, admins members only", async () => {
    const id = await startThread("mona", { access: "members" })
    for (const [username, role] of [["cora", "moderator"], ["adel", "admin"], ["mira", "member"], ["nell", "member"]]) {
      await post("mona", `/api/threads/${id}/members`, { username, role })
    }
    const [mo, co, ad, me, fresh] = await Promise.all(["mona", "cora", "adel", "mira", "nell"].map((n) => handleOf(id, n)))
    expect((await post("mira", `/api/threads/${id}/members/remove`, { member: fresh })).status).toBe(403)
    expect((await post("adel", `/api/threads/${id}/members/remove`, { member: co })).status).toBe(403)
    expect((await post("cora", `/api/threads/${id}/members/remove`, { member: mo })).status).toBe(403)
    expect((await post("adel", `/api/threads/${id}/members/remove`, { member: me })).status).toBe(200)
    expect((await post("cora", `/api/threads/${id}/members/remove`, { member: ad })).status).toBe(200)
    expect((await post("mona", `/api/threads/${id}/members/remove`, { member: co })).status).toBe(200)
    // Removed: no longer reading, replying or proposing, and not accepted.
    const seen = await detail(id, "mira")
    expect(seen.viewer).toEqual({ role: null, request: "declined", canRead: false })
    expect((await post("mira", `/api/threads/${id}/replies`, { body: "Still here?" })).status).toBe(403)
    expect((await post("mira", `/api/threads/${id}/proposals`, { statement: "Rest helps.", threshold: 1 })).status).toBe(403)
    expect(await (await post("mira", `/api/threads/${id}/join`)).json()).toEqual({ status: "declined" })
    expect((await detail(id, "mona")).members.map((m) => m.name)).toEqual(["mona", "nell"])
  })

  it("lets a member leave, but not the creator", async () => {
    const id = await startThread("mona")
    await post("mona", `/api/threads/${id}/members`, { username: "mira", role: "member" })
    expect((await post("mona", `/api/threads/${id}/leave`)).status).toBe(403)
    expect((await post("mira", `/api/threads/${id}/leave`)).status).toBe(200)
    expect((await post("mira", `/api/threads/${id}/leave`)).status).toBe(404)
    expect((await detail(id, "mira")).viewer).toEqual({ role: null, request: null, canRead: true })
  })

  it("refuses moderation from another site and for a thread that isn't there", async () => {
    const id = await startThread("mona")
    expect((await s.send("POST", `/api/threads/${id}/members`, { username: "mira", role: "member" }, { ...as(people["mona"]!), origin: "https://evil.example" })).status)
      .toBe(403)
    expect((await post("mona", "/api/threads/nope/members", { username: "mira", role: "member" })).status).toBe(404)
    expect((await post("mona", "/api/threads/nope/join")).status).toBe(404)
  })

  it("lets anyone not accepted start a similar thread, which they moderate", async () => {
    const id = await startThread("mona", { access: "members", title: "Members circle", topic: "consciousness", about: "awe" })
    await post("otto", `/api/threads/${id}/join`)
    const [request] = (await detail(id, "mona")).requests
    await post("mona", `/api/threads/${id}/requests/decide`, { request: request!.id, accept: false })
    const similar = await post("otto", "/api/threads", {
      title: "An open circle",
      body: "Anyone welcome.",
      topic: "consciousness",
      about: "awe",
      similarTo: id
    })
    expect(similar.status).toBe(200)
    const { id: newId } = await similar.json() as { id: string }
    const seen = await detail(newId, "otto")
    expect(seen.thread.similarTo).toEqual({ id, title: "Members circle" })
    expect(seen.thread.access).toBe("open")
    expect(seen.viewer.role).toBe("moderator")
    // The thread it's similar to must exist.
    expect((await post("otto", "/api/threads", { title: "Another", body: "Hi.", topic: "media", about: null, similarTo: "nope" })).status)
      .toBe(400)
  })
})
