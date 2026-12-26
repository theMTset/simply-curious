// Opinion articles as calibration items (Matt, 2026-12-18).
//
// - An article whose author chose "Have this article calibrated" is an item
//   of kind "opinion" (ref: opinion_articles.id) while it is published. Its
//   words are "“{title}” calibrates above N. (opinion <id>)", sealed in the
//   envelope like any item. It joins a real session's less-calibrated pool
//   (`opinionCandidates`), drawn at random by the server, never by its own
//   author. Its readings go to item_stats and to its histogram like a
//   topic's, counted only once revealed (stats.ts).
// - A proposed edit (opinion_edits) is an item of kind "opinion_edit":
//   "“This edit improves {title}” calibrates above N. (opinion edit <id>)".
//   It joins the pool while it is proposed, never for its proposer, the
//   article's author, or a member who has read it before. `settleEdits`
//   decides it once EDIT_READINGS different members (official, revealed
//   readings, REVEALED_NOW, so a reading still sealed in a session revealed
//   at the end can't count) have read it: a median of at least EDIT_BAR
//   accepts it and applies it to the article, if the article hasn't
//   changed since; otherwise it is declined. It runs when someone views
//   the article and before each draw, so the engine needs no hook.
import { Effect } from "effect"
import { EDIT_BAR, EDIT_READINGS } from "#domain/Opinion"
import { wordStatement } from "#domain/narrowing"
import { all, batch, type Env, first } from "../Env.ts"
import type { Candidates } from "./items.ts"
import { OFFICIAL, REVEALED_NOW } from "./rules.ts"

export const OPINION_TEMPLATE = "“{thing}” calibrates {dir} {n}."
export const EDIT_STATEMENT = "This edit improves {title}"
export const EDIT_TEMPLATE = `“${EDIT_STATEMENT.replace("{title}", "{thing}")}” calibrates {dir} {n}.`

const calibratedTitle = (ref: string) =>
  first<{ title: string }>(
    "SELECT title FROM opinion_articles WHERE id = ? AND status = 'published' AND calibrate = 1",
    ref
  )

export const wordOpinion = (ref: string, above: boolean, threshold: number) =>
  calibratedTitle(ref).pipe(Effect.map((row) =>
    row === null ? null : `${wordStatement(OPINION_TEMPLATE, row.title, above, threshold)} (opinion ${ref})`
  ))

export const revealOpinion = (ref: string) =>
  first<{ title: string }>("SELECT title FROM opinion_articles WHERE id = ? AND status = 'published'", ref).pipe(
    Effect.map((row) => row === null ? null : { thing: `“${row.title}”, an opinion article`, reference: null })
  )

const proposedEdit = (ref: string) =>
  first<{ title: string }>(
    `SELECT a.title FROM opinion_edits e JOIN opinion_articles a ON a.id = e.article_id
     WHERE e.id = ? AND e.status = 'proposed' AND a.status = 'published'`,
    ref
  )

export const wordEdit = (ref: string, above: boolean, threshold: number) =>
  proposedEdit(ref).pipe(Effect.map((row) =>
    row === null ? null : `${wordStatement(EDIT_TEMPLATE, row.title, above, threshold)} (opinion edit ${ref})`
  ))

export const revealEdit = (ref: string) =>
  first<{ title: string }>(
    "SELECT a.title FROM opinion_edits e JOIN opinion_articles a ON a.id = e.article_id WHERE e.id = ? AND a.status = 'published'",
    ref
  ).pipe(Effect.map((row) => row === null ? null : { thing: `A proposed edit of “${row.title}”`, reference: null }))

// Published articles their authors chose to calibrate, but never the
// tester's own.
export const opinionCandidates = (tester: string | null): Candidates => ({
  kind: "opinion",
  refs: all<{ id: string }>(
    `SELECT id FROM opinion_articles WHERE status = 'published' AND calibrate = 1
       AND (author_id IS NULL OR author_id IS NOT ?)`,
    tester
  ).pipe(Effect.map((rows) => rows.map((row) => row.id)))
})

// Edits still being decided that the tester may read: not their own, not
// of their own article, and not one they've read before.
export const editCandidates = (tester: string | null): Candidates => ({
  kind: "opinion_edit",
  refs: Effect.gen(function*() {
    yield* settleEdits()
    const rows = yield* all<{ id: string }>(
      `SELECT e.id FROM opinion_edits e JOIN opinion_articles a ON a.id = e.article_id
       WHERE e.status = 'proposed' AND a.status = 'published'
         AND e.user_id IS NOT ? AND (a.author_id IS NULL OR a.author_id IS NOT ?)
         AND NOT EXISTS (SELECT 1 FROM readings r WHERE r.item_kind = 'opinion_edit' AND r.item_ref = e.id AND r.user_id = ?)`,
      tester,
      tester,
      tester
    )
    return rows.map((row) => row.id)
  })
})

