// The Opinion category (Matt, 2026-12-18): who may write, edit, propose,
// comment and moderate; what is stored and shown; Matt's writings from
// their migration; and opinion articles and edits as calibration items,
// blind until their reading finishes.
import { existsSync, readFileSync } from "node:fs"
import { afterAll, describe, expect, it } from "vitest"
import { readWritings } from "../../scripts/writings-migration.mjs"
import { EDITS_PER_HOUR, EDIT_READINGS, OPINIONS_PER_HOUR, opinionSubcategories } from "#domain/Opinion"
import { makeTestApi } from "./testing.ts"

const ADMIN = "matt@example.com"
const api = await makeTestApi({ statements: true, memberPool: false, admins: [ADMIN] })
afterAll(() => api.dispose())

let ip = 0
const fresh = () => ({ "cf-connecting-ip": `198.51.100.${ip++ % 250}-${ip}` })
const author = await api.signIn("author@example.com")
const other = await api.signIn("other@example.com")
const admin = await api.signIn(ADMIN)

const json = async <T>(res: Response) => (await res.json()) as T
const get = (path: string, cookie = "") => api.call(path, { headers: cookie === "" ? {} : { cookie } })
const article = (extra: Record<string, unknown> = {}) => ({
  title: "On listening",
  subcategory: "personal-growth",
  body: "## Why it matters\n\nListening is *rare*. It asks for **nothing** but attention.\n\n- one\n- two",
  calibrate: false,
  publish: true,
  ...extra
})
// Each article made here is then dated a day back, so the hourly limit on
// new articles (tested on its own below) doesn't stop the other tests.
const create = async (cookie: string, extra: Record<string, unknown> = {}) => {
  const made = await json<{ id: string }>(await api.send("POST", "/api/opinion/articles", article(extra), { cookie }))
  expect(made.id).toBeTypeOf("string")
  await api.db.prepare("UPDATE opinion_articles SET created_at = ? WHERE id = ?")
    .bind(new Date(Date.now() - 86_400_000).toISOString(), made.id).run()
  return made
}
type Detail = {
  picture: { src: string; alt: string } | null
  title: string
  body: string | null
  author: string
  status: string
  canEdit: boolean
  canPropose: boolean
  canModerate: boolean
  openEdits: number
  myEdits: Array<{ id: string; title: string; status: string; readings: number }>
  comments: Array<{ id: string; body: string; author: string; canRemove: boolean }>
}
const detail = async (id: string, cookie = "") => json<Detail>(await get(`/api/opinion/articles/${id}`, cookie))

