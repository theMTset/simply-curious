import { afterAll, describe, expect, it, vi } from "vitest"
import { ENVELOPE_BYTES, sealOf } from "#domain/envelope"
import { MAX_ISSUE_LENGTH } from "#domain/Navigation"
import { SESSIONS_PER_IP_HOUR } from "#domain/Reading"
import { hasArticle } from "../catalog/articles.ts"
import { categories, topics } from "../catalog/catalog.ts"
import { makeTestApi } from "../testing.ts"
import { DEV_ENVELOPE_KEY, unseal } from "./envelope.ts"
import { ABANDONED_AFTER_MS, articleTree, begin, buildTree, choose, cryptoInt, type Position, type RandomInt, splitHalves, SWEEP_BATCH } from "./navigation.ts"

const random: RandomInt = (size) => Math.floor(Math.random() * size)

describe("splitting", () => {
  it("cuts the candidates into two halves, every one in exactly one", () => {
    for (const size of [2, 3, 4, 7, 11, 150]) {
      const candidates = Array.from({ length: size }, (_, i) => `c${i}`)
      const [a, b] = splitHalves(candidates, random)
      expect(Math.abs(a.length - b.length)).toBeLessThanOrEqual(1)
      expect([...a, ...b].sort()).toEqual([...candidates].sort())
      expect(a.filter((c) => b.includes(c))).toEqual([])
    }
  })

  it("splits at random: each candidate lands in either column, and an odd one out goes either way", () => {
    const candidates = ["a", "b", "c", "d", "e"]
    const inA = new Map(candidates.map((c) => [c, 0]))
    const sizes = new Set<number>()
    for (let i = 0; i < 400; i++) {
      const [a] = splitHalves(candidates, random)
      sizes.add(a.length)
      for (const c of a) inA.set(c, inA.get(c)! + 1)
    }
    expect([...sizes].sort()).toEqual([2, 3])
    for (const c of candidates) {
      expect(inA.get(c)).toBeGreaterThan(100)
      expect(inA.get(c)).toBeLessThan(300)
    }
  })

  it("draws every number equally: a draw that would favor the low numbers is drawn again", () => {
    // 2^32 isn't a multiple of 3, so the last draw (2^32 - 1) would make 0
    // more likely than 1 or 2. It's set aside and the next draw (5) counts.
    const draws = [0xffffffff, 5]
    const spy = vi.spyOn(crypto, "getRandomValues").mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      ;(array as unknown as Uint32Array)[0] = draws.shift()!
      return array
    })
    try {
      expect(cryptoInt(3)).toBe(2)
      expect(draws).toEqual([])
    } finally {
      spy.mockRestore()
    }
    for (let i = 0; i < 200; i++) expect(cryptoInt(7)).toBeLessThan(7)
  })

  it("follows the random source it's given, so nothing else orders the columns", () => {
    const first: RandomInt = () => 0
    expect(splitHalves(["a", "b", "c", "d"], first)).toEqual([["b", "c"], ["d", "a"]])
  })
})

describe("stages", () => {
  const testing = (position: Position | null) => {
    if (position?._tag !== "Testing") throw new Error(`expected a split, got ${JSON.stringify(position)}`)
    return position
  }

  it("goes category, then subcategory, then article", () => {
    const tree = buildTree([
      { id: "a1", category: "people", subcategory: "artists" },
      { id: "a2", category: "people", subcategory: "artists" },
      { id: "a3", category: "people", subcategory: "authors" },
      { id: "p1", category: "places", subcategory: "cities" },
      { id: "p2", category: "places", subcategory: "cities" }
    ])
    // Always the column holding "people", then "artists".
    let position = testing(begin(tree, random))
    expect(position.stage).toBe("category")
    expect([...position.candidates].sort()).toEqual(["people", "places"])
    position = testing(choose(tree, random, position, position.columnA.includes("people") ? "A" : "B"))
    expect(position).toMatchObject({ stage: "subcategory", category: "people", subcategory: null })
    expect([...position.candidates].sort()).toEqual(["artists", "authors"])
    position = testing(choose(tree, random, position, position.columnA.includes("artists") ? "A" : "B"))
    expect(position).toMatchObject({ stage: "article", category: "people", subcategory: "artists" })
    expect([...position.candidates].sort()).toEqual(["a1", "a2"])
    const done = choose(tree, random, position, position.columnA.includes("a2") ? "A" : "B")
    expect(done).toEqual({ _tag: "Done", category: "people", subcategory: "artists", article: "a2" })
  })

  it("skips a stage with one option", () => {
    // One category: straight to its subcategories.
    const oneCategory = buildTree([
      { id: "x", category: "people", subcategory: "artists" },
      { id: "y", category: "people", subcategory: "authors" }
    ])
    expect(testing(begin(oneCategory, random))).toMatchObject({ stage: "subcategory", category: "people" })
    // One category with one subcategory: straight to its articles.
    const oneSub = buildTree([
      { id: "x", category: "people", subcategory: "artists" },
      { id: "y", category: "people", subcategory: "artists" }
    ])
    expect(testing(begin(oneSub, random))).toMatchObject({ stage: "article", category: "people", subcategory: "artists" })
    // A category whose one subcategory holds one article: chosen, it's found.
    const tree = buildTree([
      { id: "lone", category: "lifeforms", subcategory: "microorganisms" },
      { id: "x", category: "people", subcategory: "artists" },
      { id: "y", category: "people", subcategory: "authors" }
    ])
    const start = testing(begin(tree, random))
    expect(choose(tree, random, start, start.columnA.includes("lifeforms") ? "A" : "B"))
      .toEqual({ _tag: "Done", category: "lifeforms", subcategory: "microorganisms", article: "lone" })
    // A single article in the whole tree: nothing to test.
    expect(begin(buildTree([{ id: "x", category: "c", subcategory: "s" }]), random)?._tag).toBe("Done")
  })

  it("navigates the catalog's written articles only, narrowing every step", () => {
    const tree = articleTree()
    const withArticles = new Set(topics.filter((t) => hasArticle(t.id)).map((t) => t.category))
    let position = testing(begin(tree, random))
    expect(new Set(position.candidates)).toEqual(withArticles)
    for (let steps = 0; steps < 40; steps++) {
      const column = random(2) === 0 ? "A" : "B"
      const kept = column === "A" ? position.columnA : position.columnB
      const next = choose(tree, random, position, column)
      if (next?._tag === "Done") {
        const topic = topics.find((t) => t.id === next.article)!
        expect(hasArticle(topic.id)).toBe(true)
        expect(topic).toMatchObject({ category: next.category, subcategory: next.subcategory })
        return
      }
      const after = testing(next)
      // The same stage keeps only the kept column; a new stage starts below the choice.
      if (after.stage === position.stage) expect([...after.candidates].sort()).toEqual([...kept].sort())
      position = after
    }
    throw new Error("the run never found an article")
  })
})

