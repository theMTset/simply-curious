// Step 8: description calibration. Topic editor edits are saved as proposed
// descriptions (sign-in needed), real sessions read descriptions that need
// readings first, an edit is approved by the default rule, description
// readings stay sealed like any item and stay out of the topic's own stats.
import { readFileSync } from "node:fs"
import { Effect } from "effect"
import { afterAll, beforeEach, describe, expect, it } from "vitest"
import type { Article } from "#domain/Article"
import { APPROVAL_READINGS, MAX_OPEN_PROPOSALS, type Proposal } from "#domain/Descriptions"
import { edit } from "#domain/editor"
import { sealOf } from "#domain/envelope"
import { findArticle, hasArticle } from "../catalog/articles.ts"
import { topics } from "../catalog/catalog.ts"
import { Env } from "../Env.ts"
import { makeTestApi } from "../testing.ts"
import { median, settle } from "./descriptions.ts"
import { DEV_ENVELOPE_KEY, unseal } from "./envelope.ts"

// Topics only: signed-in testers leave the members' pool (members.test.ts).
// Keep topic-specific draws deterministic when the migrations seed Opinion articles.
const api = await makeTestApi({ statements: true, memberPool: false, seed: "UPDATE opinion_articles SET calibrate = 0;" })
afterAll(() => api.dispose())

const withArticle = topics.filter((t) => hasArticle(t.id))
const [T1, T2, T3] = [withArticle[0]!, withArticle[1]!, withArticle[2]!]
const noArticle = topics.find((t) => !hasArticle(t.id))!

const original = (topicId: string): Article =>
  JSON.parse(readFileSync(new URL(`../../../public${findArticle(topicId)!.asset}`, import.meta.url), "utf8")) as Article
const edited = (topicId: string, summary: string) => edit(original(topicId), ["summary"], summary)

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `198.51.100.${ip++ % 250}-${ip}` })
const withCookie = (cookie?: string) => (cookie === undefined ? {} : { cookie })

const proposeAs = (cookie: string | undefined, topicId: string, body: unknown, headers: Record<string, string> = {}) =>
  api.send("POST", `/api/descriptions/${topicId}`, { body }, { ...withCookie(cookie), ...headers })
const proposeOk = async (cookie: string, topicId: string, summary: string) => {
  const response = await proposeAs(cookie, topicId, edited(topicId, summary))
  expect(response.status).toBe(200)
  return (await response.json() as { id: string }).id
}
const mine = async (cookie: string, topicId: string) => {
  const response = await api.call(`/api/descriptions/${topicId}/mine`, { headers: { cookie } })
  expect(response.status).toBe(200)
  return (await response.json() as { proposals: Array<Proposal> }).proposals
}
const current = async (topicId: string) => (await (await api.call(`/api/descriptions/${topicId}`)).json() as { body: Article | null }).body
const row = (id: string) =>
  api.db.prepare("SELECT * FROM descriptions WHERE id = ?").bind(id).first<{ status: string; topic_id: string; body: string | null; author_user_id: string | null }>()
const currentId = async (topicId: string) =>
  (await api.db.prepare("SELECT id FROM descriptions WHERE topic_id = ? AND status = 'current'").bind(topicId).first<{ id: string }>())!.id

let serial = 0
let users = 0
const newUser = () => api.signIn(`proposer${users++}@example.com`)

