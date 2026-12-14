// Description calibration (PORT-PLAN phase 5b step 8): topic editor edits
// saved as proposed descriptions, read as calibration items of their own
// kind, and approved by the default rule (domain/Descriptions.ts).
//
// - A description is an item of kind "description"; its ref is its row in
//   `descriptions`. Each step's words are "“This description describes
//   {title} well” calibrates above N.", with the description's id, so a
//   version B envelope seals which description is meant. Its readings are
//   kept apart from the topic's own level: they're filed under the
//   description, never under the topic, so they never reach the topic's
//   histogram or its item_stats.
// - Priority (`descriptionPriority`): a real session draws descriptions
//   first while any need readings, at random among them. A topic needs
//   readings while it has a proposed edit and either its current
//   description has fewer than APPROVAL_READINGS official readings (then
//   only the current description is drawn: it is drawn first) or some of
//   its proposals have fewer (then those proposals are drawn). Once none
//   need readings, or the session has read them all, the session draws
//   topics from the less-calibrated pool as before.
// - Approval (`settle`): counts only official readings whose item has been
//   revealed (REVEALED_NOW), so neither an approval nor a proposal's count
//   can unseal a reading still sealed in a session revealed at the end.
import { Effect, Schema } from "effect"
import { Article, canonicalJson, fingerprint } from "#domain/Article"
import {
  APPROVAL_READINGS,
  DescriptionUnavailable,
  InvalidDescription,
  MAX_DESCRIPTION_BYTES,
  MAX_OPEN_PROPOSALS,
  type Proposal,
  PROPOSALS_PER_HOUR,
  TooManyProposals
} from "#domain/Descriptions"
import { isEditOf } from "#domain/editor"
import { wordStatement } from "#domain/narrowing"
import { findArticle, hasArticle } from "../catalog/articles.ts"
import { findTopic } from "../catalog/catalog.ts"
import { all, batch, Env, first, run } from "../Env.ts"
import { randomHex } from "../tokens.ts"
import { OFFICIAL, REVEALED_NOW } from "./rules.ts"

export const DESCRIPTION_STATEMENT = "This description describes {title} well"
export const DESCRIPTION_TEMPLATE = `“${DESCRIPTION_STATEMENT.replace("{title}", "{thing}")}” calibrates {dir} {n}.`

interface DescriptionRow {
  readonly id: string
  readonly topic_id: string
  readonly body: string | null
  readonly author_user_id: string | null
  readonly status: string
  readonly created_at: string
}

const now = () => new Date().toISOString()

const titleOf = (topicId: string): string | null => {
  const topic = findTopic(topicId)
  return topic === undefined || topic.id !== topicId ? null : topic.title
}

// The step's words for a description. Every description is worded the same
// for its topic, so its id names which one: version B seals it.
export const wordDescription = (ref: string, above: boolean, threshold: number) =>
  first<{ topic_id: string }>("SELECT topic_id FROM descriptions WHERE id = ?", ref).pipe(Effect.map((row) => {
    const title = row === null ? null : titleOf(row.topic_id)
    return title === null ? null : `${wordStatement(DESCRIPTION_TEMPLATE, title, above, threshold)} (description ${ref})`
  }))

// A finished description reading, named.
export const revealDescription = (ref: string) =>
  first<{ topic_id: string; body_null: number }>(
    "SELECT topic_id, body IS NULL AS body_null FROM descriptions WHERE id = ?",
    ref
  ).pipe(Effect.map((row) => {
    const title = row === null ? null : titleOf(row.topic_id)
    if (row === null || title === null) return null
    return {
      thing: row.body_null === 1 ? `The article text of ${title}` : `A proposed edit of the article on ${title}`,
      reference: null
    }
  }))