// ---- Over HTTP ----

const api = await makeTestApi({ statements: true })
afterAll(() => api.dispose())

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `198.51.100.${ip++ % 250}-${ip}` })
const withCookie = (cookie?: string) => (cookie === undefined ? {} : { cookie })
const open = (body: unknown, cookie?: string) => api.send("POST", "/api/navigation-runs", body, { ...fresh(), ...withCookie(cookie) })
const picture = (id: string, step: number, column: string, cookie?: string) =>
  api.call(`/api/navigation-runs/${id}/column?step=${step}&column=${column}`, { headers: withCookie(cookie) })
const answer = (id: string, step: number, strong: boolean, cookie?: string) =>
  api.send("POST", `/api/navigation-runs/${id}/answer`, { step, strong }, withCookie(cookie))

interface RunRow {
  session_id: string
  issue: string
  stage: string
  category: string | null
  subcategory: string | null
  candidates: string
  column_a: string
  column_b: string
  step: number
  result_ref: string | null
  touched_at: string
  kept: number
}
const runRow = (id: string) => api.db.prepare("SELECT * FROM navigation_runs WHERE id = ?").bind(id).first<RunRow>()

// Every name a ref can go by: the ref itself and, for a category,
// subcategory or topic, its name.
const namesOf = (stage: string, ref: string): Array<string> => {
  if (stage === "category") return [ref, categories.find((c) => c.slug === ref)!.name]
  if (stage === "subcategory") {
    return [ref, ...categories.flatMap((c) => c.subcategories.filter((s) => s.slug === ref).map((s) => s.label))]
  }
  return [ref, topics.find((t) => t.id === ref)!.title]
}

// Runs a navigation to the end, checking at every step that each response
// carries only what it should: the id, the step and two envelopes of the
// fixed size. Returns every response body and every candidate's names.
const navigate = async (issue: string, cookie?: string, choice: (step: number) => boolean = () => random(2) === 0) => {
  const opened = await open({ issue }, cookie)
  expect(opened.status).toBe(200)
  const openedText = await opened.text()
  const id = (JSON.parse(openedText) as { id: string }).id
  expect(Object.keys(JSON.parse(openedText))).toEqual(["id"])
  const bodies: Array<string> = [openedText]
  const pictures: Array<Uint8Array> = []
  const names = new Set<string>()
  for (let step = 0; step < 40; step++) {
    const row = (await runRow(id))!
    for (const ref of [...JSON.parse(row.column_a), ...JSON.parse(row.column_b)] as Array<string>) {
      for (const name of namesOf(row.stage, ref)) names.add(name)
    }
    for (const column of ["A", "B"]) {
      const res = await picture(id, step, column, cookie)
      expect(res.status).toBe(200)
      expect(res.headers.get("content-type")).toBe("image/png")
      pictures.push(new Uint8Array(await res.arrayBuffer()))
    }
    const res = await answer(id, step, choice(step), cookie)
    expect(res.status).toBe(200)
    const text = await res.text()
    bodies.push(text)
    const body = JSON.parse(text) as { _tag: string }
    if (body._tag === "Found") return { id, bodies, pictures, names, found: body as unknown as { article: { id: string; title: string } } }
    // Before the end, a step and nothing else.
    expect(body).toEqual({ _tag: "Next", step: step + 1 })
  }
  throw new Error("the run never found an article")
}