export const median = (values: ReadonlyArray<number>): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

// Each edit's counted readings: official, revealed, finished readings, one
// per member (their first), never by the proposer or the article's author.
export const editReadings = (ids: ReadonlyArray<string>) =>
  Effect.gen(function*() {
    const out = new Map<string, Array<number>>()
    if (ids.length === 0) return out
    const rows = yield* all<{ ref: string; lo: number; hi: number; user_id: string }>(
      `SELECT r.item_ref AS ref, r.lo AS lo, r.hi AS hi, r.user_id AS user_id
       FROM readings r LEFT JOIN calibration_sessions cs ON cs.id = r.session_id
         JOIN opinion_edits e ON e.id = r.item_ref JOIN opinion_articles a ON a.id = e.article_id
       WHERE r.item_kind = 'opinion_edit' AND r.done = 1 AND ${OFFICIAL} AND ${REVEALED_NOW}
         AND r.item_ref IN (SELECT value FROM json_each(?))
         AND r.user_id <> e.user_id AND (a.author_id IS NULL OR r.user_id <> a.author_id)
       ORDER BY r.finished_at, r.rowid`,
      JSON.stringify(ids)
    )
    const counted = new Set<string>()
    for (const row of rows) {
      const key = JSON.stringify([row.ref, row.user_id])
      if (counted.has(key)) continue
      counted.add(key)
      out.set(row.ref, [...(out.get(row.ref) ?? []), (row.lo + row.hi) / 2])
    }
    return out
  })

// The article (bound by id) is published now, checked inside each deciding
// statement, so an article unpublished after the open edits were read
// leaves them undecided.
const PUBLISHED = "EXISTS (SELECT 1 FROM opinion_articles WHERE id = ? AND status = 'published')"

// Decides every proposed edit (of one article, when given) that has its
// readings, while its article is published: a draft or an article a
// moderator unpublished is never changed by others' edits (they wait until
// it is published again). An accepted edit replaces the article's title and body in the
// same batch, only while the article is unchanged since it was proposed
// and the edit is still proposed; the article's other proposals are then
// outdated, since they were made against the old text. Safe to run any
// time, and concurrently.
export const settleEdits = (articleId?: string): Effect.Effect<void, never, Env> =>
  Effect.gen(function*() {
    const open = yield* all<{ id: string; article_id: string; title: string; body: string; base_updated_at: string }>(
      `SELECT e.id, e.article_id, e.title, e.body, e.base_updated_at
       FROM opinion_edits e JOIN opinion_articles a ON a.id = e.article_id
       WHERE e.status = 'proposed' AND a.status = 'published' ${articleId === undefined ? "" : "AND e.article_id = ?"}
       ORDER BY e.created_at, e.rowid`,
      ...(articleId === undefined ? [] : [articleId])
    )
    if (open.length === 0) return
    const readings = yield* editReadings(open.map((e) => e.id))
    for (const edit of open) {
      const mids = readings.get(edit.id) ?? []
      if (mids.length < EDIT_READINGS) continue
      const at = new Date().toISOString()
      if (median(mids) >= EDIT_BAR) {
        const [applied] = yield* batch([
          {
            sql: `UPDATE opinion_articles SET title = ?, body = ?, updated_at = ?
                  WHERE id = ? AND updated_at = ? AND body IS NOT NULL AND status = 'published'
                    AND EXISTS (SELECT 1 FROM opinion_edits WHERE id = ? AND status = 'proposed')`,
            binds: [edit.title, edit.body, at, edit.article_id, edit.base_updated_at, edit.id]
          },
          {
            // Not applied because the article was unpublished meanwhile:
            // it stays proposed, to be decided once published again.
            sql: `UPDATE opinion_edits SET status = CASE WHEN changes() = 1 THEN 'accepted' ELSE 'outdated' END, decided_at = ?
                  WHERE id = ? AND status = 'proposed' AND (changes() = 1 OR ${PUBLISHED})`,
            binds: [at, edit.id, edit.article_id]
          }
        ])
        if (applied?.meta.changes === 1) {
          yield* batch([{
            sql: "UPDATE opinion_edits SET status = 'outdated', decided_at = ? WHERE article_id = ? AND status = 'proposed'",
            binds: [at, edit.article_id]
          }])
        }
      } else {
        yield* batch([{
          sql: `UPDATE opinion_edits SET status = 'declined', decided_at = ? WHERE id = ? AND status = 'proposed' AND ${PUBLISHED}`,
          binds: [at, edit.id, edit.article_id]
        }])
      }
    }
  })