// Each description's official readings whose item has been revealed, as the
// midpoint of each finished range, for the descriptions given. A signed-in
// member counts once per description (their first reading), so no one
// member can make up a description's readings alone, and not at all while
// they wrote one of the topic's open descriptions (current or proposed):
// they have a stake in which one wins.
const revealedMidpoints = (ids: ReadonlyArray<string>) =>
  Effect.gen(function*() {
    const out = new Map<string, Array<number>>()
    if (ids.length === 0) return out
    const rows = yield* all<{ ref: string; lo: number; hi: number; user_id: string | null }>(
      `SELECT r.item_ref AS ref, r.lo AS lo, r.hi AS hi, r.user_id AS user_id
       FROM readings r LEFT JOIN calibration_sessions cs ON cs.id = r.session_id
         JOIN descriptions d ON d.id = r.item_ref
       WHERE r.item_kind = 'description' AND r.done = 1 AND ${OFFICIAL} AND ${REVEALED_NOW}
         AND r.item_ref IN (SELECT value FROM json_each(?))
         AND (r.user_id IS NULL OR NOT EXISTS (
           SELECT 1 FROM descriptions a
           WHERE a.topic_id = d.topic_id AND a.status IN ('current', 'proposed') AND a.author_user_id = r.user_id
         ))
       ORDER BY r.finished_at, r.rowid`,
      JSON.stringify(ids)
    )
    const counted = new Set<string>()
    for (const row of rows) {
      if (row.user_id !== null) {
        const key = JSON.stringify([row.ref, row.user_id])
        if (counted.has(key)) continue
        counted.add(key)
      }
      out.set(row.ref, [...(out.get(row.ref) ?? []), (row.lo + row.hi) / 2])
    }
    return out
  })

export const median = (values: ReadonlyArray<number>): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

// Open descriptions (current and proposed) of every topic with a proposal.
const openDescriptions = (topicId?: string) =>
  all<DescriptionRow>(
    `SELECT * FROM descriptions WHERE status IN ('current', 'proposed')
       AND topic_id IN (SELECT topic_id FROM descriptions WHERE status = 'proposed')
       ${topicId === undefined ? "" : "AND topic_id = ?"}
     ORDER BY created_at, rowid`,
    ...(topicId === undefined ? [] : [topicId])
  )

// The descriptions a real session should read first, per the rule above.
// A signed-in tester never draws the descriptions of a topic they wrote an
// open description of (a proposal, or the current approved edit): they know
// its text and have a stake in which one wins. Nor do
// they draw a description they have read before, in any session: each
// member reads a description once.
export const descriptionsNeedingReadings = (tester: string | null) =>
  Effect.gen(function*() {
    const rows = yield* openDescriptions()
    const counts = yield* revealedMidpoints(rows.map((row) => row.id))
    const count = (id: string) => counts.get(id)?.length ?? 0
    const readBefore = new Set(
      tester === null ? [] : (yield* all<{ ref: string }>(
        "SELECT DISTINCT item_ref AS ref FROM readings WHERE user_id = ? AND item_kind = 'description'",
        tester
      )).map((row) => row.ref)
    )
    const byTopic = new Map<string, Array<DescriptionRow>>()
    for (const row of rows) byTopic.set(row.topic_id, [...(byTopic.get(row.topic_id) ?? []), row])
    const out: Array<string> = []
    for (const [topicId, own] of byTopic) {
      if (titleOf(topicId) === null) continue
      if (tester !== null && own.some((row) => row.author_user_id === tester)) continue
      const current = own.find((row) => row.status === "current")
      if (current === undefined) continue
      if (count(current.id) < APPROVAL_READINGS) {
        if (!readBefore.has(current.id)) out.push(current.id)
      } else {
        for (const row of own) {
          if (row.status === "proposed" && count(row.id) < APPROVAL_READINGS && !readBefore.has(row.id)) out.push(row.id)
        }
      }
    }
    return out
  })