describe("a navigation run over HTTP", () => {
  it("runs to one article, then names it, with nothing of any candidate before", async () => {
    const run = await navigate("Finding more patience with my family")
    // Every picture is the envelope, at its one fixed size.
    for (const png of run.pictures) expect(png.length).toBe(ENVELOPE_BYTES)
    const before = run.bodies.slice(0, -1).join("\n")
    const pictureText = run.pictures.map((png) => new TextDecoder("latin1").decode(png)).join("\n")
    for (const name of run.names) {
      expect(before).not.toContain(name)
      if (name.length >= 6) expect(pictureText).not.toContain(name)
    }
    const row = (await runRow(run.id))!
    expect(row).toMatchObject({ stage: "done", result_ref: run.found.article.id })
    const topic = topics.find((t) => t.id === run.found.article.id)!
    expect(run.found.article).toEqual({ id: topic.id, title: topic.title })
    expect(hasArticle(topic.id)).toBe(true)
    expect(topic).toMatchObject({ category: row.category, subcategory: row.subcategory })
    // Finished: its pictures and answers are gone, and its session has ended.
    const last = run.bodies.length - 1
    expect((await picture(run.id, last, "A")).status).toBe(404)
    expect((await answer(run.id, last, true)).status).toBe(404)
    const session = await api.db.prepare("SELECT mode, ended_at FROM calibration_sessions WHERE id = ?").bind(row.session_id)
      .first<{ mode: string; ended_at: string | null }>()
    expect(session?.mode).toBe("navigation")
    expect(session?.ended_at).not.toBeNull()
  })

  it("keeps column A on Strong and column B on Weak", async () => {
    for (const strong of [true, false]) {
      const id = (await (await open({ issue: "Which way" })).json() as { id: string }).id
      const before = (await runRow(id))!
      const kept = JSON.parse(strong ? before.column_a : before.column_b) as Array<string>
      expect((await answer(id, 0, strong)).status).toBe(200)
      const after = (await runRow(id))!
      if (after.stage === "category") expect(JSON.parse(after.candidates).sort()).toEqual([...kept].sort())
      else expect(kept).toEqual([after.category])
    }
  })

  it("seals a digest of each column in version B, never its names", async () => {
    const id = (await (await open({ issue: "Sealed" })).json() as { id: string }).id
    const row = (await runRow(id))!
    await api.db.prepare("UPDATE calibration_sessions SET envelope_version = 'B' WHERE id = ?").bind(row.session_id).run()
    const key = Uint8Array.from(atob(DEV_ENVELOPE_KEY), (c) => c.charCodeAt(0))
    for (const column of ["A", "B"]) {
      const png = new Uint8Array(await (await picture(id, 0, column)).arrayBuffer())
      expect(png.length).toBe(ENVELOPE_BYTES)
      const words = await unseal(sealOf(png)!, key, `navigation:${id}:${column}`, 0)
      expect(words).toMatch(new RegExp(`^Navigation column ${column}: [0-9a-f]{64}$`))
      // The same picture however often it's asked for.
      expect(new Uint8Array(await (await picture(id, 0, column)).arrayBuffer())).toEqual(png)
    }
  })

  it("can't be steered: the run takes only the issue, and nothing names a candidate", async () => {
    // Extra fields naming a category, columns or an article are ignored.
    const people = topics.find((t) => t.category === "people" && hasArticle(t.id))!
    const res = await open({ issue: "Steer me", category: "people", candidates: [people.id], column_a: [people.id], result_ref: people.id })
    expect(res.status).toBe(200)
    const id = (await res.json() as { id: string }).id
    const row = (await runRow(id))!
    expect(row.stage).toBe("category")
    expect(JSON.parse(row.candidates).sort()).toEqual([...articleTree().keys()].sort())
    // Only A or B, at the current step.
    expect((await picture(id, 0, "C")).status).toBe(400)
    expect((await picture(id, 1, "A")).status).toBe(404)
    expect((await answer(id, 1, true)).status).toBe(404)
    // Answers come from the site itself.
    const foreign = await api.call(`/api/navigation-runs/${id}/answer`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://elsewhere.example" },
      body: JSON.stringify({ step: 0, strong: true })
    })
    expect(foreign.status).toBe(403)
    // Two answers to one step: only one counts.
    const both = await Promise.all([answer(id, 0, true), answer(id, 0, false)])
    expect(both.map((r) => r.status).sort()).toEqual([200, 404])
    expect((await runRow(id))!.step).toBe(1)
  })

  it("answers a resent answer again, for a response that was lost, without counting it twice", async () => {
    const id = (await (await open({ issue: "Lost on the way" })).json() as { id: string }).id
    const first = await (await answer(id, 0, true)).json()
    expect(first).toEqual({ _tag: "Next", step: 1 })
    const kept = (await runRow(id))!
    // The same answer again: the same result, and the run hasn't moved.
    expect(await (await answer(id, 0, true)).json()).toEqual(first)
    expect(await runRow(id)).toEqual(kept)
    // A different answer to that step doesn't count.
    expect((await answer(id, 0, false)).status).toBe(404)
    expect(await runRow(id)).toEqual(kept)
    // Only the step just answered: once the run moves on, it's gone.
    expect((await answer(id, 1, false)).status).toBe(200)
    expect((await answer(id, 0, true)).status).toBe(404)
    // The last answer, resent, names the same article again.
    for (let step = 2; step < 40; step++) {
      const res = await answer(id, step, true)
      const body = await res.json() as { _tag: string }
      if (body._tag === "Found") {
        expect(await (await answer(id, step, true)).json()).toEqual(body)
        expect((await answer(id, step, false)).status).toBe(404)
        return
      }
    }
    throw new Error("the run never found an article")
  })

  it("opens only from the site itself", async () => {
    const foreign = await api.call("/api/navigation-runs", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://elsewhere.example", ...fresh() },
      body: JSON.stringify({ issue: "From elsewhere" })
    })
    expect(foreign.status).toBe(403)
    expect(await foreign.text()).not.toContain("elsewhere.example")
  })

  it("shares the hourly limit on starting sessions from one IP", async () => {
    const sameIp = { "cf-connecting-ip": "192.0.2.77" }
    // Practice, which anyone may start signed out, counts the same.
    const settings = { kind: "practice", mode: "calibration", precision: 100, itemCount: 1, reveal: "each" }
    for (let i = 0; i < SESSIONS_PER_IP_HOUR - 1; i++) {
      expect((await api.send("POST", "/api/calibration-sessions", settings, sameIp)).status).toBe(200)
    }
    expect((await api.send("POST", "/api/navigation-runs", { issue: "The last start" }, sameIp)).status).toBe(200)
    expect((await api.send("POST", "/api/navigation-runs", { issue: "One too many" }, sameIp)).status).toBe(429)
    expect((await api.send("POST", "/api/calibration-sessions", settings, sameIp)).status).toBe(429)
  })

  it("asks for an issue of a sensible length", async () => {
    expect((await open({ issue: "   " })).status).toBe(400)
    expect((await open({ issue: "x".repeat(MAX_ISSUE_LENGTH + 1) })).status).toBe(400)
    expect((await open({})).status).toBe(400)
    expect((await open({ issue: ` ${"x".repeat(MAX_ISSUE_LENGTH)} ` })).status).toBe(200)
  })
})