// Plants finished description readings (or topic ones), each in a session of its own.
const plant = async (
  ref: string,
  mids: ReadonlyArray<number>,
  options: {
    kind?: string
    baselineFailed?: number
    reveal?: string
    ended?: boolean
    practice?: number
    userId?: string
    anonymous?: boolean
    // A number typed in, and whether its tester was an approved calibrator.
    entry?: "guided" | "hand"
    calibrator?: number
  } = {}
) => {
  for (const mid of mids) {
    const n = serial++
    // Each planted reading is by its own signed-in member unless `userId`
    // names one (only signed-in readings are official).
    const userId = options.anonymous === true ? null : options.userId ?? `planted-${n}`
    if (userId !== null && options.userId === undefined) {
      await api.db.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, '2026-12-01')").bind(userId, `${userId}@example.com`).run()
      // Out of the members' pool, so sessions here draw only topics.
      await api.db.prepare("INSERT INTO profiles (user_id, in_pool, keep_navigation_runs, updated_at) VALUES (?, 0, 1, '')").bind(userId).run()
    }
    await api.db.prepare(
      `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, blind, reveal,
         envelope_version, created_at, ended_at)
       VALUES (?, ?, ?, ?, 'calibration', 50, 1, 1, ?, 'A', '2026-12-01T00:00:00Z', ?)`
    ).bind(`ds${n}`, userId, userId === null ? 0 : 1, options.practice === 1 ? "practice" : "real", options.reveal ?? "each", options.ended === false ? null : "2026-12-01T01:00:00Z").run()
    await api.db.prepare(
      `INSERT INTO readings (id, user_id, precision, lo, hi, threshold, above, answered, done, created_at, finished_at,
         session_id, item_kind, item_ref, signed_in, practice, envelope_version, blind, baseline_failed, permission_no, entry, calibrator)
       VALUES (?, ?, 50, ?, ?, 200, 1, 4, 1, '2026-12-01T00:00:00Z', '2026-12-01T00:30:00Z', ?, ?, ?, ?, ?, 'A', 1, ?, NULL, ?, ?)`
    ).bind(
      `dr${n}`,
      userId,
      mid - 25,
      mid + 25,
      `ds${n}`,
      options.kind ?? "description",
      ref,
      userId === null ? 0 : 1,
      options.practice ?? 0,
      options.baselineFailed ?? null,
      options.entry ?? "guided",
      options.calibrator ?? 0
    ).run()
  }
}
const settleNow = (topicId: string) => Effect.runPromise(settle(topicId).pipe(Effect.provideService(Env, api.env)))

const clean = async () => {
  await api.db.prepare("DELETE FROM descriptions").run()
  await api.db.prepare("DELETE FROM readings WHERE item_kind = 'description'").run()
  // Every sign-in here shares one IP; start each test with a fresh hourly allowance.
  await api.db.prepare("DELETE FROM link_requests").run()
}
beforeEach(clean)

// The item a new real session's first reading reads. Real calibration
// needs sign-in (Matt, 2026-12-18): with no cookie, a new member with no
// readings yet opens it, and `cookie` says who.
let drawers = 0
const firstItem = async (given?: string, settings: Record<string, unknown> = {}) => {
  const cookie = given ?? await api.quickMember(`drawer${drawers++}@example.com`)
  const opened = await api.send(
    "POST",
    "/api/calibration-sessions",
    { kind: "real", mode: "calibration", precision: 100, itemCount: 3, reveal: "each", ...settings },
    { ...fresh(), ...withCookie(cookie) }
  )
  const { id: session } = await opened.json() as { id: string }
  const started = await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), ...withCookie(cookie) })
  const { id } = await started.json() as { id: string }
  const reading = (await api.db.prepare("SELECT item_kind, item_ref FROM readings WHERE id = ?").bind(id).first<{ item_kind: string; item_ref: string }>())!
  return { session, id, kind: reading.item_kind, ref: reading.item_ref, cookie }
}

// Answers Strong at every step until the reading finishes.
const finish = async (id: string, cookie?: string) => {
  for (let step = 0; step < 12; step++) {
    const result = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, withCookie(cookie))).json() as {
      _tag: string
    }
    if (result._tag !== "Next") break
  }
}

