import { afterAll, describe, expect, it } from "vitest"
import { THREADS_PER_HOUR } from "#domain/Threads"
import { makeTestApi } from "./testing.ts"

const s = await makeTestApi()
afterAll(() => s.dispose())
const as = (cookie: string) => ({ cookie })
const thread = (title: string, extra: Record<string, unknown> = {}) => ({ title, body: `About ${title}.`, topic: "questions", about: null, ...extra })

describe("threads", () => {
  it("lets anyone read, and only a signed-in member post", async () => {
    expect(await (await s.call("/api/threads")).json()).toEqual({ threads: [], total: 0, nextOffset: null })
    expect((await s.send("POST", "/api/threads", thread("Hello"))).status).toBe(401)
  })

  it("starts a thread, takes replies, and lists the latest activity first", async () => {
    const ada = await s.signIn("ada@example.com")
    await s.send("PUT", "/api/account/profile", { firstName: "Ada", username: "", location: "", bio: "" }, as(ada))
    const first = await (await s.send("POST", "/api/threads", thread("What did you notice today?"), as(ada))).json() as { id: string }
    const second = await (await s.send("POST", "/api/threads", thread("A quiet practice", { topic: "practice", about: "awe" }), as(ada))).json() as { id: string }

    const bo = await s.signIn("bo@example.com")
    const reply = await s.send("POST", `/api/threads/${first.id}/replies`, { body: "  The light on a wall.  " }, as(bo))
    expect(reply.status).toBe(200)
    expect(await reply.json()).toMatchObject({ body: "The light on a wall.", author: "A member" })

    const list = await (await s.call("/api/threads")).json() as { threads: Array<{ id: string; replies: number; author: string }> }
    expect(list.threads.map((t) => t.id)).toEqual([first.id, second.id])
    expect(list.threads[0]).toMatchObject({ replies: 1, author: "Ada" })

    const detail = await (await s.call(`/api/threads/${second.id}`)).json() as { thread: { about: string; aboutTitle: string; body: string } }
    expect(detail.thread.body).toBe("About A quiet practice.")
    expect(detail.thread.aboutTitle).not.toBeNull()

    const byTopic = await (await s.call("/api/threads?topic=practice")).json() as { total: number }
    expect(byTopic.total).toBe(1)
    const bySearch = await (await s.call("/api/threads?q=notice")).json() as { threads: Array<{ id: string }> }
    expect(bySearch.threads.map((t) => t.id)).toEqual([first.id])
    expect((await (await s.call("/api/threads?q=100%25")).json() as { total: number }).total).toBe(0)
    expect((await s.call("/api/threads/nope")).status).toBe(404)
  })

  it("refuses empty posts, unknown archive topics, replies to a locked thread and posts from another site", async () => {
    const cy = await s.signIn("cy@example.com")
    expect((await s.send("POST", "/api/threads", thread("Hi"), as(cy))).status).toBe(400)
    expect((await s.send("POST", "/api/threads", thread("Hello there", { body: "  " }), as(cy))).status).toBe(400)
    expect((await s.send("POST", "/api/threads", thread("Hello there", { about: "not-a-topic" }), as(cy))).status).toBe(400)
    expect((await s.send("POST", "/api/threads", thread("Hello there", { topic: "gossip" }), as(cy))).status).toBe(400)
    expect((await s.send("POST", "/api/threads", thread("Hello there"), { ...as(cy), origin: "https://evil.example" })).status).toBe(403)
    const { id } = await (await s.send("POST", "/api/threads", thread("Hello there"), as(cy))).json() as { id: string }
    expect((await s.send("POST", `/api/threads/${id}/replies`, { body: "" }, as(cy))).status).toBe(400)
    await s.db.prepare("UPDATE threads SET state = 'locked' WHERE id = ?").bind(id).run()
    expect((await s.send("POST", `/api/threads/${id}/replies`, { body: "Still here?" }, as(cy))).status).toBe(409)
  })

  it(`allows ${THREADS_PER_HOUR} new threads an hour`, async () => {
    const dee = await s.signIn("dee@example.com")
    for (let i = 0; i < THREADS_PER_HOUR; i++) {
      expect((await s.send("POST", "/api/threads", thread(`Thread ${i}`), as(dee))).status).toBe(200)
    }
    expect((await s.send("POST", "/api/threads", thread("One more"), as(dee))).status).toBe(429)
  })
})