describe("the issue stays private", () => {
  it("is never sent back, is kept only with the run, and joins no shared data", async () => {
    const ada = await api.signIn("ada@navigation.example")
    const issue = "A private worry about my sister 7f3e"
    const readingsBefore = await api.db.prepare("SELECT COUNT(*) AS n FROM readings").first<{ n: number }>()
    const statsBefore = await api.db.prepare("SELECT COUNT(*) AS n FROM item_stats").first<{ n: number }>()
    const run = await navigate(issue, ada)
    const responses = [
      ...run.bodies,
      await (await api.call("/api/readings/mine", { headers: { cookie: ada } })).text(),
      await (await api.call(`/api/calibration-stats/topic/${encodeURIComponent(run.found.article.id)}`)).text()
    ]
    for (const body of responses) expect(body).not.toContain("sister")
    for (const png of run.pictures) expect(new TextDecoder("latin1").decode(png)).not.toContain("sister")
    // Kept only with the run (keeping runs is on by default), and never
    // anywhere else: no readings, no item stats.
    expect((await runRow(run.id))!.issue).toBe(issue)
    expect(await api.db.prepare("SELECT COUNT(*) AS n FROM readings").first<{ n: number }>()).toEqual(readingsBefore)
    expect(await api.db.prepare("SELECT COUNT(*) AS n FROM item_stats").first<{ n: number }>()).toEqual(statsBefore)
    // Nor is it on the tester's dashboard: navigation makes no readings.
    const mine = JSON.parse(responses.at(-2)!) as { real: { total: number }; practice: { total: number } }
    expect(mine.real.total + mine.practice.total).toBe(0)
  })

  it("is stored with the run, trimmed, while it runs", async () => {
    const id = (await (await open({ issue: "  Held in mind  " })).json() as { id: string }).id
    expect((await runRow(id))!.issue).toBe("Held in mind")
  })

  it("belongs to its tester: no one else can see or answer a signed-in tester's run", async () => {
    const ada = await api.signIn("ada2@navigation.example")
    const bea = await api.signIn("bea@navigation.example")
    const id = (await (await open({ issue: "Mine alone" }, ada)).json() as { id: string }).id
    for (const other of [bea, undefined]) {
      expect((await picture(id, 0, "A", other)).status).toBe(404)
      expect((await answer(id, 0, true, other)).status).toBe(404)
    }
    expect((await picture(id, 0, "A", ada)).status).toBe(200)
    expect((await answer(id, 0, true, ada)).status).toBe(200)
  })

  it("an anonymous run belongs to whoever holds its id", async () => {
    const id = (await (await open({ issue: "Anonymous" })).json() as { id: string }).id
    const row = (await runRow(id))!
    const session = await api.db.prepare("SELECT user_id, signed_in FROM calibration_sessions WHERE id = ?").bind(row.session_id)
      .first<{ user_id: string | null; signed_in: number }>()
    expect(session).toEqual({ user_id: null, signed_in: 0 })
    expect((await answer(id, 0, false)).status).toBe(200)
  })
})