describe("saving edits as proposed descriptions", () => {
  it("needs sign-in, and the site's own origin", async () => {
    expect((await proposeAs(undefined, T1.id, edited(T1.id, "New words."))).status).toBe(401)
    const cookie = await newUser()
    expect((await proposeAs(cookie, T1.id, edited(T1.id, "New words."), { origin: "https://elsewhere.example" })).status).toBe(403)
    expect((await api.db.prepare("SELECT COUNT(*) AS n FROM descriptions").first<{ n: number }>())!.n).toBe(0)
  })

  it("saves a proposal under its author, with the original article as the current description", async () => {
    const cookie = await newUser()
    const id = await proposeOk(cookie, T1.id, "A clearer summary.")
    const saved = (await row(id))!
    expect(saved.status).toBe("proposed")
    expect(saved.topic_id).toBe(T1.id)
    expect(saved.author_user_id).not.toBeNull()
    expect(JSON.parse(saved.body!).summary).toBe("A clearer summary.")
    // The current description is the original article (body NULL) until an edit is approved.
    const cur = (await row(await currentId(T1.id)))!
    expect(cur.body).toBeNull()
    expect(cur.author_user_id).toBeNull()
    expect(await current(T1.id)).toBeNull()
    expect(await mine(cookie, T1.id)).toEqual([{ id, createdAt: expect.any(String), state: "calibrating", readings: 0, needed: APPROVAL_READINGS }])
  })

  it("accepts only edits of the editable text that change something", async () => {
    const cookie = await newUser()
    const base = original(T1.id)
    const refused = async (body: unknown) => {
      const response = await proposeAs(cookie, T1.id, body)
      expect(response.status).toBe(400)
    }
    await refused({ ...base, title: "Another title" })
    await refused({ ...base, blocks: [...base.blocks, { kind: "paragraph", children: [{ kind: "text", text: "Added" }] }] })
    await refused({ ...base, id: T2.id })
    await refused(base)
    expect((await proposeAs(cookie, noArticle.id, base)).status).toBe(404)
    expect((await api.db.prepare("SELECT COUNT(*) AS n FROM descriptions WHERE status = 'proposed'").first<{ n: number }>())!.n).toBe(0)
  })

  it("withdraws a person's earlier proposal for the topic, and limits open proposals", async () => {
    const cookie = await newUser()
    const first = await proposeOk(cookie, T1.id, "First try.")
    const second = await proposeOk(cookie, T1.id, "Second try.")
    expect((await row(first))!.status).toBe("withdrawn")
    expect((await row(second))!.status).toBe("proposed")
    expect((await mine(cookie, T1.id)).map((p) => p.state)).toEqual(["calibrating", "withdrawn"])
    // Someone else's proposal stands beside it.
    const other = await proposeOk(await newUser(), T1.id, "Another person's try.")
    expect((await row(other))!.status).toBe("proposed")
    expect((await row(second))!.status).toBe("proposed")

    const busy = await newUser()
    for (const t of withArticle.slice(3, 3 + MAX_OPEN_PROPOSALS)) await proposeOk(busy, t.id, "Edited.")
    expect((await proposeAs(busy, withArticle[3 + MAX_OPEN_PROPOSALS]!.id, edited(withArticle[3 + MAX_OPEN_PROPOSALS]!.id, "One more."))).status)
      .toBe(429)
  })
})

describe("open proposals", () => {
  it("frees a person's slot once a proposal is decided", async () => {
    const busy = await newUser()
    const topicsUsed = withArticle.slice(3, 3 + MAX_OPEN_PROPOSALS)
    const ids: Array<string> = []
    for (const t of topicsUsed) ids.push(await proposeOk(busy, t.id, "Edited."))
    const next = withArticle[3 + MAX_OPEN_PROPOSALS]!
    expect((await proposeAs(busy, next.id, edited(next.id, "One more."))).status).toBe(429)
    // The first is calibrated, and the current text stays.
    await plant(await currentId(topicsUsed[0]!.id), [300, 300, 300, 300, 300])
    await plant(ids[0]!, [200, 200, 200, 200, 200])
    expect(await settleNow(topicsUsed[0]!.id)).toBe(false)
    expect((await mine(busy, topicsUsed[0]!.id))[0]!.state).toBe("kept")
    expect((await proposeAs(busy, next.id, edited(next.id, "One more."))).status).toBe(200)
  })
})