describe("the Opinion category", () => {
  it("is in the archive's taxonomy with Matt's fourteen subcategories, and no topic count of its own", async () => {
    const body = await json<{ categories: Array<{ slug: string; subcategories: Array<{ label: string }> }>; topicsByCategory: Record<string, number> }>(
      await get("/api/taxonomy")
    )
    const opinion = body.categories.find((c) => c.slug === "opinion")!
    expect(opinion.subcategories.map((s) => s.label)).toEqual(opinionSubcategories.map((s) => s.label))
    expect(opinion.subcategories).toHaveLength(14)
    expect(body.topicsByCategory["opinion"]).toBe(0)
  })

  it("holds Matt's writings from their migration, word for word, as his, sent for calibration", async () => {
    const list = await json<{ articles: Array<{ id: string; author: string; calibrate: boolean; subcategory: string }> }>(
      await get("/api/opinion")
    )
    const ids = list.articles.map((a) => a.id).sort()
    expect(ids).toEqual([
      "connection-within",
      "extractive-regenerative-inner-states",
      "i-feel-therefore-the-oneness-is",
      "mapping-emotions",
      "needs-not-ego",
      "nothing-really-matters",
      "two-whole-flames"
    ])
    for (const a of list.articles) {
      expect(a.author).toBe("Matt Titchenal")
      expect(a.calibrate).toBe(true)
    }
    const nothing = await detail("nothing-really-matters")
    const file = readWritings().find((w) => w.id === "nothing-really-matters")!
    expect(nothing.body).toBe(file.body)
    expect(nothing.body).toContain("Nothing *really matters*.")
    expect(nothing.body).toContain("“nothing matters,”")
    expect(nothing.body!.startsWith("## The first time I heard it")).toBe(true)
    expect(list.articles.find((a) => a.id === "nothing-really-matters")!.subcategory).toBe("consciousness-and-awareness")
    // Version 2 of "I feel therefore the oneness is", with its picture.
    const oneness = await json<{ title: string; body: string; picture: { src: string; alt: string } | null }>(
      await get("/api/opinion/articles/i-feel-therefore-the-oneness-is")
    )
    expect(oneness.title).toBe("I feel therefore the oneness is")
    expect(oneness.picture?.src).toBe("/opinion/oneness-is.png")
    // The picture's file is in the site, and its alt text is the brief's
    // (0024 describes the art nouveau picture that replaced the starry one).
    expect(existsSync(new URL(`../../public${oneness.picture!.src}`, import.meta.url))).toBe(true)
    expect(oneness.picture?.alt).toBe(readWritings().find((w) => w.id === "i-feel-therefore-the-oneness-is")!.imageAlt)
    expect(oneness.picture?.alt).toContain("“I feel therefore the oneness is”")
    expect(oneness.picture?.alt).toContain("glowing golden roots")
    // Matt's own lines, word for word and unquoted, each in its place.
    for (const line of [
      "\n\nI feel therefore the oneness is.\n\n",
      "\n\nYou feel with the body and think with the mind. Knowing comes from the body and believing comes from the mind.\n\n",
      "\n\nBelieving has to convince, knowing needs no convincing.\n\n"
    ]) expect(oneness.body).toContain(line)
    expect(nothing.picture).toBeNull()
    const moved = await json<{ catalogArticle: string | null; body: string | null; subcategory: string }>(
      await get("/api/opinion/articles/mapping-emotions")
    )
    expect(moved).toMatchObject({ catalogArticle: "sc-feature-mapping-emotions", body: null, subcategory: "emotions-and-inner-life" })
    // The source file is the brief's, unchanged below its front matter.
    expect(readFileSync(new URL("../../../briefs/writings/nothing-really-matters.md", import.meta.url), "utf8"))
      .toContain(file.body!.split("\n")[0]!)
  })

  it("lets only a signed-in member write, from the site itself, with checked fields", async () => {
    expect((await api.send("POST", "/api/opinion/articles", article(), {})).status).toBe(401)
    expect((await api.send("POST", "/api/opinion/articles", article(), { cookie: author, origin: "https://evil.example" })).status).toBe(403)
    const bad = await api.send("POST", "/api/opinion/articles", article({ title: "x", subcategory: "nope", body: "short" }), { cookie: author })
    expect(bad.status).toBe(400)
    const problems = (await json<{ problems: Array<{ field: string }> }>(bad)).problems.map((p) => p.field)
    expect(problems).toEqual(["title", "subcategory", "body"])
    const control = await api.send("POST", "/api/opinion/articles", article({ body: "Hidden \u202e text that reads backwards here" }), { cookie: author })
    expect(control.status).toBe(400)
  })

  it("keeps a draft to its author, publishes it on request, and lists it by subcategory", async () => {
    const { id } = await create(author, { publish: false })
    expect((await get(`/api/opinion/articles/${id}`)).status).toBe(404)
    expect((await get(`/api/opinion/articles/${id}`, other)).status).toBe(404)
    expect((await detail(id, author)).status).toBe("draft")
    const mine = await json<{ articles: Array<{ id: string; status: string }> }>(await get("/api/opinion/mine", author))
    expect(mine.articles.find((a) => a.id === id)?.status).toBe("draft")
    expect((await get("/api/opinion/mine")).status).toBe(401)

    expect((await api.send("PUT", `/api/opinion/articles/${id}`, article(), { cookie: author })).status).toBe(200)
    const listed = await json<{ articles: Array<{ id: string; author: string; excerpt: string }> }>(
      await get("/api/opinion?subcategory=personal-growth")
    )
    const card = listed.articles.find((a) => a.id === id)!
    expect(card.author).toBe("A member")
    expect(card.excerpt).toBe("Listening is rare. It asks for nothing but attention.")
    expect((await json<{ articles: unknown[] }>(await get("/api/opinion?subcategory=health-and-healing"))).articles
      .some((a) => (a as { id: string }).id === id)).toBe(false)
    expect((await json<{ total: number }>(await get("/api/opinion?subcategory=not-one"))).total).toBe(0)
  })

  it("stores the text as written and never sends a user id, an email or a level", async () => {
    const body = "<script>alert(1)</script> and <img src=x onerror=alert(2)> stay plain text, as does [this](javascript:alert(3))."
    const { id } = await create(author, { body })
    const res = await get(`/api/opinion/articles/${id}`, other)
    const text = await res.text()
    expect(JSON.parse(text).body).toBe(body)
    const users = await api.db.prepare("SELECT id, email FROM users").all<{ id: string; email: string }>()
    for (const u of users.results) {
      expect(text).not.toContain(u.id)
      expect(text).not.toContain(u.email)
    }
    expect(text).not.toMatch(/"(level|band|lo|hi)"/)
  })

  it("lets only the author edit an article directly; others propose; an admin edits Matt's writings", async () => {
    const { id } = await create(author)
    expect((await api.send("PUT", `/api/opinion/articles/${id}`, article({ title: "Taken over" }), { cookie: other })).status).toBe(403)
    expect((await api.send("PUT", `/api/opinion/articles/${id}`, article({ title: "Taken over" }), { cookie: admin })).status).toBe(403)
    expect((await detail(id, other))).toMatchObject({ canEdit: false, canPropose: true, canModerate: false })
    expect((await detail(id, author))).toMatchObject({ canEdit: true, canPropose: false })
    expect((await api.send("POST", `/api/opinion/articles/${id}/edits`, { title: "Mine", body: "A whole new body of text here." }, { cookie: author })).status)
      .toBe(403)

    // Matt's own writings: only a site admin edits them.
    const site = await detail("nothing-really-matters", admin)
    expect(site).toMatchObject({ canEdit: true, canModerate: true })
    expect((await detail("nothing-really-matters", author)).canEdit).toBe(false)
    const change = { title: site.title, subcategory: "consciousness-and-awareness", body: `${site.body}\n\nA line added.`, calibrate: true, publish: true }
    expect((await api.send("PUT", "/api/opinion/articles/nothing-really-matters", change, { cookie: author })).status).toBe(403)
    expect((await api.send("PUT", "/api/opinion/articles/nothing-really-matters", change, { cookie: admin })).status).toBe(200)
    expect((await detail("nothing-really-matters")).body).toContain("A line added.")
  })

  it("keeps the last accepted proposal when a replacement reaches the hourly limit", async () => {
    const proposer = await api.signIn("replacement@example.com")
    const { id } = await create(author)
    const propose = (n: number) => api.send("POST", `/api/opinion/articles/${id}/edits`,
      { title: `Proposal number ${n}`, body: article().body }, { cookie: proposer })
    for (let n = 1; n <= EDITS_PER_HOUR; n++) expect((await propose(n)).status).toBe(200)
    expect((await propose(EDITS_PER_HOUR + 1)).status).toBe(429)
    const mine = await detail(id, proposer)
    expect(mine.myEdits.filter((edit) => edit.status === "proposed")).toEqual([
      expect.objectContaining({ title: `Proposal number ${EDITS_PER_HOUR}` })
    ])
  })

  it("keeps draft titles out of both history lookups and hides withdrawn statistics", async () => {
    const { Effect } = await import("effect")
    const { Env } = await import("./Env.ts")
    const { revealOpinion, revealEdit } = await import("./calibration/opinions.ts")
    const { id } = await create(author, { calibrate: true })
    const path = `/api/opinion/articles/${id}`
    const edit = await json<{ id: string }>(await api.send("POST", path + "/edits",
      { title: "A better title", body: article().body }, { cookie: other }))
    const history = () => Effect.runPromise(Effect.all([revealOpinion(id), revealEdit(edit.id)])
      .pipe(Effect.provideService(Env, api.env)))
    expect(await history()).toEqual([expect.anything(), expect.anything()])
    const stats = `/api/calibration-stats/opinion/${id}`
    expect((await get(stats)).status).toBe(200)
    expect((await api.send("PUT", path, article(), { cookie: author })).status).toBe(200)
    expect((await get(stats)).status).toBe(404)
    const draft = article({ title: "A private title", publish: false, calibrate: true })
    expect((await api.send("PUT", path, draft, { cookie: author })).status).toBe(200)
    expect(await history()).toEqual([null, null])
    expect((await get(stats)).status).toBe(404)
  })

  it("shows a proposed edit's text only to its proposer, and sets it aside once the author changes the article", async () => {
    const { id } = await create(author)
    const proposal = { title: "On listening well", body: "Listening is rarer than we think, and it asks for attention." }
    const res = await api.send("POST", `/api/opinion/articles/${id}/edits`, proposal, { cookie: other })
    expect(res.status).toBe(200)
    const mine = await detail(id, other)
    expect(mine.myEdits).toEqual([expect.objectContaining({ title: "On listening well", status: "proposed", readings: 0 })])
    for (const viewer of ["", author, admin]) {
      const seen = await (await get(`/api/opinion/articles/${id}`, viewer)).text()
      expect(seen).not.toContain("rarer than we think")
      expect(JSON.parse(seen).openEdits).toBe(1)
    }
    expect((await api.send("PUT", `/api/opinion/articles/${id}`, article({ body: `${article().body}\n\nMore.` }), { cookie: author })).status)
      .toBe(200)
    expect((await detail(id, other)).myEdits[0]!.status).toBe("outdated")
  })

  it("preserves moderation when removal lands between an author's read and save", async () => {
    const { id } = await create(author)
    const prepare = api.db.prepare.bind(api.db)
    // Schedule removal before the save's D1 round trip, after its ownership check.
    let removal: Promise<unknown> | undefined
    api.db.prepare = (sql) => {
      if (sql.startsWith("UPDATE opinion_articles SET title")) {
        removal = prepare("UPDATE opinion_articles SET status = 'removed' WHERE id = ?").bind(id).run()
      }
      return prepare(sql)
    }
    try {
      const save = await api.send("PUT", `/api/opinion/articles/${id}`, article(), { cookie: author })
      await removal
      expect(save.status).toBe(429)
      expect((await detail(id, admin)).status).toBe("removed")
    } finally {
      api.db.prepare = prepare
    }
  })

  it("lets a site admin unpublish any article and put it back; no one else", async () => {
    const { id } = await create(author)
    expect((await api.send("PUT", `/api/opinion/articles/${id}/moderation`, { removed: true }, { cookie: other })).status).toBe(403)
    expect((await api.send("PUT", `/api/opinion/articles/${id}/moderation`, { removed: true }, { cookie: author })).status).toBe(403)
    expect((await api.send("PUT", `/api/opinion/articles/${id}/moderation`, { removed: true }, { cookie: admin })).status).toBe(200)
    expect((await get(`/api/opinion/articles/${id}`)).status).toBe(404)
    expect((await detail(id, author)).status).toBe("removed")
    // The author can't publish it again themselves.
    await api.send("PUT", `/api/opinion/articles/${id}`, article(), { cookie: author })
    expect((await detail(id, author)).status).toBe("removed")
    expect((await api.send("PUT", `/api/opinion/articles/${id}/moderation`, { removed: false }, { cookie: admin })).status).toBe(200)
    expect((await get(`/api/opinion/articles/${id}`)).status).toBe(200)
  })

  it("takes comments from signed-in members, which their writer or an admin removes", async () => {
    const { id } = await create(author)
    expect((await api.send("POST", `/api/opinion/articles/${id}/comments`, { body: "Well said." }, {})).status).toBe(401)
    expect((await api.send("POST", `/api/opinion/articles/${id}/comments`, { body: "" }, { cookie: other })).status).toBe(400)
    const { id: comment } = await json<{ id: string }>(
      await api.send("POST", `/api/opinion/articles/${id}/comments`, { body: "Well said." }, { cookie: other })
    )
    const shown = await detail(id)
    expect(shown.comments).toEqual([expect.objectContaining({ body: "Well said.", author: "A member", canRemove: false })])
    expect((await detail(id, admin)).comments[0]!.canRemove).toBe(true)
    expect((await api.send("DELETE", `/api/opinion/comments/${comment}`, {}, { cookie: author })).status).toBe(403)
    expect((await api.send("DELETE", `/api/opinion/comments/${comment}`, {}, { cookie: admin })).status).toBe(200)
    expect((await detail(id)).comments).toEqual([])
  })

  it("limits how many articles a member starts in an hour", async () => {
    const busy = await api.quickMember("busy@example.com")
    for (let i = 0; i < OPINIONS_PER_HOUR; i++) {
      expect((await api.send("POST", "/api/opinion/articles", article(), { cookie: busy })).status).toBe(200)
    }
    expect((await api.send("POST", "/api/opinion/articles", article(), { cookie: busy })).status).toBe(429)
  })

  it("lets a thread be started about a published article, linking back to it", async () => {
    const { id } = await create(author)
    const made = await api.send("POST", "/api/threads", {
      title: "About listening",
      body: "What did you make of it?",
      topic: "consciousness",
      about: `opinion:${id}`
    }, { cookie: other })
    expect(made.status).toBe(200)
    const thread = await json<{ id: string }>(made)
    const shown = await json<{ thread: { about: string; aboutTitle: string } }>(await get(`/api/threads/${thread.id}`))
    expect(shown.thread).toMatchObject({ about: `opinion:${id}`, aboutTitle: "On listening" })
    const { id: draft } = await create(author, { publish: false })
    expect((await api.send("POST", "/api/threads", { title: "Peek", body: "At a draft.", topic: "consciousness", about: `opinion:${draft}` }, {
      cookie: other
    })).status).toBe(400)
  })

  it("refuses every change that doesn't come from the site itself", async () => {
    const { id } = await create(author)
    const { id: comment } = await json<{ id: string }>(
      await api.send("POST", `/api/opinion/articles/${id}/comments`, { body: "Kept." }, { cookie: other })
    )
    const { id: edit } = await json<{ id: string }>(await api.send("POST", `/api/opinion/articles/${id}/edits`, {
      title: "Kept as it is",
      body: "A proposal that a forged request must not withdraw."
    }, { cookie: other }))
    const writes: ReadonlyArray<readonly [string, string, unknown, string]> = [
      ["POST", "/api/opinion/articles", article(), author],
      ["PUT", `/api/opinion/articles/${id}`, article({ title: "Forged title" }), author],
      ["PUT", `/api/opinion/articles/${id}/moderation`, { removed: true }, admin],
      ["POST", `/api/opinion/articles/${id}/edits`, { title: "Forged edit", body: article().body }, admin],
      ["DELETE", `/api/opinion/edits/${edit}`, {}, other],
      ["POST", `/api/opinion/articles/${id}/comments`, { body: "Forged comment" }, other],
      ["DELETE", `/api/opinion/comments/${comment}`, {}, admin]
    ]
    for (const [method, path, body, cookie] of writes) {
      for (const origin of ["https://evil.example", ""]) {
        expect((await api.send(method, path, body, { cookie, origin })).status, `${method} ${path} from "${origin}"`).toBe(403)
      }
    }
    const after = await detail(id, other)
    expect(after).toMatchObject({ title: "On listening", status: "published" })
    expect(after.myEdits).toEqual([expect.objectContaining({ id: edit, status: "proposed" })])
    expect(after.comments.map((c) => c.body)).toEqual(["Kept."])
  })
})

