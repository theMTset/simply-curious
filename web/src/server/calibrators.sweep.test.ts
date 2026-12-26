// Approved calibrators (Matt, 2026-12-18): no one but a site admin learns
// who is approved, and no one learns a member's level. With an approved
// calibrator who has made public readings (guided, and a number typed in),
// this calls every endpoint of the API, found by reflecting on `Api` (so an
// endpoint added later is swept too), as another member and signed out,
// twice on the same database: once with the calibrator approved and once
// not, randomness and the clock held still. Every answer must be the same,
// byte for byte. Only the admin endpoints and the member's own setup (which
// aren't anyone else's to read) may tell. And no response carries a field
// that would name an approval or a level. Checked by planting a leak (the
// approval count in a profile's bio): it fails.
import { HttpApi } from "effect/http-api"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { Api } from "#domain/Api"
import { makeTestApi } from "./testing.ts"

const api = await makeTestApi({ statements: true, memberPool: false, admins: ["admin@sweep.example"] })
afterAll(() => api.dispose())

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `192.0.2.${ip++ % 250}-${ip}` })

let calibrator = { id: "", cookie: "" }
let viewer = { id: "", cookie: "" }
const ids: Array<string> = []
const topicRefs: Array<string> = []

const person = async (email: string) => {
  const cookie = await api.signIn(email)
  const { id } = (await api.db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())!
  return { id, cookie }
}

// A real session of one reading, finished guided or by a number typed in.
const readOne = async (cookie: string, byHand: boolean) => {
  const opened = await (await api.send(
    "POST",
    "/api/calibration-sessions",
    { kind: "real", mode: "calibration", precision: 10, itemCount: 1, reveal: "each" },
    { ...fresh(), cookie }
  )).json() as { id: string }
  const { id } = await (await api.send("POST", `/api/calibration-sessions/${opened.id}/readings`, {}, { ...fresh(), cookie })).json() as { id: string }
  ids.push(opened.id, id)
  if (byHand) {
    expect((await api.send("POST", `/api/readings/${id}/enter`, { step: 0, level: 310 }, { cookie })).status).toBe(200)
    return
  }
  for (let step = 0; step < 12; step++) {
    const answered = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: step % 2 === 0 }, { cookie })).json() as {
      _tag: string
    }
    if (answered._tag !== "Next") break
  }
}

const approve = (approved: boolean) =>
  approved
    ? api.db.prepare("INSERT OR IGNORE INTO approved_calibrators (user_id, approved_at) VALUES (?, '2026-12-19')").bind(calibrator.id).run()
    : api.db.prepare("DELETE FROM approved_calibrators WHERE user_id = ?").bind(calibrator.id).run()

type Snapshot = ReadonlyArray<{ readonly table: string; readonly rows: ReadonlyArray<Record<string, unknown>> }>
const snapshotOf = async (): Promise<Snapshot> => {
  const tables = await api.db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT IN ('decks', 'statements', 'd1_migrations')"
  ).all<{ name: string }>()
  return Promise.all(tables.results.map(async ({ name }) => ({
    table: name,
    rows: (await api.db.prepare(`SELECT * FROM "${name}"`).all<Record<string, unknown>>()).results
  })))
}
const restore = async (snapshot: Snapshot) => {
  const statements = [api.db.prepare("PRAGMA defer_foreign_keys = ON"), ...snapshot.flatMap(({ rows, table }) => [
    api.db.prepare(`DELETE FROM "${table}"`),
    ...rows.map((row) => {
      const columns = Object.keys(row)
      return api.db.prepare(`INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`)
        .bind(...Object.values(row))
    })
  ])]
  await api.db.batch(statements)
}

let snapshot: Snapshot = []
beforeAll(async () => {
  calibrator = await person("calibrator@sweep.example")
  viewer = await person("viewer@sweep.example")
  await api.send("PUT", "/api/account/profile", { firstName: "Cal", username: "cal_c", location: "", bio: "" }, { cookie: calibrator.cookie })
  await api.send("PUT", "/api/account/readings-visibility", { public: true }, { cookie: calibrator.cookie })
  await approve(true)
  await readOne(calibrator.cookie, false)
  await readOne(calibrator.cookie, true)
  // The viewer's own reading, so their pages have something in them.
  await readOne(viewer.cookie, false)
  expect((await api.db.prepare("SELECT COUNT(*) AS n FROM readings WHERE calibrator = 1").first<{ n: number }>())!.n).toBe(2)
  // The topics read, for the stats endpoint (kind, then ref).
  const refs = await api.db.prepare("SELECT DISTINCT item_ref FROM readings WHERE user_id = ?").bind(calibrator.id).all<{ item_ref: string }>()
  topicRefs.push(...refs.results.map((r) => r.item_ref))
  snapshot = await snapshotOf()
})