// Applies the approval rule to a topic: the proposal with the highest
// median above the current description's, each from at least
// APPROVAL_READINGS official revealed readings, becomes current (the
// earliest wins a tie between proposals), and the current one is retired.
// A tie with the current description keeps it. Safe to run any time, and
// concurrently: the swap is one transaction, and each half applies only
// while the current row is still current and the winner still proposed, so
// the topic always has exactly one current description.
export const settle = (topicId: string) =>
  Effect.gen(function*() {
    const rows = yield* openDescriptions(topicId)
    const current = rows.find((row) => row.status === "current")
    if (current === undefined) return false
    const mids = yield* revealedMidpoints(rows.map((row) => row.id))
    const currentMids = mids.get(current.id) ?? []
    if (currentMids.length < APPROVAL_READINGS) return false
    const bar = median(currentMids)
    let best: { row: DescriptionRow; median: number } | null = null
    for (const row of rows) {
      const own = mids.get(row.id) ?? []
      if (row.status !== "proposed" || own.length < APPROVAL_READINGS) continue
      const m = median(own)
      if (m > bar && (best === null || m > best.median)) best = { row, median: m }
    }
    if (best === null) return false
    const at = now()
    const [retired, approved] = yield* batch([
      {
        sql: `UPDATE descriptions SET status = 'retired', retired_at = ?
              WHERE id = ? AND status = 'current' AND EXISTS (SELECT 1 FROM descriptions WHERE id = ? AND status = 'proposed')`,
        binds: [at, current.id, best.row.id]
      },
      {
        sql: `UPDATE descriptions SET status = 'current', approved_at = ?
              WHERE id = ? AND status = 'proposed'
                AND NOT EXISTS (SELECT 1 FROM descriptions WHERE topic_id = ? AND status = 'current')`,
        binds: [at, best.row.id, topicId]
      }
    ])
    return retired!.meta.changes === 1 && approved!.meta.changes === 1
  })

// Settles the topics of the given description readings' items.
export const settleItems = (refs: ReadonlyArray<string>) =>
  Effect.gen(function*() {
    if (refs.length === 0) return
    const topics = yield* all<{ topic_id: string }>(
      "SELECT DISTINCT topic_id FROM descriptions WHERE id IN (SELECT value FROM json_each(?))",
      JSON.stringify(refs)
    )
    for (const { topic_id } of topics) yield* settle(topic_id)
  })

const unavailable = new DescriptionUnavailable({ message: "This topic has no article to describe." })

// The topic's catalog id, when it has a written article.
const articleTopic = (identity: string) => {
  const topic = findTopic(identity)
  return topic !== undefined && hasArticle(topic.id) ? topic.id : null
}

// The original article, read from the site's static files and checked
// against the catalog's hash.
const originalArticle = (topicId: string) =>
  Effect.gen(function*() {
    const ref = findArticle(topicId)
    if (ref === undefined) return yield* unavailable
    const env = yield* Env
    const raw = yield* Effect.promise(() => env.readAsset(ref.asset).catch(() => null))
    if (raw === null || (yield* fingerprint(raw)) !== ref.hash) {
      return yield* new DescriptionUnavailable({ message: "The article couldn't be checked just now. Please try again." })
    }
    return yield* Schema.decodeUnknownEffect(Article)(raw).pipe(Effect.mapError(() => unavailable))
  })

// The topic's current description row, made (as the original article, body
// NULL) when there isn't one yet.
const ensureCurrent = (topicId: string) =>
  Effect.gen(function*() {
    yield* run(
      `INSERT OR IGNORE INTO descriptions (id, topic_id, body, author_user_id, status, created_at)
       VALUES (?, ?, NULL, NULL, 'current', ?)`,
      randomHex(16),
      topicId,
      now()
    )
    return (yield* first<DescriptionRow>("SELECT * FROM descriptions WHERE topic_id = ? AND status = 'current'", topicId))!
  })

// The topic's current description: the approved edit, or null while it's
// the original article.
export const currentDescription = (identity: string) =>
  Effect.gen(function*() {
    const topicId = articleTopic(identity)
    if (topicId === null) return yield* unavailable
    const row = yield* first<{ body: string | null }>(
      "SELECT body FROM descriptions WHERE topic_id = ? AND status = 'current'",
      topicId
    )
    if (row === null || row.body === null) return { body: null }
    return { body: yield* Schema.decodeUnknownEffect(Article)(JSON.parse(row.body)).pipe(Effect.orDie) }
  })

// How many of the person's proposals for other topics are still being
// calibrated. A proposal that has its readings, beside a current
// description that has its own, is decided ("kept" when it didn't win), so
// it no longer takes up one of the person's open proposals.
const stillCalibrating = (userId: string, exceptTopic: string) =>
  Effect.gen(function*() {
    const open = yield* all<{ id: string; topic_id: string }>(
      "SELECT id, topic_id FROM descriptions WHERE author_user_id = ? AND status = 'proposed' AND topic_id <> ?",
      userId,
      exceptTopic
    )
    if (open.length === 0) return 0
    const currents = yield* all<{ id: string; topic_id: string }>(
      "SELECT id, topic_id FROM descriptions WHERE status = 'current' AND topic_id IN (SELECT value FROM json_each(?))",
      JSON.stringify(open.map((row) => row.topic_id))
    )
    const currentOf = new Map(currents.map((row) => [row.topic_id, row.id]))
    const mids = yield* revealedMidpoints([...open.map((row) => row.id), ...currents.map((row) => row.id)])
    const ready = (id: string | undefined) => id !== undefined && (mids.get(id)?.length ?? 0) >= APPROVAL_READINGS
    return open.filter((row) => !(ready(row.id) && ready(currentOf.get(row.topic_id)))).length
  })

