// Matt's decision of 2026-12-12: a member may keep their past navigation
// runs (issue and article) on their dashboard. An issue is the most private
// thing anyone types here, so this calls every endpoint of `Api`, found by
// reflection (so endpoints added later are swept too), as the run's owner,
// as another member and signed out, with every id that could name a run,
// and fails if any response carries an issue to anyone but its owner. Even
// to the owner, only their own dashboard list (and the list a deletion sends
// back) may carry a kept issue; a run under way's issue reaches no one.
import { HttpApi } from "effect/http-api"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { Api } from "#domain/Api"
import { makeTestApi } from "./testing.ts"

const api = await makeTestApi({ statements: true, memberPool: false })
afterAll(() => api.dispose())

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `203.0.113.${ip++ % 250}-${ip}` })

const ISSUES = {
  kept: "Kept issue about my brother qz71",
  running: "Running issue about my job qz72",
  signedOut: "Signed-out issue about my health qz73",
  others: "Another member's kept issue qz74"
} as const

// The dashboard's own list: the only place an issue may be sent, and only
// to its owner.
const OWN_LIST = /^(GET|DELETE) \/api\/account\/navigation-runs/

let owner = ""
let other = ""
const runIds: Array<string> = []
const sessionIds: Array<string> = []

// Every response the setup sees, checked like the sweep's.
const setup: Array<{ readonly who: string; readonly where: string; readonly text: string }> = []
const who = (cookie?: string) => cookie === undefined ? "signed out" : cookie === owner ? "owner" : "other"
const recorded = async (cookie: string | undefined, where: string, response: Response) => {
  const text = await response.text()
  setup.push({ who: who(cookie), where, text })
  return text
}

const finish = async (id: string, cookie?: string) => {
  for (let step = 0; step < 40; step++) {
    for (const column of ["A", "B"]) {
      await recorded(cookie, `GET /api/navigation-runs/${id}/column`, await api.call(
        `/api/navigation-runs/${id}/column?step=${step}&column=${column}`,
        { headers: cookie === undefined ? {} : { cookie } }
      ))
    }
    const where = `POST /api/navigation-runs/${id}/answer`
    const body = JSON.parse(await recorded(cookie, where, await api.send("POST", `/api/navigation-runs/${id}/answer`, { step, strong: step % 2 === 0 }, cookie === undefined ? {} : { cookie }))) as { _tag: string }
    if (body._tag === "Found") return
  }
  throw new Error("never found an article")
}
const openRun = async (issue: string, cookie?: string) => {
  const { id } = JSON.parse(await recorded(cookie, "POST /api/navigation-runs", await api.send("POST", "/api/navigation-runs", { issue }, { ...fresh(), ...(cookie === undefined ? {} : { cookie }) }))) as { id: string }
  runIds.push(id)
  const row = (await api.db.prepare("SELECT session_id FROM navigation_runs WHERE id = ?").bind(id).first<{ session_id: string }>())!
  sessionIds.push(row.session_id)
  return id
}

beforeAll(async () => {
  owner = await api.signIn("owner@navsweep.example")
  other = await api.signIn("other@navsweep.example")
  for (const cookie of [owner, other]) await api.send("PUT", "/api/account/navigation-runs-choice", { keep: true }, { cookie })
  await finish(await openRun(ISSUES.kept, owner), owner)
  await openRun(ISSUES.running, owner)
  await finish(await openRun(ISSUES.signedOut))
  await finish(await openRun(ISSUES.others, other), other)
  // The kept issues are still stored; the signed-out one is gone.
  const stored = await api.db.prepare("SELECT issue FROM navigation_runs").all<{ issue: string }>()
  expect(stored.results.map((r) => r.issue).sort()).toEqual(["", ISSUES.others, ISSUES.kept, ISSUES.running].sort())
})

const everyCall = () => {
  const endpoints: Array<{ method: string; path: string }> = []
  HttpApi.reflect(Api, { onGroup: () => {}, onEndpoint: ({ endpoint }) => void endpoints.push({ method: endpoint.method, path: endpoint.path }) })
  expect(endpoints.length).toBeGreaterThan(30)
  const ids = [...runIds, ...sessionIds, "owner_o"]
  const fill = (path: string): Array<string> => {
    const match = path.match(/:([a-z]+)/i)
    if (match === null) return [path]
    return ids.flatMap((id) => fill(path.replace(match[0], encodeURIComponent(id))))
  }
  const queries = ["", "?step=0&column=A", "?step=1"]
  // Never { keep: false }: that would delete the issues this sweeps for.
  const payloads = [{}, { step: 0, strong: true }, { keep: true }, { issue: "A fresh issue" }]
  const calls = endpoints.flatMap((endpoint) =>
    fill(endpoint.path).flatMap((path) =>
      ([["owner", owner], ["other", other], ["signed out", undefined]] as const).flatMap(([who, cookie]) => {
        const where = `${endpoint.method} ${path}`
        const headers = (h: Record<string, string>) => ({ ...h, ...(cookie === undefined ? {} : { cookie }) })
        return endpoint.method === "GET"
          ? queries.map((q) => ({ who, where, send: () => api.call(`${path}${q}`, { headers: headers(fresh()) }) }))
          : payloads.map((p) => ({ who, where, send: () => api.send(endpoint.method, path, p, headers(fresh())) }))
      })
    )
  )
  // Deleting, ending and signing out last, so the rest sees everything.
  const late = (c: { where: string }) => /^DELETE|\/end$|signout/.test(c.where)
  return [...calls.filter((c) => !late(c)), ...calls.filter(late)]
}

// What no response may carry, by who gets it and where from.
const check = (call: { who: string; where: string }, text: string) => {
  // Never the running run's or the signed-out run's issue, to anyone.
  for (const issue of [ISSUES.running, ISSUES.signedOut]) {
    expect(text.includes(issue), `${call.who}: ${call.where} carries "${issue}"`).toBe(false)
  }
  if (!(call.who === "owner" && OWN_LIST.test(call.where))) {
    expect(text.includes(ISSUES.kept), `${call.who}: ${call.where} carries the owner's kept issue`).toBe(false)
  }
  if (!(call.who === "other" && OWN_LIST.test(call.where))) {
    expect(text.includes(ISSUES.others), `${call.who}: ${call.where} carries the other member's issue`).toBe(false)
  }
}

describe("a navigation issue reaches no one but its owner", () => {
  it("in the runs that hold them", () => {
    expect(setup.length).toBeGreaterThan(10)
    for (const response of setup) check(response, response.text)
  })

  it("from any endpoint, with any id that could name a run", { timeout: 120_000 }, async () => {
    let calls = 0
    let ownListed = false
    for (const call of everyCall()) {
      calls++
      const response = await call.send()
      const bytes = new Uint8Array(await response.arrayBuffer())
      // Pictures as bytes too, so a sealed column can't hide an issue.
      const text = `${new TextDecoder().decode(bytes)}\n${Array.from(bytes, (b) => String.fromCharCode(b)).join("")}`
      check(call, text)
      if (call.who === "owner" && OWN_LIST.test(call.where) && text.includes(ISSUES.kept)) ownListed = true
    }
    expect(calls).toBeGreaterThan(500)
    // It really did reach the owner's own list.
    expect(ownListed).toBe(true)
  })
})