describe("description priority in real sessions", () => {
  it("reads the current description first, then the proposals, then topics from the pool", async () => {
    const proposal = await proposeOk(await newUser(), T1.id, "Better.")
    const cur = await currentId(T1.id)
    for (let i = 0; i < 4; i++) expect(await firstItem()).toMatchObject({ kind: "description", ref: cur })
    await plant(cur, Array(APPROVAL_READINGS).fill(300))
    for (let i = 0; i < 4; i++) expect(await firstItem()).toMatchObject({ kind: "description", ref: proposal })
    await plant(proposal, Array(APPROVAL_READINGS).fill(300))
    for (let i = 0; i < 4; i++) expect((await firstItem()).kind).toBe("topic")
  })

  it("draws at random among the descriptions that need readings, and never repeats one in a session", async () => {
    await proposeOk(await newUser(), T1.id, "Better.")
    await proposeOk(await newUser(), T2.id, "Better too.")
    const wanted = new Set([await currentId(T1.id), await currentId(T2.id)])
    const seen = new Set<string>()
    for (let i = 0; i < 40 && seen.size < 2; i++) seen.add((await firstItem()).ref)
    expect(seen).toEqual(wanted)

    // In one session: the two descriptions, then a topic.
    const { session, id, cookie } = await firstItem(undefined, { itemCount: 3 })
    const kinds: Array<string> = []
    let reading = id
    for (let n = 0; n < 3; n++) {
      const r = (await api.db.prepare("SELECT item_kind, item_ref FROM readings WHERE id = ?").bind(reading).first<{ item_kind: string; item_ref: string }>())!
      kinds.push(r.item_kind === "description" ? r.item_ref : "topic")
      for (let step = 0; step < 12; step++) {
        const result = await (await api.send("POST", `/api/readings/${reading}/answer`, { step, strong: true }, { cookie })).json() as { _tag: string }
        if (result._tag !== "Next") break
      }
      if (n < 2) reading = ((await (await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), cookie })).json()) as { id: string }).id
    }
    expect(new Set(kinds.slice(0, 2))).toEqual(wanted)
    expect(kinds[2]).toBe("topic")
  })

  it("leaves a topic's descriptions out of its proposers' own sessions", async () => {
    const author = await newUser()
    await proposeOk(author, T1.id, "Mine.")
    for (let i = 0; i < 4; i++) expect((await firstItem(author)).kind).toBe("topic")
    expect((await firstItem()).kind).toBe("description")
  })

  it("has each member read a description once, across sessions", async () => {
    await proposeOk(await newUser(), T1.id, "Better.")
    const cur = await currentId(T1.id)
    const reader = await newUser()
    const { id, ref } = await firstItem(reader)
    expect(ref).toBe(cur)
    await finish(id, reader)
    for (let i = 0; i < 4; i++) expect((await firstItem(reader)).kind).toBe("topic")
    expect((await firstItem()).ref).toBe(cur)
  })

  it("leaves rival proposals out of the sessions of the current description's author, and their readings out of approval", async () => {
    const author = await newUser()
    const theirs = await proposeOk(author, T2.id, "Their edit.")
    await plant(await currentId(T2.id), [100, 100, 100, 100, 100])
    await plant(theirs, [400, 400, 400, 400, 400])
    expect(await settleNow(T2.id)).toBe(true)
    const rival = await proposeOk(await newUser(), T2.id, "A rival edit.")
    for (let i = 0; i < 4; i++) expect((await firstItem(author)).kind).toBe("topic")
    expect((await firstItem()).ref).toBe(rival)
    const authorId = (await row(theirs))!.author_user_id!
    await plant(rival, [500, 500, 500, 500, 500], { userId: authorId })
    expect(await settleNow(T2.id)).toBe(false)
    await plant(rival, [500, 500, 500, 500, 500])
    expect(await settleNow(T2.id)).toBe(true)
  })

  it("never reads descriptions in practice", async () => {
    await proposeOk(await newUser(), T1.id, "Better.")
    for (let i = 0; i < 4; i++) expect((await firstItem(undefined, { kind: "practice" })).kind).toBe("practice")
  })
})

