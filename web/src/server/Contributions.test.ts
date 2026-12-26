import { afterAll, afterEach, expect, it, vi } from "vitest"
import { github, ITEMS_PER_HOUR, LOOKUPS_PER_HOUR, pull, repo } from "#domain/Contributions"
import { makeTestApi } from "./testing.ts"

const api = await makeTestApi()
afterAll(() => api.dispose())
afterEach(() => vi.unstubAllGlobals())
const cookie = await api.signIn("builder@example.com")
const board = "/api/contributions"
const payload = { submission: crypto.randomUUID(), kind: "idea", title: "Try it", description: "Show a demo", checks: "Open the demo" }
const create = () => api.send("POST", board, payload, { cookie })
const entry = async () => board + "/" + (await (await create()).json() as { id: string }).id

it("protects writes and publishes only the public fields, once", async () => {
  expect((await api.send("POST", board, payload)).status).toBe(401)
  expect((await api.send("POST", board, payload, { cookie, origin: "https://elsewhere.invalid" })).status).toBe(403)
  expect((await api.send("POST", board, { ...payload, title: " " }, { cookie })).status).toBe(400)
  const [a, b] = await Promise.all([entry(), entry()])
  expect(a).toBe(b)
  const { submission, ...fields } = payload
  expect(await (await api.call(board)).json()).toEqual({ items: [{ ...fields, id: a.split("/").pop() }], demo: false })
})

it("validates GitHub, keeps closed attempts and isolates each revision", async () => {
  const path = await entry()
  const link = (url: string) => api.send("POST", path + "/attempts", { url }, { cookie })
  const get = async () => (await (await api.call(path)).json() as { attempts: unknown[] }).attempts
  let sha = "a".repeat(40)
  let ref = "main"
  const lookup = vi.fn(async (url: string) => Response.json({
    base: { ref, repo: { full_name: repo } }, head: { sha }, number: Number(url.split("/").pop()),
    merged: false, state: "closed"
  }))
  vi.stubGlobal("fetch", lookup)
  expect((await api.send("POST", path + "/attempts", { url: pull(1) })).status).toBe(401)
  for (const url of [pull(1) + "?x", pull(0), pull(1).replace(repo, "other/repo")])
    expect((await link(url)).status).toBe(400)
  expect(lookup).not.toHaveBeenCalled()
  expect((await link(pull(1))).status).toBe(400)
  ref = "effect-ui-port"
  for (const n of [1, 2, 1]) expect((await link(pull(n))).status).toBe(200)
  expect(await get()).toHaveLength(2)
  await api.db.prepare("UPDATE contribution_revisions SET released='No',tests='Passed' WHERE number=1").run()
  sha = "b".repeat(40)
  await link(pull(1))
  expect(await get()).toMatchObject([
    { number: 2 }, { number: 1, current: true, revision: sha, tests: null, released: null, decision: null, state: "Closed without merging" },
    { number: 1, current: false, released: "No", tests: "Passed" }
  ])
})

it("is the public repository, and hides attempts stored under the private one", async () => {
  expect(repo).toBe("theMTset/simply-curious")
  expect(pull(3)).toBe("https://github.com/theMTset/simply-curious/pull/3")
  expect(github).not.toContain("effect-foldkit")
  const created = await api.send("POST", board, { ...payload, submission: crypto.randomUUID() }, { cookie })
  const id = (await created.json() as { id: string }).id
  const path = board + "/" + id
  const old = "theMTset/simply-curious-effect-foldkit"
  await api.db.prepare("INSERT INTO contribution_attempts VALUES(?,7,?,?,'Open','2026-12-20')").bind(old, id, "c".repeat(40)).run()
  await api.db.prepare("INSERT INTO contribution_revisions(repo,number,revision) VALUES(?,7,?)").bind(old, "c".repeat(40)).run()
  const res = await api.call(path)
  expect(res.status).toBe(200)
  expect((await res.json() as { attempts: unknown[] }).attempts).toEqual([])
  // Old private-repository links are refused rather than looked up.
  vi.stubGlobal("fetch", vi.fn())
  expect((await api.send("POST", path + "/attempts", { url: "https://github.com/" + old + "/pull/7" }, { cookie })).status).toBe(400)
})

it("limits new entries per member per hour, but still answers a retry", async () => {
  const member = await api.signIn("prolific@example.com")
  const post = (submission: string) => api.send("POST", board, { ...payload, submission }, { cookie: member })
  const first = crypto.randomUUID()
  expect((await post(first)).status).toBe(200)
  for (let i = 1; i < ITEMS_PER_HOUR; i++) expect((await post(crypto.randomUUID())).status).toBe(200)
  expect((await post(crypto.randomUUID())).status).toBe(429)
  expect((await post(first)).status).toBe(200)
  // Another member is unaffected.
  expect((await api.send("POST", board, { ...payload, submission: crypto.randomUUID() }, { cookie })).status).toBe(200)
})

it("limits GitHub lookups per member per hour, before calling GitHub", async () => {
  const member = await api.signIn("linker@example.com")
  const path = await entry()
  const lookup = vi.fn(async () => new Response(null, { status: 404 }))
  vi.stubGlobal("fetch", lookup)
  for (let i = 0; i < LOOKUPS_PER_HOUR; i++)
    expect((await api.send("POST", path + "/attempts", { url: pull(500 + i) }, { cookie: member })).status).toBe(400)
  expect(lookup).toHaveBeenCalledTimes(LOOKUPS_PER_HOUR)
  expect((await api.send("POST", path + "/attempts", { url: pull(999) }, { cookie: member })).status).toBe(429)
  expect(lookup).toHaveBeenCalledTimes(LOOKUPS_PER_HOUR)
  // Lookups older than an hour no longer count, and are cleared.
  await api.db.prepare("UPDATE contribution_lookups SET at='2026-01-01T00:00:00.000Z'").run()
  expect((await api.send("POST", path + "/attempts", { url: pull(999) }, { cookie: member })).status).toBe(400)
  expect((await api.db.prepare("SELECT COUNT(*) AS n FROM contribution_lookups").first<{ n: number }>())?.n).toBe(1)
})

it("keeps both limits when a member's requests arrive at once", async () => {
  const member = await api.signIn("burst@example.com")
  const posts = await Promise.all(Array.from({ length: ITEMS_PER_HOUR + 3 }, () =>
    api.send("POST", board, { ...payload, submission: crypto.randomUUID() }, { cookie: member })))
  expect(posts.filter(r => r.status === 200)).toHaveLength(ITEMS_PER_HOUR)
  expect(posts.filter(r => r.status === 429)).toHaveLength(3)
  const path = await entry()
  const lookup = vi.fn(async () => new Response(null, { status: 404 }))
  vi.stubGlobal("fetch", lookup)
  const links = await Promise.all(Array.from({ length: LOOKUPS_PER_HOUR + 3 }, (_, i) =>
    api.send("POST", path + "/attempts", { url: pull(700 + i) }, { cookie: member })))
  expect(links.filter(r => r.status === 429)).toHaveLength(3)
  expect(lookup).toHaveBeenCalledTimes(LOOKUPS_PER_HOUR)
})