// Matt's decisions of 2026-12-12 and 2026-12-13: keeping past navigation
// runs is the member's choice, on by default.
describe("keeping past navigation runs", () => {
  const keep = (cookie: string, on: boolean) => api.send("PUT", "/api/account/navigation-runs-choice", { keep: on }, { cookie })
  const pastRuns = async (cookie: string) =>
    (await (await api.call("/api/account/navigation-runs", { headers: { cookie } })).json() as {
      runs: Array<{ id: string; issue: string; article: { id: string; title: string }; finishedAt: string }>
    }).runs
  const forget = (cookie: string | undefined, id: string, origin?: string) =>
    api.call(`/api/account/navigation-runs/${id}`, {
      method: "DELETE",
      headers: { origin: origin ?? api.env.origin ?? "", ...withCookie(cookie) }
    })
  const end = (id: string, cookie?: string) => api.send("POST", `/api/navigation-runs/${id}/end`, {}, withCookie(cookie))
  const sessionOf = async (id: string) =>
    (await api.db.prepare("SELECT s.ended_at FROM calibration_sessions s JOIN navigation_runs n ON n.session_id = s.id WHERE n.id = ?")
      .bind(id).first<{ ended_at: string | null }>())!

  it("is on by default: a member's finished run keeps its issue and is listed on their dashboard", async () => {
    const cleo = await api.signIn("cleo@navigation.example")
    expect(await (await api.call("/api/account/navigation-runs-choice", { headers: { cookie: cleo } })).json()).toEqual({ keep: true })
    const run = await navigate("On by default", cleo)
    expect((run.found as unknown as { issueKept: boolean }).issueKept).toBe(true)
    expect((await runRow(run.id))!).toMatchObject({ issue: "On by default", result_ref: run.found.article.id })
    expect((await pastRuns(cleo)).map((r) => [r.id, r.issue])).toEqual([[run.id, "On by default"]])
  })

  it("off, the issue is deleted as the run finishes, and the dashboard lists nothing", async () => {
    const cleo = await api.signIn("cleo-off@navigation.example")
    await keep(cleo, false)
    const run = await navigate("Off", cleo)
    expect((run.found as unknown as { issueKept: boolean }).issueKept).toBe(false)
    expect((await runRow(run.id))!).toMatchObject({ issue: "", result_ref: run.found.article.id })
    expect(await pastRuns(cleo)).toEqual([])
  })

  it("signed out, the issue is always deleted at the end: there's no dashboard to keep it on", async () => {
    const run = await navigate("Signed out")
    expect((run.found as unknown as { issueKept: boolean }).issueKept).toBe(false)
    expect((await runRow(run.id))!.issue).toBe("")
  })

  it("when on, lists the member's finished runs (issue, article, date) to them alone, each deletable", async () => {
    const dana = await api.signIn("dana@navigation.example")
    const eve = await api.signIn("eve@navigation.example")
    expect(await (await keep(dana, true)).json()).toEqual({ keep: true })
    const first = await navigate("Dana's first issue", dana)
    const second = await navigate("Dana's second issue", dana, () => true)
    expect((second.found as unknown as { issueKept: boolean }).issueKept).toBe(true)
    // Resent, the last answer says the same.
    const last = second.bodies.length - 2
    expect(await (await answer(second.id, last, true, dana)).text()).toBe(second.bodies.at(-1))
    const listed = await pastRuns(dana)
    expect(listed.map((r) => [r.id, r.issue, r.article])).toEqual([
      [second.id, "Dana's second issue", second.found.article],
      [first.id, "Dana's first issue", first.found.article]
    ])
    for (const r of listed) expect(r.finishedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    // A run under way isn't listed.
    const running = (await (await open({ issue: "Dana, still running" }, dana)).json() as { id: string }).id
    expect((await pastRuns(dana)).map((r) => r.id)).not.toContain(running)
    // No one else sees them, or can delete one.
    expect(await pastRuns(eve)).toEqual([])
    expect((await forget(eve, first.id)).status).toBe(404)
    expect((await forget(undefined, first.id)).status).toBe(401)
    expect((await forget(dana, first.id, "https://elsewhere.example")).status).toBe(403)
    expect((await runRow(first.id))!.issue).toBe("Dana's first issue")
    // Deleting one deletes the whole run (Matt, 2026-12-13), with its
    // session; it leaves the list.
    const firstSession = (await runRow(first.id))!.session_id
    const after = await (await forget(dana, first.id)).json() as { runs: Array<{ id: string }> }
    expect(after.runs.map((r) => r.id)).toEqual([second.id])
    expect(await runRow(first.id)).toBeNull()
    expect(await api.db.prepare("SELECT id FROM calibration_sessions WHERE id = ?").bind(firstSession).first()).toBeNull()
    // Gone, it reads like any id: unknown, another's, or under way.
    const notFound = async (id: string) => {
      const res = await forget(dana, id)
      return [res.status, await res.text()]
    }
    const answerFor = await notFound("no-such-run")
    expect(answerFor[0]).toBe(404)
    for (const id of [first.id, running, firstSession]) expect(await notFound(id)).toEqual(answerFor)
    const eves = await navigate("Eve's own issue", eve)
    expect(await notFound(eves.id)).toEqual(answerFor)
    expect((await runRow(eves.id))!.issue).toBe("Eve's own issue")
    // A run under way can't be deleted from here (it isn't listed).
    expect((await runRow(running))!.issue).toBe("Dana, still running")
    // The resent last answer of a deleted run finds nothing.
    await forget(dana, second.id)
    expect((await answer(second.id, last, true, dana)).status).toBe(404)
    expect(await runRow(second.id)).toBeNull()
  })

  it("deleting a run the sweep deletes at the same moment answers not found, and leaves nothing", async () => {
    const jo = await api.signIn("jo@navigation.example")
    await keep(jo, false)
    const run = await navigate("Jo's run", jo)
    const sessionId = (await runRow(run.id))!.session_id
    await keep(jo, true)
    // Between the lookup and the DELETE, another request deletes the run
    // (here, the same deletion sent twice).
    const first = api.db.prepare.bind(api.db)
    let fired = false
    api.db.prepare = ((sql: string) => {
      const statement = first(sql)
      if (!/WHERE n\.id = \? AND n\.result_ref IS NOT NULL AND s\.user_id = \?/.test(sql)) return statement
      const wrap = (bound: D1PreparedStatement): D1PreparedStatement =>
        Object.assign(Object.create(bound), {
          bind: (...values: Array<unknown>) => wrap(bound.bind(...values)),
          first: async () => {
            const found = await bound.first()
            if (!fired) {
              fired = true
              expect((await forget(jo, run.id)).status).toBe(200)
            }
            return found
          }
        }) as D1PreparedStatement
      return wrap(statement)
    }) as typeof api.db.prepare
    try {
      expect((await forget(jo, run.id)).status).toBe(404)
    } finally {
      api.db.prepare = first
    }
    expect(fired).toBe(true)
    expect(await runRow(run.id)).toBeNull()
    expect(await api.db.prepare("SELECT id FROM calibration_sessions WHERE id = ?").bind(sessionId).first()).toBeNull()
  })

  it("turning it off deletes the issues of finished runs; a run under way loses its issue when it finishes", async () => {
    const finn = await api.signIn("finn@navigation.example")
    await keep(finn, true)
    const done = await navigate("Finn's finished issue", finn)
    const running = (await (await open({ issue: "Finn, under way" }, finn)).json() as { id: string }).id
    expect(await (await keep(finn, false)).json()).toEqual({ keep: false })
    expect((await runRow(done.id))!.issue).toBe("")
    expect(await pastRuns(finn)).toEqual([])
    expect((await runRow(running))!.issue).toBe("Finn, under way")
    for (let step = 0; step < 40; step++) {
      const body = await (await answer(running, step, true, finn)).json() as { _tag: string; issueKept?: boolean }
      if (body._tag === "Found") {
        expect(body.issueKept).toBe(false)
        break
      }
    }
    expect((await runRow(running))!.issue).toBe("")
  })

  // Runs a kept run to its end and, as the last answer is handled, turns
  // the setting off just before the statement that `when` matches
  // runs. However the two requests interleave, the issue must not stay.
  const raceTurningOff = async (email: string, when: RegExp) => {
    const cookie = await api.signIn(email)
    await keep(cookie, true)
    const id = (await (await open({ issue: `${email} races` }, cookie)).json() as { id: string }).id
    // Both statements run only as a run finishes.
    const prepare = api.db.prepare.bind(api.db)
    let fired = false
    api.db.prepare = ((sql: string) => {
      const statement = prepare(sql)
      if (!when.test(sql)) return statement
      const wrap = (bound: D1PreparedStatement): D1PreparedStatement =>
        Object.assign(Object.create(bound), {
          bind: (...values: Array<unknown>) => wrap(bound.bind(...values)),
          run: async () => {
            if (!fired) {
              fired = true
              expect(await (await keep(cookie, false)).json()).toEqual({ keep: false })
            }
            return bound.run()
          }
        }) as D1PreparedStatement
      return wrap(statement)
    }) as typeof api.db.prepare
    try {
      for (let step = 0; step < 40; step++) {
        const body = await (await answer(id, step, true, cookie)).json() as { _tag: string; issueKept: boolean }
        if (body._tag !== "Found") continue
        expect(fired).toBe(true)
        return { id, body, cookie }
      }
    } finally {
      api.db.prepare = prepare
    }
    throw new Error("the run never reached its last step")
  }

  it("turning it off while the last answer is on its way, before the run is claimed, deletes the issue", async () => {
    const { body, cookie, id } = await raceTurningOff("race-before@navigation.example", /SET stage = 'done'/)
    expect(body.issueKept).toBe(false)
    expect((await runRow(id))!.issue).toBe("")
    expect(await pastRuns(cookie)).toEqual([])
  })

  it("turning it off just after the run is claimed, before its session ends, deletes the issue", async () => {
    const { body, cookie, id } = await raceTurningOff("race-after@navigation.example", /UPDATE calibration_sessions SET ended_at = COALESCE/)
    expect(body.issueKept).toBe(false)
    expect((await runRow(id))!.issue).toBe("")
    expect(await pastRuns(cookie)).toEqual([])
  })

  it("ending a run before it finishes deletes its issue, kept or not; no one else can end it", async () => {
    const gus = await api.signIn("gus@navigation.example")
    const hal = await api.signIn("hal@navigation.example")
    await keep(gus, true)
    const id = (await (await open({ issue: "Gus starts again" }, gus)).json() as { id: string }).id
    // Others: the same empty answer, and nothing changes.
    for (const other of [hal, undefined]) {
      const res = await end(id, other)
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({})
    }
    expect((await runRow(id))!.issue).toBe("Gus starts again")
    expect((await sessionOf(id)).ended_at).toBeNull()
    expect((await end("no-such-run", gus)).status).toBe(200)
    const foreign = await api.call(`/api/navigation-runs/${id}/end`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://elsewhere.example", cookie: gus },
      body: "{}"
    })
    expect(foreign.status).toBe(403)
    expect(await (await end(id, gus)).json()).toEqual({})
    expect((await runRow(id))!.issue).toBe("")
    expect((await sessionOf(id)).ended_at).not.toBeNull()
    expect((await answer(id, 0, true, gus)).status).toBe(404)
    // Ending a finished, kept run changes nothing.
    const kept = await navigate("Gus keeps this", gus)
    await end(kept.id, gus)
    expect((await runRow(kept.id))!.issue).toBe("Gus keeps this")
  })

  it("makes no readings and feeds no stats, kept or not", async () => {
    const ivy = await api.signIn("ivy@navigation.example")
    await keep(ivy, true)
    const readings = await api.db.prepare("SELECT COUNT(*) AS n FROM readings").first<{ n: number }>()
    const stats = await api.db.prepare("SELECT COUNT(*) AS n FROM item_stats").first<{ n: number }>()
    await navigate("Ivy's kept issue", ivy)
    expect(await api.db.prepare("SELECT COUNT(*) AS n FROM readings").first<{ n: number }>()).toEqual(readings)
    expect(await api.db.prepare("SELECT COUNT(*) AS n FROM item_stats").first<{ n: number }>()).toEqual(stats)
    const mine = await (await api.call("/api/readings/mine", { headers: { cookie: ivy } })).json() as { real: { total: number } }
    expect(mine.real.total).toBe(0)
  })
})