// The endpoints that may tell: the admin's own, and a member's own setup.
const MAY_TELL = /^\/api\/admin\/|^\/api\/account\/calibration-setup$|^\/api\/account\/session-defaults$/
const FORBIDDEN_KEYS = new Set(["approved", "approvedCalibrator", "calibrator", "level", "band"])

const walk = (value: unknown, visit: (object: Record<string, unknown>) => void) => {
  if (Array.isArray(value)) for (const item of value) walk(item, visit)
  else if (typeof value === "object" && value !== null) {
    visit(value as Record<string, unknown>)
    for (const item of Object.values(value)) walk(item, visit)
  }
}

const everyCall = () => {
  const endpoints: Array<{ method: string; path: string }> = []
  HttpApi.reflect(Api, { onGroup: () => {}, onEndpoint: ({ endpoint }) => void endpoints.push({ method: endpoint.method, path: endpoint.path }) })
  expect(endpoints.length).toBeGreaterThan(30)
  const fill = (path: string): Array<string> => {
    const match = path.match(/:([a-z]+)/i)
    if (match === null) return [path]
    return [calibrator.id, "cal_c", "topic", ...topicRefs, ...ids].flatMap((id) => fill(path.replace(match[0], encodeURIComponent(id))))
  }
  const queries = ["", "?calibrators=approved&tagged=include&version=all", "?calibrators=all"]
  const payloads = [{}, { step: 0, strong: true }, { step: 0, level: 150 }, { approved: true }]
  return endpoints.filter((endpoint) => !MAY_TELL.test(endpoint.path)).flatMap((endpoint) =>
    fill(endpoint.path).flatMap((path) =>
      [viewer.cookie, undefined].flatMap((cookie) => {
        const where = `${endpoint.method} ${path}`
        const withCookie = (headers: Record<string, string>) => ({ ...headers, ...(cookie === undefined ? {} : { cookie }) })
        return endpoint.method === "GET"
          ? queries.map((q) => ({ where, send: (headers: Record<string, string>) => api.call(`${path}${q}`, { headers: withCookie(headers) }) }))
          : payloads.map((p) => ({ where, send: (headers: Record<string, string>) => api.send(endpoint.method, path, p, withCookie(headers)) }))
      })
    )
  )
}

describe("no endpoint tells anyone but an admin who is an approved calibrator", () => {
  it("answers another member and anyone signed out the same, approved or not, and names no approval or level", { timeout: 400_000 }, async () => {
    let seed = 0
    const random = vi.spyOn(globalThis.crypto, "getRandomValues").mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      if (array !== null) {
        const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
        for (let i = 0; i < bytes.length; i++) bytes[i] = (seed = (seed * 1103515245 + 12345) >>> 0) >>> 24
      }
      return array
    })
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() })
    try {
      let calls = 0
      const reached = new Set<string>()
      for (const request of everyCall()) {
        const headers = { "cf-connecting-ip": `198.51.100.${calls % 250}` }
        const answers: Array<string> = []
        for (const approved of [true, false]) {
          await restore(snapshot)
          await approve(approved)
          seed = calls
          const response = await request.send(headers)
          const text = await response.text()
          answers.push(`${response.status} ${text}`)
          if (approved) {
            let parsed: unknown
            try {
              parsed = JSON.parse(text)
            } catch {
              parsed = null
            }
            walk(parsed, (object) => {
              for (const key of Object.keys(object)) expect(FORBIDDEN_KEYS.has(key), `${request.where} has a "${key}" field`).toBe(false)
            })
          }
        }
        calls++
        if (answers[0]!.startsWith("200 ")) reached.add(request.where.replace(/ .*/, "") + " " + request.where.split(" ")[1]!.split("?")[0])
        expect(answers[1], `${request.where} differs with the calibrator's approval`).toBe(answers[0])
      }
      expect(calls).toBeGreaterThan(200)
      // It really did reach the calibrator's public readings and the stats.
      for (const ref of topicRefs) expect(reached).toContain(`GET /api/calibration-stats/topic/${ref}`)
      expect(reached).toContain("GET /api/profiles/cal_c")
      expect([...reached].some((where) => where.includes(calibrator.id) || where.includes("cal_c"))).toBe(true)
    } finally {
      random.mockRestore()
      vi.useRealTimers()
      await restore(snapshot)
    }
  })

  it("refuses the admin endpoints to anyone but an admin, the same whoever they ask about", async () => {
    const bodies = new Set<string>()
    for (const approved of [true, false]) {
      await approve(approved)
      for (const path of ["/api/admin/calibrators", `/api/admin/calibrators/${calibrator.id}`, "/api/admin/calibrators/nobody"]) {
        const response = path === "/api/admin/calibrators"
          ? await api.call(path, { headers: { cookie: viewer.cookie } })
          : await api.send("PUT", path, { approved: true }, { cookie: viewer.cookie })
        bodies.add(`${response.status} ${await response.text()}`)
      }
    }
    expect([...bodies]).toEqual(['404 {"_tag":"AdminOnly","message":"This page is for site admins."}'])
  })
})
