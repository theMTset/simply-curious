import { afterAll, describe, expect, it } from "vitest"
import { makeTestApi } from "./testing.ts"

const s = await makeTestApi()
afterAll(() => s.dispose())
const as = (cookie: string) => ({ cookie })

// Step 12: a public profile carries only the fields its member shows.
describe("public profiles", () => {
  it("show the username and names by default, never location or bio until chosen", async () => {
    const ana = await s.signIn("ana@profiles.example")
    const viewer = await s.signIn("viewer@profiles.example")
    await s.send("PUT", "/api/account/profile", { firstName: "Ana", username: "ana_a", location: "Porto", bio: "Walks by the river." }, as(ana))
    for (const headers of [{}, as(viewer), as(ana)]) {
      const res = await s.call("/api/profiles/ana_a", { headers })
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ name: "ana_a", username: "ana_a", firstName: "Ana", location: null, bio: null })
    }
    // Case and an @ don't matter.
    expect((await s.call("/api/profiles/%40Ana_A")).status).toBe(200)
    await s.send("PUT", "/api/account/profile-visibility", { firstName: false, username: true, location: true, bio: true }, as(ana))
    expect(await (await s.call("/api/profiles/ana_a")).json())
      .toEqual({ name: "ana_a", username: "ana_a", firstName: null, location: "Porto", bio: "Walks by the river." })
  })

  it("read as not found when the username is hidden, exactly like no such member", async () => {
    const ben = await s.signIn("ben@profiles.example")
    await s.send("PUT", "/api/account/profile", { firstName: "Ben", username: "ben_b", location: "Oslo", bio: "Hi." }, as(ben))
    await s.send("PUT", "/api/account/profile-visibility", { firstName: true, username: false, location: true, bio: true }, as(ben))
    const hidden = await s.call("/api/profiles/ben_b")
    const nobody = await s.call("/api/profiles/no_one_here")
    expect(hidden.status).toBe(404)
    expect(nobody.status).toBe(404)
    expect(await hidden.text()).toBe(await nobody.text())
    expect((await s.call("/api/profiles/%20")).status).toBe(404)
  })

  it("send no empty field and nothing but the chosen fields", async () => {
    const cat = await s.signIn("cat@profiles.example")
    await s.send("PUT", "/api/account/profile", { firstName: "", username: "cat_c", location: "", bio: "" }, as(cat))
    await s.send("PUT", "/api/account/profile-visibility", { firstName: true, username: true, location: true, bio: true }, as(cat))
    const body = await (await s.call("/api/profiles/cat_c")).json() as Record<string, unknown>
    expect(body).toEqual({ name: "cat_c", username: "cat_c", firstName: null, location: null, bio: null })
    expect(Object.keys(body).sort()).toEqual(["bio", "firstName", "location", "name", "username"])
  })

  it("link a thread's author and repliers only when they show their username", async () => {
    const dee = await s.signIn("dee@profiles.example")
    await s.send("PUT", "/api/account/profile", { firstName: "Dee", username: "dee_d", location: "", bio: "" }, as(dee))
    const { id } = await (await s.send(
      "POST",
      "/api/threads",
      { title: "Linked names", body: "Hello.", topic: "questions", about: null, access: "open" },
      as(dee)
    )).json() as { id: string }
    const reply = await (await s.send("POST", `/api/threads/${id}/replies`, { body: "Me again." }, as(dee))).json()
    expect(reply).toMatchObject({ author: "dee_d", authorProfile: "dee_d" })
    const thread = async () => await (await s.call(`/api/threads/${id}`)).json() as {
      thread: { author: string; authorProfile: string | null }
      replies: Array<{ author: string; authorProfile: string | null }>
    }
    expect((await thread()).thread).toMatchObject({ author: "dee_d", authorProfile: "dee_d" })
    expect((await thread()).replies[0]).toMatchObject({ author: "dee_d", authorProfile: "dee_d" })
    await s.send("PUT", "/api/account/profile-visibility", { firstName: true, username: false, location: false, bio: false }, as(dee))
    expect((await thread()).thread).toMatchObject({ author: "Dee", authorProfile: null })
    expect((await thread()).replies[0]).toMatchObject({ author: "Dee", authorProfile: null })
    expect(JSON.stringify(await thread())).not.toContain("dee_d")
  })
})