// Matt's answer of 2026-12-13: no scheduled job. As each run opens, runs
// untouched for over a day are deleted whole when they're signed out or
// their member doesn't keep runs; a keeping member's runs stay, and one
// left unfinished is ended and loses its issue.
describe("cleaning up runs as a new one opens", () => {
  const keep = (cookie: string, on: boolean) => api.send("PUT", "/api/account/navigation-runs-choice", { keep: on }, { cookie })
  const sessionOfRun = async (id: string) =>
    (await api.db.prepare("SELECT session_id FROM navigation_runs WHERE id = ?").bind(id).first<{ session_id: string }>())?.session_id
  const sessionRow = (sessionId: string) =>
    api.db.prepare("SELECT ended_at FROM calibration_sessions WHERE id = ?").bind(sessionId).first<{ ended_at: string | null }>()
  const longAgo = () => new Date(Date.now() - ABANDONED_AFTER_MS - 60_000).toISOString()
  // The run had its last activity, and its session opened, over a day ago.
  const age = async (id: string) => {
    const old = longAgo()
    await api.db.prepare("UPDATE navigation_runs SET touched_at = ? WHERE id = ?").bind(old, id).run()
    await api.db.prepare("UPDATE calibration_sessions SET created_at = ? WHERE id = (SELECT session_id FROM navigation_runs WHERE id = ?)")
      .bind(old, id).run()
  }
  const opened = async (issue: string, cookie?: string) =>
    (await (await open({ issue }, cookie)).json() as { id: string }).id
  const sweep = () => opened("Opening one sweeps")
  // One member who keeps runs, shared by the race tests (sign-in links are
  // limited per IP address an hour).
  let sharedKeeper: string | undefined
  const keeperCookie = async () => sharedKeeper ??= await api.signIn("sweep-shared@navigation.example")
  const counts = async () => ({
    readings: (await api.db.prepare("SELECT COUNT(*) AS n FROM readings").first<{ n: number }>())!.n,
    stats: (await api.db.prepare("SELECT COUNT(*) AS n FROM item_stats").first<{ n: number }>())!.n
  })

  it("records each run's last activity as it opens, is answered, finishes and ends", async () => {
    const touched = async (id: string) =>
      (await api.db.prepare("SELECT touched_at FROM navigation_runs WHERE id = ?").bind(id).first<{ touched_at: string }>())!.touched_at
    const id = await opened("Touched")
    const first = await touched(id)
    expect(first).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    await age(id)
    expect((await answer(id, 0, true)).status).toBe(200)
    expect(await touched(id) > longAgo()).toBe(true)
    await age(id)
    expect((await api.send("POST", `/api/navigation-runs/${id}/end`, {}, {})).status).toBe(200)
    expect(await touched(id) > longAgo()).toBe(true)
    const done = await navigate("Touched to the end")
    const row = (await api.db.prepare("SELECT touched_at, finished_at FROM navigation_runs WHERE id = ?").bind(done.id)
      .first<{ touched_at: string; finished_at: string }>())!
    expect(row.touched_at).toBe(row.finished_at)
  })

  it("deletes whole the runs a day untouched of signed-out testers and of members who don't keep them, with their sessions", async () => {
    const off = await api.signIn("sweep-off@navigation.example")
    await keep(off, false)
    const before = await counts()
    const signedOutDone = (await navigate("Signed out, finished")).id
    const signedOutRunning = await opened("Signed out, left")
    const offDone = (await navigate("Off, finished", off)).id
    const offRunning = await opened("Off, left", off)
    const fresh = await opened("Signed out, still fresh")
    const gone = [signedOutDone, signedOutRunning, offDone, offRunning]
    const sessions = await Promise.all(gone.map(sessionOfRun))
    for (const id of gone) await age(id)
    await sweep()
    for (const id of gone) expect(await runRow(id)).toBeNull()
    for (const sessionId of sessions) expect(await sessionRow(sessionId!)).toBeNull()
    // Deleted, not unlinked: nothing of the run is left to anyone.
    expect(await (await api.call("/api/account/navigation-runs", { headers: { cookie: off } })).json()).toEqual({ runs: [] })
    expect((await answer(signedOutRunning, 0, true)).status).toBe(404)
    // A run touched within the day stays, issue and all.
    expect((await runRow(fresh))!.issue).toBe("Signed out, still fresh")
    // Runs make no readings, so none went with them.
    expect(await counts()).toEqual(before)
  })

  it("spares a run answered within the day, however long ago it opened", async () => {
    const id = await opened("Slow and steady")
    await age(id)
    expect((await answer(id, 0, true)).status).toBe(200)
    await sweep()
    expect((await runRow(id))!.issue).toBe("Slow and steady")
    expect((await answer(id, 1, true)).status).toBe(200)
  })

  it("keeps the finished runs of members who keep them, and deletes whole an unfinished one, kept or not", async () => {
    const keeper = await api.signIn("sweep-keeper@navigation.example")
    const done = await navigate("Kept and finished", keeper)
    const left = await opened("Kept but left", keeper)
    const ended = await opened("Kept, started again", keeper)
    expect((await api.send("POST", `/api/navigation-runs/${ended}/end`, {}, { cookie: keeper })).status).toBe(200)
    const sessions = [await sessionOfRun(left), await sessionOfRun(ended)]
    await age(done.id)
    await age(left)
    await age(ended)
    await sweep()
    expect((await runRow(done.id))!).toMatchObject({ issue: "Kept and finished", kept: 1 })
    // Matt, 2026-12-13: abandoned partway, it goes whole, session and all.
    expect(await runRow(left)).toBeNull()
    expect(await runRow(ended)).toBeNull()
    for (const sessionId of sessions) expect(await sessionRow(sessionId!)).toBeNull()
    expect((await answer(left, 0, true, keeper)).status).toBe(404)
    expect(await runRow(left)).toBeNull()
    const listed = await (await api.call("/api/account/navigation-runs", { headers: { cookie: keeper } })).json() as { runs: Array<{ id: string }> }
    expect(listed.runs.map((r) => r.id)).toEqual([done.id])
    // Turning keeping off hands their runs back to the sweep, which deletes
    // them whole once they're a day untouched.
    await keep(keeper, false)
    expect((await runRow(done.id))!).toMatchObject({ issue: "", kept: 0 })
    await sweep()
    expect(await runRow(done.id)).toBeNull()
  })

  it("never marks an unfinished run kept, so the flag can't hide one the batch didn't reach", async () => {
    await keeperCookie()
    const user = (await api.db.prepare("SELECT id FROM users WHERE email = ?").bind("sweep-shared@navigation.example").first<{ id: string }>())!.id
    const old = longAgo()
    await api.db.batch(Array.from({ length: SWEEP_BATCH + 5 }, (_, i) => [
      api.db.prepare(
        `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal, created_at)
         VALUES (?, ?, 1, 'real', 'navigation', 0, 1, 1, 'each', ?)`
      ).bind(`flag-session-${i}`, user, old),
      api.db.prepare(
        `INSERT INTO navigation_runs (id, session_id, issue, stage, candidates, column_a, column_b, step, created_at, touched_at)
         VALUES (?, ?, 'Left partway', 'category', '[]', '[]', '[]', 1, ?, ?)`
      ).bind(`flag-run-${i}`, `flag-session-${i}`, old, old)
    ]).flat())
    const left = async (where: string) =>
      (await api.db.prepare(`SELECT COUNT(*) AS n FROM navigation_runs WHERE id LIKE 'flag-run-%' ${where}`).first<{ n: number }>())!.n
    await sweep()
    // The batch took at most SWEEP_BATCH; the rest are ended and blanked,
    // never marked, and the next sweeps take them.
    expect(await left("")).toBeGreaterThanOrEqual(5)
    expect(await left("AND (kept = 1 OR issue != '')")).toBe(0)
    await sweep()
    await sweep()
    expect(await left("")).toBe(0)
    expect((await api.db.prepare("SELECT COUNT(*) AS n FROM calibration_sessions WHERE id LIKE 'flag-session-%'").first<{ n: number }>())!.n)
      .toBe(0)
  })

  // Runs `action` as the sweep's DELETE is about to run: after it has read
  // that the run of this session is to be deleted, before it deletes it.
  const beforeSweepDeletes = async (sessionId: string | undefined, action: () => Promise<void>) => {
    expect(sessionId).toBeDefined()
    const batch = api.db.batch.bind(api.db)
    let fired = false
    api.db.batch = (async (statements: Array<D1PreparedStatement>) => {
      const deletes = statements.some((st) => {
        const { binds, sql } = st as unknown as { sql: string; binds: ReadonlyArray<unknown> }
        return /DELETE FROM navigation_runs WHERE session_id IN/.test(sql) && binds.includes(sessionId)
      })
      if (!fired && deletes) {
        fired = true
        await action()
      }
      return batch(statements)
    }) as typeof api.db.batch
    try {
      await sweep()
    } finally {
      api.db.batch = batch
    }
    expect(fired).toBe(true)
  }

  it("spares an unfinished kept run answered just as the sweep deletes, and its session", async () => {
    const keeper = await keeperCookie()
    const id = await opened("Answered in the nick of time", keeper)
    await age(id)
    await beforeSweepDeletes(await sessionOfRun(id), async () => {
      expect((await answer(id, 0, true, keeper)).status).toBe(200)
    })
    expect((await runRow(id))!).toMatchObject({ issue: "Answered in the nick of time", step: 1, kept: 0 })
    expect((await sessionRow((await sessionOfRun(id))!))!.ended_at).toBeNull()
    expect((await answer(id, 1, true, keeper)).status).toBe(200)
  })

  it("an answer arriving just after the sweep deleted the run finds nothing, and brings nothing back", async () => {
    const keeper = await keeperCookie()
    const id = await opened("Answered too late", keeper)
    const sessionId = (await sessionOfRun(id))!
    await age(id)
    await sweep()
    expect(await runRow(id)).toBeNull()
    for (const res of [await answer(id, 0, true, keeper), await picture(id, 0, "A", keeper)]) expect(res.status).toBe(404)
    expect((await api.send("POST", `/api/navigation-runs/${id}/end`, {}, { cookie: keeper })).status).toBe(200)
    expect(await runRow(id)).toBeNull()
    expect(await sessionRow(sessionId)).toBeNull()
  })

  it("spares a run finished just as the sweep deletes, kept by its member", async () => {
    const keeper = await keeperCookie()
    const id = await opened("Finished in the nick of time", keeper)
    await age(id)
    let found: { _tag: string; issueKept?: boolean } | null = null
    await beforeSweepDeletes(await sessionOfRun(id), async () => {
      for (let step = 0; step < 40 && found === null; step++) {
        const body = await (await answer(id, step, true, keeper)).json() as { _tag: string; issueKept?: boolean }
        if (body._tag === "Found") found = body
      }
    })
    expect(found).toMatchObject({ _tag: "Found", issueKept: true })
    expect((await runRow(id))!).toMatchObject({ issue: "Finished in the nick of time", kept: 0 })
    expect((await runRow(id))!.result_ref).not.toBeNull()
  })

  it("deletes a run finished while keeping was off even once it's back on: it isn't listed, so it can't be removed", async () => {
    const late = await api.signIn("sweep-late@navigation.example")
    await keep(late, false)
    const done = await navigate("Finished while off", late)
    await keep(late, true)
    const listed = await navigate("Finished while on, then off and on", late)
    const kept = await navigate("Finished while on", late)
    for (const id of [done.id, listed.id, kept.id]) await age(id)
    await sweep()
    expect(await runRow(done.id)).toBeNull()
    for (const id of [listed.id, kept.id]) expect((await runRow(id))!).toMatchObject({ kept: 1 })
    // Turning keeping off then on again in the day: the issues went at
    // once, and the runs go after the day, as Settings says.
    await keep(late, false)
    await keep(late, true)
    await sweep()
    expect(await runRow(listed.id)).toBeNull()
    expect(await runRow(kept.id)).toBeNull()
    expect(await (await api.call("/api/account/navigation-runs", { headers: { cookie: late } })).json()).toEqual({ runs: [] })
  })

  it("reads the member's choice as it deletes: keeping turned on again in time keeps a listed run", async () => {
    const keeper = await keeperCookie()
    const user = (await api.db.prepare("SELECT id FROM users WHERE email = ?").bind("sweep-shared@navigation.example").first<{ id: string }>())!.id
    const setKeep = (on: boolean) =>
      api.db.prepare(
        `INSERT INTO profiles (user_id, keep_navigation_runs, updated_at) VALUES (?, ?, 'now')
         ON CONFLICT(user_id) DO UPDATE SET keep_navigation_runs = excluded.keep_navigation_runs`
      ).bind(user, on ? 1 : 0).run()
    const run = await navigate("Kept in the nick of time", keeper)
    await age(run.id)
    // The choice alone, as it reads for an instant while it's saved.
    await setKeep(false)
    try {
      await beforeSweepDeletes(await sessionOfRun(run.id), () => setKeep(true).then(() => undefined))
    } finally {
      await setKeep(true)
    }
    expect((await runRow(run.id))!).toMatchObject({ issue: "Kept in the nick of time", kept: 1 })
  })

  it("deletes at most a batch per run opened, so opening stays quick; the rest go at the next opens", async () => {
    const old = longAgo()
    const statements = Array.from({ length: SWEEP_BATCH + 7 }, (_, i) => [
      api.db.prepare(
        `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal, created_at, ended_at)
         VALUES (?, NULL, 0, 'real', 'navigation', 0, 1, 1, 'each', ?, ?)`
      ).bind(`bulk-session-${i}`, old, old),
      api.db.prepare(
        `INSERT INTO navigation_runs (id, session_id, issue, stage, candidates, column_a, column_b, step, result_ref, created_at, finished_at,
           touched_at)
         VALUES (?, ?, '', 'done', '[]', '[]', '[]', 3, 'sc-patience', ?, ?, ?)`
      ).bind(`bulk-run-${i}`, `bulk-session-${i}`, old, old, old)
    ]).flat()
    await api.db.batch(statements)
    const left = async () =>
      (await api.db.prepare("SELECT COUNT(*) AS n FROM navigation_runs WHERE id LIKE 'bulk-run-%'").first<{ n: number }>())!.n
    await sweep()
    expect(await left()).toBe(7)
    await sweep()
    expect(await left()).toBe(0)
    expect((await api.db.prepare("SELECT COUNT(*) AS n FROM calibration_sessions WHERE id LIKE 'bulk-session-%'").first<{ n: number }>())!.n)
      .toBe(0)
  })

  it("never deletes a calibration session a reading names", async () => {
    const id = await opened("Named by a reading")
    const sessionId = (await sessionOfRun(id))!
    await api.db.prepare(
      `INSERT INTO readings (id, user_id, precision, lo, hi, threshold, above, answered, created_at, item_kind, item_ref, signed_in, practice,
         session_id)
       VALUES ('sweep-reading', NULL, 50, 0, 1000, 200, 1, 0, '2026-01-01', 'topic', 'sc-x', 0, 0, ?)`
    ).bind(sessionId).run()
    await age(id)
    await sweep()
    expect(await runRow(id)).toBeNull()
    expect(await sessionRow(sessionId)).not.toBeNull()
  })

  it("never deletes a calibration session a thread names, by the sweep or from the dashboard", async () => {
    const keeper = await keeperCookie()
    const left = await opened("Named by a thread")
    const done = await navigate("Named by a thread, finished", keeper)
    const sessions = [(await sessionOfRun(left))!, (await sessionOfRun(done.id))!]
    for (const sessionId of sessions) {
      await api.db.prepare("UPDATE calibration_sessions SET thread_id = 'sweep-thread' WHERE id = ?").bind(sessionId).run()
    }
    await age(left)
    await sweep()
    const forgot = await api.call(`/api/account/navigation-runs/${done.id}`, {
      method: "DELETE",
      headers: { origin: api.env.origin ?? "", cookie: keeper }
    })
    expect(forgot.status).toBe(200)
    for (const id of [left, done.id]) expect(await runRow(id)).toBeNull()
    for (const sessionId of sessions) expect(await sessionRow(sessionId)).not.toBeNull()
  })
})