// Saves a signed-in person's edit of the topic's article as a proposed
// description. It must change only the editable text of the original, and
// differ from the current description. It withdraws their earlier proposal
// for the topic.
export const propose = (userId: string, identity: string, body: Article) =>
  Effect.gen(function*() {
    const topicId = articleTopic(identity)
    if (topicId === null) return yield* unavailable
    const json = canonicalJson(body)
    if (new TextEncoder().encode(json).length > MAX_DESCRIPTION_BYTES) {
      return yield* new InvalidDescription({ message: "This edit is too long to save." })
    }
    const original = yield* originalArticle(topicId)
    if (!isEditOf(body, original)) {
      return yield* new InvalidDescription({ message: "An edit can change only the article's editable text." })
    }
    const current = yield* ensureCurrent(topicId)
    if (json === canonicalJson(current.body === null ? original : JSON.parse(current.body))) {
      return yield* new InvalidDescription({ message: "This matches the current description. Change something, then propose it." })
    }
    const hourAgo = new Date(Date.now() - 3600_000).toISOString()
    const recent = yield* first<{ n: number }>(
      "SELECT COUNT(*) AS n FROM descriptions WHERE author_user_id = ? AND created_at > ?",
      userId,
      hourAgo
    )
    if ((recent?.n ?? 0) >= PROPOSALS_PER_HOUR) {
      return yield* new TooManyProposals({ message: "That's a lot of proposals for one hour. Come back soon to propose more." })
    }
    if ((yield* stillCalibrating(userId, topicId)) >= MAX_OPEN_PROPOSALS) {
      return yield* new TooManyProposals({
        message: `You have ${MAX_OPEN_PROPOSALS} proposals being calibrated. Once one is decided, you can propose another.`
      })
    }
    const at = now()
    yield* run(
      "UPDATE descriptions SET status = 'withdrawn', retired_at = ? WHERE topic_id = ? AND author_user_id = ? AND status = 'proposed'",
      at,
      topicId,
      userId
    )
    const id = randomHex(16)
    yield* run(
      "INSERT INTO descriptions (id, topic_id, body, author_user_id, status, created_at) VALUES (?, ?, ?, ?, 'proposed', ?)",
      id,
      topicId,
      JSON.stringify(body),
      userId,
      at
    )
    return { id }
  })

// The signed-in person's proposals for the topic, newest first, with where
// each stands. Counts only revealed official readings.
export const myProposals = (userId: string, identity: string) =>
  Effect.gen(function*() {
    const topicId = articleTopic(identity)
    if (topicId === null) return yield* unavailable
    const rows = yield* all<DescriptionRow & { approved_at: string | null }>(
      "SELECT * FROM descriptions WHERE topic_id = ? AND author_user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 20",
      topicId,
      userId
    )
    const current = yield* first<{ id: string }>("SELECT id FROM descriptions WHERE topic_id = ? AND status = 'current'", topicId)
    const mids = yield* revealedMidpoints([...rows.map((row) => row.id), ...(current === null ? [] : [current.id])])
    const count = (id: string) => mids.get(id)?.length ?? 0
    const currentReady = current !== null && count(current.id) >= APPROVAL_READINGS
    const proposals = rows.map((row): Proposal => ({
      id: row.id,
      createdAt: row.created_at,
      state: row.status === "current"
        ? "approved"
        : row.status === "retired"
        ? "retired"
        : row.status === "withdrawn"
        ? "withdrawn"
        : currentReady && count(row.id) >= APPROVAL_READINGS
        ? "kept"
        : "calibrating",
      readings: count(row.id),
      needed: APPROVAL_READINGS
    }))
    return { proposals }
  })