describe("approving an edit", () => {
  const setup = async () => {
    const cookie = await newUser()
    const proposal = await proposeOk(cookie, T3.id, "An approved summary.")
    return { cookie, proposal, cur: await currentId(T3.id) }
  }

  it("takes the median of each finished range's midpoint", () => {
    expect(median([300, 100, 200])).toBe(200)
    expect(median([100, 200, 300, 400])).toBe(250)
  })

  it("approves at the thresholds when the median is higher: the edit becomes current, the old one retires", async () => {
    const { cookie, cur, proposal } = await setup()
    await plant(cur, [200, 225, 250, 275, 300])
    await plant(proposal, [300, 325, 350, 375])
    expect(await settleNow(T3.id)).toBe(false)
    expect((await mine(cookie, T3.id))[0]).toMatchObject({ state: "calibrating", readings: 4 })
    await plant(proposal, [100])
    expect(await settleNow(T3.id)).toBe(true)
    expect((await row(proposal))!.status).toBe("current")
    expect((await row(cur))!.status).toBe("retired")
    expect((await current(T3.id))!.summary).toBe("An approved summary.")
    expect((await mine(cookie, T3.id))[0]).toMatchObject({ state: "approved", readings: 5 })
  })

  it("counts by the counting rule: guided readings, and numbers typed in only by approved calibrators", async () => {
    const { cookie, cur, proposal } = await setup()
    await plant(cur, [200, 225, 250, 275, 300])
    await plant(proposal, [300, 325, 350, 375])
    // Numbers typed in by testers who weren't approved calibrators (before
    // the rule, say) don't count.
    await plant(proposal, [100, 100, 100], { entry: "hand", calibrator: 0 })
    expect(await settleNow(T3.id)).toBe(false)
    expect((await mine(cookie, T3.id))[0]).toMatchObject({ state: "calibrating", readings: 4 })
    // One typed in by an approved calibrator does.
    await plant(proposal, [400], { entry: "hand", calibrator: 1 })
    expect(await settleNow(T3.id)).toBe(true)
    expect((await mine(cookie, T3.id))[0]).toMatchObject({ state: "approved", readings: 5 })
  })

  it("waits for the current description's readings", async () => {
    const { cur, proposal } = await setup()
    await plant(cur, [100, 100, 100, 100])
    await plant(proposal, [500, 500, 500, 500, 500])
    expect(await settleNow(T3.id)).toBe(false)
    expect((await row(proposal))!.status).toBe("proposed")
  })

  it("keeps the current description on a tie or a lower median", async () => {
    const { cookie, cur, proposal } = await setup()
    await plant(cur, [250, 250, 250, 250, 250])
    await plant(proposal, [200, 250, 250, 300, 300])
    expect(await settleNow(T3.id)).toBe(false)
    expect((await row(cur))!.status).toBe("current")
    expect((await mine(cookie, T3.id))[0]!.state).toBe("kept")
    expect(await current(T3.id)).toBeNull()
  })

  it("swaps the current description in one step, even while someone proposes an edit", async () => {
    // A proposal arriving at each point during the swap.
    for (let delay = 0; delay < 8; delay++) {
      await clean()
      const { cur, proposal } = await setup()
      await plant(cur, [100, 100, 100, 100, 100])
      await plant(proposal, [400, 400, 400, 400, 400])
      const other = await newUser()
      const later = async () => {
        for (let i = 0; i < delay; i++) await new Promise((resolve) => setTimeout(resolve, 0))
        return proposeAs(other, T3.id, edited(T3.id, "Racing."))
      }
      const [settled, proposed] = await Promise.allSettled([settleNow(T3.id), later()])
      expect(settled).toEqual({ status: "fulfilled", value: true })
      expect(proposed.status === "fulfilled" && proposed.value.status).toBe(200)
      const currents = (await api.db.prepare("SELECT id FROM descriptions WHERE topic_id = ? AND status = 'current'").bind(T3.id).all<
        { id: string }
      >()).results
      expect(currents.map((r) => r.id)).toEqual([proposal])
      expect((await row(cur))!.status).toBe("retired")
    }
  })

  it("counts a member once per description", async () => {
    const { cur, proposal } = await setup()
    await newUser()
    const member = (await api.db.prepare("SELECT id FROM users ORDER BY rowid DESC LIMIT 1").first<{ id: string }>())!.id
    await plant(cur, [100, 100, 100, 100, 100])
    await plant(proposal, [400, 400, 400, 400, 400], { userId: member })
    expect(await settleNow(T3.id)).toBe(false)
    await plant(proposal, [400, 400, 400, 400])
    expect(await settleNow(T3.id)).toBe(true)
  })

  it("counts only official readings, and only once they're revealed", async () => {
    const { cur, proposal } = await setup()
    await plant(cur, [200, 200, 200, 200, 200])
    await plant(proposal, [400, 400, 400, 400], {})
    await plant(proposal, [400], { baselineFailed: 1 })
    expect(await settleNow(T3.id)).toBe(false)
    // Anonymous real readings (made before sign-in was required) never count.
    await plant(proposal, [400, 400], { anonymous: true })
    expect(await settleNow(T3.id)).toBe(false)
    await plant(proposal, [400], { reveal: "end", ended: false })
    expect(await settleNow(T3.id)).toBe(false)
    await api.db.prepare("UPDATE calibration_sessions SET ended_at = '2026-12-02' WHERE ended_at IS NULL AND reveal = 'end'").run()
    expect(await settleNow(T3.id)).toBe(true)
  })

  it("is settled by the engine when a reading of the edit finishes", async () => {
    const { cur, proposal } = await setup()
    await plant(cur, [100, 100, 100, 100, 100])
    await plant(proposal, [400, 400, 400, 400])
    const { id, ref, cookie } = await firstItem()
    expect(ref).toBe(proposal)
    for (let step = 0; step < 12; step++) {
      const result = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, { cookie })).json() as { _tag: string }
      if (result._tag !== "Next") break
    }
    expect((await row(proposal))!.status).toBe("current")
  })

  it("in a session revealed at the end, approves only once the session ends", async () => {
    const { cur, proposal } = await setup()
    await plant(cur, [100, 100, 100, 100, 100])
    await plant(proposal, [400, 400, 400, 400])
    const { id, ref, session, cookie } = await firstItem(undefined, { reveal: "end", itemCount: 2 })
    expect(ref).toBe(proposal)
    for (let step = 0; step < 12; step++) {
      const result = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, { cookie })).json() as { _tag: string }
      if (result._tag !== "Next") {
        expect(result._tag).toBe("Sealed")
        break
      }
    }
    expect((await row(proposal))!.status).toBe("proposed")
    expect(await current(T3.id)).toBeNull()
    await api.send("POST", `/api/calibration-sessions/${session}/end`, {}, { cookie })
    expect((await row(proposal))!.status).toBe("current")
  })
})