// Calibration: opinion articles and edits are items drawn by the server;
// these tests put a running reading onto one so its whole course can be
// checked.
type Answer = { _tag: "Next"; step: number } | { _tag: "Finished"; reading: { thing: string } }
const real = { kind: "real", mode: "calibration", precision: 100, itemCount: 1, reveal: "each" }
// Reads the item as if it were at `level`: Strong whenever the step's
// statement ("above N" or "below N") is true of it.
const readItem = async (cookie: string, kind: string, ref: string, level: number, check?: (text: string) => void) => {
  const session = (await json<{ id: string }>(await api.send("POST", "/api/calibration-sessions", real, { ...fresh(), cookie }))).id
  const res = await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), cookie })
  const reading = (await json<{ id: string }>(res)).id
  await api.db.prepare("UPDATE readings SET item_kind = ?, item_ref = ? WHERE id = ?").bind(kind, ref, reading).run()
  for (let step = 0; ; step++) {
    const image = await api.call(`/api/readings/${reading}/image?step=${step}`, { headers: { cookie } })
    check?.(new TextDecoder("latin1").decode(await image.arrayBuffer()))
    const now = (await api.db.prepare("SELECT threshold, above FROM readings WHERE id = ?").bind(reading)
      .first<{ threshold: number; above: number }>())!
    const strong = now.above === 1 ? level > now.threshold : level < now.threshold
    const text = await (await api.send("POST", `/api/readings/${reading}/answer`, { step, strong }, { cookie })).text()
    const result = JSON.parse(text) as Answer
    if (result._tag === "Finished") return result.reading
    check?.(text)
  }
}

describe("opinion articles in calibration", () => {
  it("draws only published articles their authors chose to calibrate, never for their own author", async () => {
    const { Effect } = await import("effect")
    const { Env } = await import("./Env.ts")
    const { opinionCandidates } = await import("./calibration/opinions.ts")
    const yes = await create(author, { calibrate: true })
    const no = await create(author, { calibrate: false })
    const draft = await create(author, { calibrate: true, publish: false })
    const userOf = async (email: string) =>
      (await api.db.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>())!.id
    const refsFor = (tester: string) =>
      Effect.runPromise(opinionCandidates(tester).refs.pipe(Effect.provideService(Env, api.env)))
    const forOther = await refsFor(await userOf("other@example.com"))
    expect(forOther).toContain(yes.id)
    expect(forOther).not.toContain(no.id)
    expect(forOther).not.toContain(draft.id)
    expect(await refsFor(await userOf("author@example.com"))).not.toContain(yes.id)
  })

  it("keeps an article blind until its reading finishes, then names it and counts it in its histogram", async () => {
    const { id } = await create(author, { title: "A sealed opinion", calibrate: true })
    const reading = await readItem(other, "opinion", id, 350, (text) => {
      expect(text).not.toContain("A sealed opinion")
      expect(text).not.toContain(id)
    })
    expect(reading.thing).toBe("“A sealed opinion”, an opinion article")
    const stats = await json<{ total?: number }>(await get(`/api/calibration-stats/opinion/${id}`))
    expect(JSON.stringify(stats)).toMatch(/[1-9]/)
    const counted = await api.db.prepare("SELECT reading_count FROM item_stats WHERE item_kind = 'opinion' AND item_ref = ?").bind(id)
      .first<{ reading_count: number }>()
    expect(counted?.reading_count).toBe(1)
  })

  it(`decides a proposed edit by calibration once ${EDIT_READINGS} other members have read it`, async () => {
    const { id } = await create(author, { title: "Edit me" })
    const proposer = await api.quickMember("proposer@example.com")
    const good = await json<{ id: string }>(await api.send("POST", `/api/opinion/articles/${id}/edits`, {
      title: "Edit me, better",
      body: "A clearer article about listening, rewritten by someone else."
    }, { cookie: proposer }))
    // The author's and the proposer's readings never count.
    await readItem(author, "opinion_edit", good.id, 50)
    await readItem(proposer, "opinion_edit", good.id, 50)
    const readers = await Promise.all(Array.from({ length: EDIT_READINGS }, (_, i) => api.quickMember(`reader${i}@example.com`)))
    for (const [i, reader] of readers.entries()) {
      const finished = await readItem(reader, "opinion_edit", good.id, 420, (text) => expect(text).not.toContain("Edit me"))
      expect(finished.thing).toBe("A proposed edit of “Edit me”")
      const state = (await detail(id, proposer)).myEdits[0]!
      expect(state.status).toBe(i + 1 < EDIT_READINGS ? "proposed" : "accepted")
    }
    expect(await detail(id)).toMatchObject({ title: "Edit me, better", body: "A clearer article about listening, rewritten by someone else." })

    const bad = await json<{ id: string }>(await api.send("POST", `/api/opinion/articles/${id}/edits`, {
      title: "Worse",
      body: "A muddier article about listening, rewritten badly."
    }, { cookie: proposer }))
    for (const reader of readers) await readItem(reader, "opinion_edit", bad.id, 120)
    expect((await detail(id, proposer)).myEdits[0]).toMatchObject({ id: bad.id, status: "declined" })
    expect((await detail(id)).title).toBe("Edit me, better")
  })

  it("keeps an article's histogram and an edit's count sealed while the reading is sealed in a session revealed at the end", async () => {
    const { id } = await create(author, { title: "Sealed until the end", calibrate: true })
    const proposer = await api.quickMember("sealed-proposer@example.com")
    const { id: edit } = await json<{ id: string }>(await api.send("POST", `/api/opinion/articles/${id}/edits`, {
      title: "Sealed until the end, revised",
      body: "A revised article that is read in a session revealed at the end."
    }, { cookie: proposer }))
    const reader = await api.quickMember("sealed-reader@example.com")
    const openEnd = async () =>
      (await json<{ id: string }>(await api.send("POST", "/api/calibration-sessions", { ...real, itemCount: 2, reveal: "end" }, {
        ...fresh(),
        cookie: reader
      }))).id
    // Finishes one reading of the item in the session; the answer stays sealed.
    const readIn = async (session: string, kind: string, ref: string) => {
      const res = await api.send("POST", `/api/calibration-sessions/${session}/readings`, {}, { ...fresh(), cookie: reader })
      const reading = (await json<{ id: string }>(res)).id
      await api.db.prepare("UPDATE readings SET item_kind = ?, item_ref = ? WHERE id = ?").bind(kind, ref, reading).run()
      for (let step = 0; ; step++) {
        const text = await (await api.send("POST", `/api/readings/${reading}/answer`, { step, strong: true }, { cookie: reader })).text()
        expect(text).not.toContain("Sealed until the end")
        const result = JSON.parse(text) as { _tag: string }
        if (result._tag !== "Next") {
          expect(result._tag).toBe("Sealed")
          return
        }
      }
    }
    const total = async () =>
      (await json<{ official: { total: number } }>(await get(`/api/calibration-stats/opinion/${id}`))).official.total
    const articleSession = await openEnd()
    await readIn(articleSession, "opinion", id)
    const editSession = await openEnd()
    await readIn(editSession, "opinion_edit", edit)
    // Nothing on the article's page or its stats says it was read.
    expect(await total()).toBe(0)
    expect((await detail(id, proposer)).myEdits[0]).toMatchObject({ id: edit, readings: 0 })
    for (const viewer of ["", reader, author]) {
      expect(await (await get(`/api/opinion/articles/${id}`, viewer)).text()).not.toMatch(/sealed-reader|"readings":[1-9]/)
    }
    for (const session of [articleSession, editSession]) {
      expect((await api.send("POST", `/api/calibration-sessions/${session}/end`, {}, { cookie: reader })).status).toBe(200)
    }
    expect(await total()).toBe(1)
    expect((await detail(id, proposer)).myEdits[0]).toMatchObject({ id: edit, readings: 1 })
  })

  it("never applies others' edits to an article while a moderator has it unpublished", async () => {
    const { id } = await create(author, { title: "Held while removed" })
    const proposer = await api.quickMember("held-proposer@example.com")
    const { id: edit } = await json<{ id: string }>(await api.send("POST", `/api/opinion/articles/${id}/edits`, {
      title: "Changed while removed",
      body: "Text that must not reach an article a moderator took down."
    }, { cookie: proposer }))
    const readers = await Promise.all(Array.from({ length: EDIT_READINGS }, (_, i) => api.quickMember(`held${i}@example.com`)))
    for (const reader of readers) await readItem(reader, "opinion_edit", edit, 420)
    // The last reading has finished but no one has viewed the article since:
    // the moderator takes it down first.
    expect((await api.send("PUT", `/api/opinion/articles/${id}/moderation`, { removed: true }, { cookie: admin })).status).toBe(200)
    expect(await detail(id, admin)).toMatchObject({ title: "Held while removed", status: "removed" })
    const status = async () =>
      (await api.db.prepare("SELECT status FROM opinion_edits WHERE id = ?").bind(edit).first<{ status: string }>())!.status
    expect(await status()).toBe("proposed")
    // Once it's published again, the decision the readings made stands.
    expect((await api.send("PUT", `/api/opinion/articles/${id}/moderation`, { removed: false }, { cookie: admin })).status).toBe(200)
    expect(await detail(id)).toMatchObject({ title: "Changed while removed" })
    expect(await status()).toBe("accepted")
  })

  it("leaves an edit undecided when its article is unpublished between reading the open edits and deciding them", async () => {
    const { Effect } = await import("effect")
    const { Env } = await import("./Env.ts")
    const { settleEdits } = await import("./calibration/opinions.ts")
    const readers = await Promise.all(Array.from({ length: EDIT_READINGS }, (_, i) => api.quickMember(`race${i}@example.com`)))
    const proposer = await api.quickMember("race-proposer@example.com")
    const status = async (edit: string) =>
      (await api.db.prepare("SELECT status FROM opinion_edits WHERE id = ?").bind(edit).first<{ status: string }>())!.status
    for (const [level, decided] of [[420, "accepted"], [50, "declined"]] as const) {
      const { id } = await create(author, { title: `Raced at ${level}` })
      const { id: edit } = await json<{ id: string }>(await api.send("POST", `/api/opinion/articles/${id}/edits`, {
        title: `Raced at ${level}, revised`,
        body: "Text decided only while its article is published."
      }, { cookie: proposer }))
      for (const reader of readers) await readItem(reader, "opinion_edit", edit, level)
      // A moderator takes the article down after settleEdits has read the
      // open edits and before it decides one.
      const db = new Proxy(api.db, {
        get: (target, key) =>
          key === "batch"
            ? async (statements: Array<D1PreparedStatement>) => {
              await target.prepare("UPDATE opinion_articles SET status = 'removed' WHERE id = ?").bind(id).run()
              return target.batch(statements)
            }
            : Reflect.get(target, key, target)
      })
      await Effect.runPromise(settleEdits(id).pipe(Effect.provideService(Env, { ...api.env, db })))
      expect(await status(edit)).toBe("proposed")
      expect(await detail(id, admin)).toMatchObject({ title: `Raced at ${level}`, status: "removed" })
      expect((await api.send("PUT", `/api/opinion/articles/${id}/moderation`, { removed: false }, { cookie: admin })).status).toBe(200)
      await detail(id)
      expect(await status(edit)).toBe(decided)
    }
  })
})