describe("blindness and separate stats", () => {
  it("keeps a description reading sealed: no title, text or id before the last answer, the same envelope", async () => {
    await proposeOk(await newUser(), T1.id, "A summary to keep sealed.")
    const cur = await currentId(T1.id)
    const { id, ref, session, cookie } = await firstItem()
    expect(ref).toBe(cur)
    // Read it in version B, so the envelope seals the words.
    await api.db.prepare("UPDATE readings SET envelope_version = 'B' WHERE id = ?").bind(id).run()
    const topicReading = await (async () => {
      const other = await firstItem(cookie, { itemCount: 1 })
      return other
    })()
    const bodies: Array<string> = []
    let finished = ""
    for (let step = 0; step < 12; step++) {
      const picture = new Uint8Array(await (await api.call(`/api/readings/${id}/image?step=${step}`, { headers: { cookie } })).arrayBuffer())
      const words = await unseal(sealOf(picture)!, Uint8Array.from(atob(DEV_ENVELOPE_KEY), (c) => c.charCodeAt(0)), id, step)
      expect(words).toMatch(new RegExp(`^“This description describes .+ well” calibrates (at or above|above|below) \\d+\\. \\(description ${cur}\\)$`))
      expect(words).toContain(T1.title)
      const topicPicture = await (await api.call(`/api/readings/${topicReading.id}/image?step=0`, { headers: { cookie } })).arrayBuffer()
      expect(picture.byteLength).toBe(topicPicture.byteLength)
      bodies.push(new TextDecoder().decode(picture))
      const text = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, { cookie })).text()
      if (!text.includes('"Next"')) {
        finished = text
        break
      }
      bodies.push(text)
    }
    bodies.push(JSON.stringify(await (await api.send("POST", "/api/calibration-sessions", { kind: "real", mode: "calibration", precision: 100, itemCount: 1, reveal: "each" }, { ...fresh(), cookie })).json()))
    for (const body of bodies) {
      expect(body).not.toContain(T1.title)
      expect(body).not.toContain(cur)
      expect(body).not.toContain("A summary to keep sealed.")
      expect(body).not.toContain(original(T1.id).summary.slice(0, 30))
    }
    expect(JSON.parse(finished).reading.thing).toBe(`The article text of ${T1.title}`)
    void session
  })

  it("files description readings apart from the topic: not in its histogram or its item_stats", async () => {
    await proposeOk(await newUser(), T2.id, "Apart.")
    const cur = await currentId(T2.id)
    const { id, cookie } = await firstItem()
    for (let step = 0; step < 12; step++) {
      const result = await (await api.send("POST", `/api/readings/${id}/answer`, { step, strong: true }, { cookie })).json() as { _tag: string }
      if (result._tag !== "Next") break
    }
    const stats = await (await api.call(`/api/calibration-stats/topic/${T2.id}`)).json() as { official: { total: number } }
    expect(stats.official.total).toBe(0)
    expect(await api.db.prepare("SELECT * FROM item_stats WHERE item_kind = 'topic' AND item_ref = ?").bind(T2.id).first()).toBeNull()
    expect(await api.db.prepare("SELECT reading_count FROM item_stats WHERE item_kind = 'description' AND item_ref = ?").bind(cur).first())
      .toEqual({ reading_count: 1 })
    // Descriptions have no stats endpoint of their own.
    expect((await api.call(`/api/calibration-stats/description/${cur}`)).status).toBe(404)
  })
})
