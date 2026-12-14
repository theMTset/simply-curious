// Navigation mode (PORT-PLAN phase 5b step 7, and its default in "Defaults
// for the details left open"): a run finds the article that is highest and
// best for resolving the tester's issue.
//
// The candidates are the catalog's written articles. A run goes category,
// then subcategory, then article, skipping any stage with one option. At
// every step the stage's remaining candidates are split into two halves at
// random, columns A and B, and the tester tests the one fixed statement
// (NAVIGATION_STATEMENT) with the issue in mind: Strong keeps column A, Weak
// keeps column B. The kept column is split again, until one article is left.
//
// Blindness: both columns stay sealed until the run finds its article, as
// an item does in a calibration session, so the mind can't steer toward an
// article it recognizes. Before then a response carries only the run's id,
// the step and the sealed envelope of each column, never a candidate, a
// column's contents, the stage or how many are left. Each column is shown
// as the one envelope picture, at its fixed size, in the session's version
// of the A/B test (envelope.ts): in A it only points to the column held
// here; in B it seals a digest of the column's contents. The tester sends
// only the issue and Strong or Weak, so no candidate can be chosen.
//
// The issue is private: stored only with the run (navigation_runs.issue),
// never sent back by the run's endpoints, and never part of any shared data.
// A run makes no readings, so nothing of it reaches item_stats or the
// collective stats. Matt's decisions of 2026-12-12 and 2026-12-13: a
// signed-in member keeps their past runs (issue and article) on their own
// dashboard unless they turn it off (profiles.keep_navigation_runs, on by
// default; see `memberKeepsRuns`). Otherwise the issue is
// deleted (set to '') as the run finds its article, when the tester ends it
// (endNavigation) or once it is abandoned (ABANDONED_AFTER_MS). A
// signed-out run's issue is always deleted at its end; an unfinished run's
// issue is deleted at its end even when the member keeps runs, since only
// finished runs are listed. Matt's answers of 2026-12-13: a run that isn't
// kept (signed out, or the member doesn't keep runs) is deleted whole once
// it's a day untouched, by the sweep each new run starts (expireAbandoned);
// so is any run left unfinished, kept or not. Removing a kept run from the
// dashboard deletes the whole run (forgetRun).
import { Effect } from "effect"
import { ReadingUnavailable } from "#domain/Reading"
import { type FoundArticle, InvalidIssue, MAX_ISSUE_LENGTH, type NavigationColumn, type NavigationResult, NothingToNavigate } from "#domain/Navigation"
import { hasArticle } from "../catalog/articles.ts"
import { findTopic, topics } from "../catalog/catalog.ts"
import { all, batch, Env, first, run } from "../Env.ts"
import { randomHex, sha256 } from "../tokens.ts"
import { belongsTo, type Tester } from "./engine.ts"
import { chooseVersion, type EnvelopeVersion, envelopeFor, envelopeKey } from "./envelope.ts"

export type Stage = "category" | "subcategory" | "article"

// The written articles by category, then subcategory: catalog topic ids.
// Only categories and subcategories that hold an article are candidates.
export type ArticleTree = ReadonlyMap<string, ReadonlyMap<string, ReadonlyArray<string>>>

export const buildTree = (entries: ReadonlyArray<{ readonly id: string; readonly category: string; readonly subcategory: string }>): ArticleTree => {
  const tree = new Map<string, Map<string, Array<string>>>()
  for (const { id, category, subcategory } of entries) {
    const subs = tree.get(category) ?? new Map<string, Array<string>>()
    tree.set(category, subs)
    subs.set(subcategory, [...(subs.get(subcategory) ?? []), id])
  }
  return tree
}

// The catalog's articles, built once.
let catalogTree: ArticleTree | null = null
export const articleTree = (): ArticleTree => (catalogTree ??= buildTree(topics.filter((topic) => hasArticle(topic.id))))

// A random whole number from 0 to below `size`. Tests pass their own.
export type RandomInt = (size: number) => number
// A draw past the last whole multiple of `size` is drawn again, so every
// number is exactly as likely (no modulo bias).
export const cryptoInt: RandomInt = (size) => {
  const limit = 2 ** 32 - (2 ** 32 % size)
  for (;;) {
    const draw = crypto.getRandomValues(new Uint32Array(1))[0]!
    if (draw < limit) return draw % size
  }
}

// Splits the candidates into two halves at random: shuffled, then cut in
// two. With an odd count, which half has the extra one is random too.
export const splitHalves = <A>(candidates: ReadonlyArray<A>, random: RandomInt): readonly [ReadonlyArray<A>, ReadonlyArray<A>] => {
  const shuffled = [...candidates]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!]
  }
  const cut = Math.floor(shuffled.length / 2) + (shuffled.length % 2 === 1 ? random(2) : 0)
  return [shuffled.slice(0, cut), shuffled.slice(cut)]
}

// Where a run stands: testing two columns of a stage, or done.
export type Position =
  | {
    readonly _tag: "Testing"
    readonly stage: Stage
    readonly category: string | null
    readonly subcategory: string | null
    readonly candidates: ReadonlyArray<string>
    readonly columnA: ReadonlyArray<string>
    readonly columnB: ReadonlyArray<string>
  }
  | { readonly _tag: "Done"; readonly category: string; readonly subcategory: string; readonly article: string }

// The options of a stage, given the choices made before it.
const optionsAt = (tree: ArticleTree, stage: Stage, category: string | null, subcategory: string | null): ReadonlyArray<string> =>
  stage === "category"
    ? [...tree.keys()]
    : stage === "subcategory"
    ? [...(tree.get(category ?? "")?.keys() ?? [])]
    : tree.get(category ?? "")?.get(subcategory ?? "") ?? []

// The position with these candidates left at this stage: one left is
// chosen, and the run moves on to the next stage (so a stage with one option
// is skipped); two or more are split into columns A and B.
const settle = (
  tree: ArticleTree,
  random: RandomInt,
  stage: Stage,
  category: string | null,
  subcategory: string | null,
  candidates: ReadonlyArray<string>
): Position | null => {
  for (;;) {
    if (candidates.length === 0) return null
    if (candidates.length >= 2) {
      const [columnA, columnB] = splitHalves(candidates, random)
      return { _tag: "Testing", stage, category, subcategory, candidates, columnA, columnB }
    }
    const chosen = candidates[0]!
    if (stage === "article") {
      return category === null || subcategory === null ? null : { _tag: "Done", category, subcategory, article: chosen }
    }
    if (stage === "category") {
      category = chosen
      stage = "subcategory"
    } else {
      subcategory = chosen
      stage = "article"
    }
    candidates = optionsAt(tree, stage, category, subcategory)
  }
}

// A new run's first position: every category with an article.
export const begin = (tree: ArticleTree, random: RandomInt): Position | null =>
  settle(tree, random, "category", null, null, optionsAt(tree, "category", null, null))

// The position after Strong (column A) or Weak (column B).
export const choose = (tree: ArticleTree, random: RandomInt, position: Position, column: NavigationColumn): Position | null =>
  position._tag === "Done"
    ? null
    : settle(tree, random, position.stage, position.category, position.subcategory, column === "A" ? position.columnA : position.columnB)

interface RunRow {
  readonly id: string
  readonly session_id: string
  readonly stage: string
  readonly category: string | null
  readonly subcategory: string | null
  readonly candidates: string
  readonly column_a: string
  readonly column_b: string
  readonly step: number
  readonly result_ref: string | null
  readonly issue: string
  // The answer that moved the run to `step`: 1 Strong, 0 Weak.
  readonly last_strong: number | null
  // From the run's session.
  readonly user_id: string | null
  readonly envelope_version: string | null
  readonly ended_at: string | null
}

// A run untouched this long (no answer, no end: navigation_runs.touched_at)
// is abandoned: an unfinished one is deleted, and so is a finished one of
// someone who doesn't keep runs.
export const ABANDONED_AFTER_MS = 24 * 3600_000

// How many runs one sweep deletes at most, so opening a run stays quick; a
// backlog clears over the next few opens.
export const SWEEP_BATCH = 50

// SQL: the statement that deletes the navigation sessions with these ids
// that nothing names any more: no run (a session holds one), no reading
// and no thread (a run makes neither, so these only guard). Run it in the
// same batch as the DELETE of their runs.
const deleteOrphanedSessions = (ids: ReadonlyArray<string>) => ({
  sql: `DELETE FROM calibration_sessions WHERE id IN (${ids.map(() => "?").join(", ")}) AND mode = 'navigation' AND thread_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM navigation_runs n WHERE n.session_id = calibration_sessions.id)
        AND NOT EXISTS (SELECT 1 FROM readings r WHERE r.session_id = calibration_sessions.id)`,
  binds: ids
})

// SQL: whether the sweep deletes a run untouched since the cutoff: when it
// never finished (Matt, 2026-12-13: whatever the member's keep choice), its
// issue is gone, or its tester doesn't keep runs. A finished run without
// its issue isn't on the dashboard, so its member couldn't remove it there:
// it was finished, or its issue deleted, while keeping was off, and
// turning keeping back on doesn't keep it. `prefix` names the
// navigation_runs table in the statement ("n." or ""); `owner` is an SQL
// expression for the run's user id.
const notKept = (owner: string, prefix = "") =>
  `(${prefix}result_ref IS NULL OR ${prefix}issue = '' OR NOT ${memberKeepsRuns(owner)})`

const ownerOfRun = "(SELECT s.user_id FROM calibration_sessions s WHERE s.id = navigation_runs.session_id)"

// The sweep, run as each navigation run opens (Matt, 2026-12-13: no
// scheduled job). With `cutoff` ABANDONED_AFTER_MS before now:
// 1. Runs untouched since the cutoff that never finished, that no longer
//    hold their issue, or whose tester is signed out or doesn't keep runs,
//    are deleted whole, with their sessions (navigation sessions hold
//    nothing else: a run makes no readings).
// 2. The rest of those runs are finished runs, still holding their issue,
//    of members who keep runs (the runs their dashboard lists): they are
//    marked `kept`, so later sweeps skip them. Only such a run is ever
//    marked (a finished run never becomes unfinished, and whatever deletes
//    a kept run's issue sets `kept` back to 0 or deletes the run), so the
//    flag can't hide one the sweep should delete; migration 0014 clears it
//    on any other run an earlier sweep marked.
// 3. A run past the cutoff that this sweep's batch didn't reach is ended,
//    and loses its issue, until a later sweep deletes it.
// Each DELETE and UPDATE reads its conditions again, touched_at included,
// so a run answered since the SELECT is spared, and an answer arriving
// after the DELETE finds no run (its UPDATE changes nothing) and reads as
// unavailable. Each statement reads only the runs still to decide on, or
// live rows, through the partial indexes of migrations 0011 and 0013.
export const expireAbandoned = (at: Date = new Date()) =>
  Effect.gen(function*() {
    const cutoff = new Date(at.getTime() - ABANDONED_AFTER_MS).toISOString()
    const stale = yield* all<{ session_id: string }>(
      `SELECT n.session_id FROM navigation_runs n JOIN calibration_sessions s ON s.id = n.session_id
       WHERE n.kept = 0 AND n.touched_at < ? AND ${notKept("s.user_id", "n.")} LIMIT ?`,
      cutoff,
      SWEEP_BATCH
    )
    if (stale.length > 0) {
      const ids = stale.map((row) => row.session_id)
      const marks = ids.map(() => "?").join(", ")
      // The conditions are read again as each run is deleted, so a run
      // answered or finished, or a member turning keeping on, since the
      // SELECT is spared; a session goes only once no run or reading names
      // it.
      yield* batch([
        {
          sql: `DELETE FROM navigation_runs WHERE session_id IN (${marks}) AND kept = 0 AND touched_at < ? AND ${notKept(ownerOfRun)}`,
          binds: [...ids, cutoff]
        },
        deleteOrphanedSessions(ids)
      ])
    }
    yield* run(
      `UPDATE navigation_runs SET kept = 1 WHERE kept = 0 AND touched_at < ? AND NOT ${notKept(ownerOfRun)}`,
      cutoff
    )
    // A session opened since the cutoff can't hold a run untouched since.
    yield* run(
      `UPDATE calibration_sessions SET ended_at = ? WHERE mode = 'navigation' AND ended_at IS NULL AND created_at < ?
         AND EXISTS (SELECT 1 FROM navigation_runs n WHERE n.session_id = calibration_sessions.id AND n.touched_at < ?)`,
      at.toISOString(),
      cutoff,
      cutoff
    )
    yield* run(
      `UPDATE navigation_runs SET issue = '' WHERE issue != '' AND result_ref IS NULL
         AND EXISTS (SELECT 1 FROM calibration_sessions s WHERE s.id = navigation_runs.session_id AND s.ended_at IS NOT NULL)`
    )
  })

// SQL: whether the member with this user id keeps their runs. `userId` is
// an SQL expression (a column, or `?`, which then appears, and is bound,
// twice), null when signed out. On by default: a member with no profile row keeps
// them. The column's own default stays 0 (db/migrations/0010; SQLite can't
// change a column default without rebuilding the table), so every insert
// into profiles names keep_navigation_runs = 1 itself, and a missing row
// reads as 1 here. Signed out (null) never keeps.
export const memberKeepsRuns = (userId: string) =>
  `(${userId} IS NOT NULL AND COALESCE((SELECT keep_navigation_runs FROM profiles WHERE user_id = ${userId}), 1) = 1)`

const unavailable = new ReadingUnavailable({ message: "This navigation run has ended. Start a new one." })
const now = () => new Date().toISOString()
const isStage = (stage: string): stage is Stage => stage === "category" || stage === "subcategory" || stage === "article"
const refs = (json: string): ReadonlyArray<string> => JSON.parse(json) as ReadonlyArray<string>

// The run and its session, or null.
const loadRun = (id: string) =>
  first<RunRow>(
    `SELECT n.*, s.user_id, s.envelope_version, s.ended_at FROM navigation_runs n
     JOIN calibration_sessions s ON s.id = n.session_id WHERE n.id = ?`,
    id
  )

// The run's position, if it is still testing at `step` and belongs to the
// tester. Anything else (unknown, another tester's, finished, ended, out of
// step) reads the same, so nothing can be probed.
const testingAt = (row: RunRow | null, step: number, tester: Tester) =>
  Effect.gen(function*() {
    if (!Number.isInteger(step)) return yield* unavailable
    if (row === null || row.result_ref !== null || row.ended_at !== null || row.step !== step || !belongsTo(row.user_id, tester)) {
      return yield* unavailable
    }
    if (!isStage(row.stage)) return yield* unavailable
    const position: Position = {
      _tag: "Testing",
      stage: row.stage,
      category: row.category,
      subcategory: row.subcategory,
      candidates: refs(row.candidates),
      columnA: refs(row.column_a),
      columnB: refs(row.column_b)
    }
    return { row, position }
  })

const openRun = (id: string, step: number, tester: Tester) =>
  loadRun(id).pipe(Effect.flatMap((row) => testingAt(row, step, tester)))

// The result again, when the tester resends the answer the run last took
// because its response never arrived: the same answer (Strong or Weak) to
// the step just answered. It counts for nothing more, and names nothing the
// first response didn't. Any other answer to that step is out of step.
const resent = (row: RunRow | null, step: number, strong: boolean, tester: Tester): NavigationResult | null => {
  if (row === null || row.step !== step + 1 || row.last_strong !== (strong ? 1 : 0) || !belongsTo(row.user_id, tester)) return null
  if (row.result_ref !== null) {
    const article = foundArticle(row.result_ref)
    return article === null ? null : { _tag: "Found", article, issueKept: row.issue !== "" }
  }
  return row.ended_at === null ? { _tag: "Next", step: row.step } : null
}

// Opens a navigation run on the tester's issue, in a session of its own.
export const openNavigation = (issue: string, tester: Tester, random: RandomInt = cryptoInt) =>
  Effect.gen(function*() {
    const text = issue.trim()
    if (text.length === 0) return yield* new InvalidIssue({ message: "Write a few words about your issue to begin." })
    if (text.length > MAX_ISSUE_LENGTH) {
      return yield* new InvalidIssue({ message: `Keep your issue to ${MAX_ISSUE_LENGTH} characters or fewer.` })
    }
    yield* expireAbandoned()
    const position = begin(articleTree(), random)
    if (position === null || position._tag !== "Testing") {
      return yield* new NothingToNavigate({ message: "There are no articles to navigate just now. Please try again later." })
    }
    const sessionId = randomHex(16)
    const created = now()
    yield* run(
      `INSERT INTO calibration_sessions (id, user_id, signed_in, kind, mode, precision, item_count, deck, blind, reveal,
         envelope_version, created_at)
       VALUES (?, ?, ?, 'real', 'navigation', 0, 1, NULL, 1, 'each', ?, ?)`,
      sessionId,
      tester?.id ?? null,
      tester === null ? 0 : 1,
      chooseVersion(yield* Env),
      created
    )
    const id = randomHex(16)
    yield* run(
      `INSERT INTO navigation_runs (id, session_id, issue, stage, category, subcategory, candidates, column_a, column_b, step, created_at,
         touched_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      id,
      sessionId,
      text,
      position.stage,
      position.category,
      position.subcategory,
      JSON.stringify(position.candidates),
      JSON.stringify(position.columnA),
      JSON.stringify(position.columnB),
      created,
      created
    )
    return id
  })

// What a column's version B envelope seals: a digest of the stage and the
// column's contents, a fixed length whatever the column holds.
const sealedWords = (position: Extract<Position, { _tag: "Testing" }>, column: NavigationColumn) =>
  Effect.promise(() =>
    sha256(JSON.stringify([position.stage, [...(column === "A" ? position.columnA : position.columnB)].sort()]))
  ).pipe(Effect.map((digest) => `Navigation column ${column}: ${digest}`))

// A column at the run's current step, sealed in its envelope. The same
// picture however often it's asked for. In version B it needs the key.
export const columnPicture = (id: string, step: number, column: NavigationColumn, tester: Tester) =>
  Effect.gen(function*() {
    if (column !== "A" && column !== "B") return yield* unavailable
    const { row, position } = yield* openRun(id, step, tester)
    if (position._tag !== "Testing") return yield* unavailable
    const version: EnvelopeVersion = row.envelope_version === "B" ? "B" : "A"
    const key = envelopeKey(yield* Env)
    if (version === "B" && key === null) return yield* unavailable
    return yield* envelopeFor(version, `navigation:${row.id}:${column}`, row.step, yield* sealedWords(position, column), key)
  })

// Records Strong (column A) or Weak (column B) for the step. Each answer
// claims the step it answers, so two answers to one step can't both count;
// the same answer resent (its response lost) gets the same result again.
// The kept column is split again at random, or, when one article is left,
// the run is finished and the article named.
export const answerNavigation = (id: string, step: number, strong: boolean, tester: Tester, random: RandomInt = cryptoInt) =>
  Effect.gen(function*() {
    const loaded = yield* loadRun(id)
    const again = resent(loaded, step, strong, tester)
    if (again !== null) return again
    const { row, position } = yield* testingAt(loaded, step, tester)
    const next = choose(articleTree(), random, position, strong ? "A" : "B")
    if (next === null) return yield* unavailable
    if (next._tag === "Testing") {
      const claimed = yield* run(
        `UPDATE navigation_runs SET stage = ?, category = ?, subcategory = ?, candidates = ?, column_a = ?, column_b = ?, step = ?,
           last_strong = ?, touched_at = ?
         WHERE id = ? AND step = ? AND result_ref IS NULL`,
        next.stage,
        next.category,
        next.subcategory,
        JSON.stringify(next.candidates),
        JSON.stringify(next.columnA),
        JSON.stringify(next.columnB),
        row.step + 1,
        strong ? 1 : 0,
        now(),
        row.id,
        row.step
      )
      if (claimed.meta.changes !== 1) return yield* unavailable
      return { _tag: "Next", step: row.step + 1 } satisfies NavigationResult
    }
    const article = foundArticle(next.article)
    if (article === null) return yield* unavailable
    const finished = now()
    // The issue is kept only for a member who keeps their runs, as the
    // choice stands when the run is claimed: read in the same statement, so
    // turning the setting off while the last answer is on its way can't
    // leave the issue behind (forgetFinishedRuns covers the claim's other
    // side).
    const claimed = yield* run(
      `UPDATE navigation_runs SET stage = 'done', category = ?, subcategory = ?, candidates = ?, column_a = '[]', column_b = '[]',
         step = ?, last_strong = ?, result_ref = ?, finished_at = ?, touched_at = ?,
         issue = CASE WHEN ${memberKeepsRuns("?")} THEN issue ELSE '' END
       WHERE id = ? AND step = ? AND result_ref IS NULL`,
      next.category,
      next.subcategory,
      JSON.stringify([next.article]),
      row.step + 1,
      strong ? 1 : 0,
      next.article,
      finished,
      finished,
      // Signed out: null, so never kept.
      tester?.id ?? null,
      tester?.id ?? null,
      row.id,
      row.step
    )
    if (claimed.meta.changes !== 1) return yield* unavailable
    yield* run("UPDATE calibration_sessions SET ended_at = COALESCE(ended_at, ?) WHERE id = ?", finished, row.session_id)
    const kept = yield* first<{ issue: string }>("SELECT issue FROM navigation_runs WHERE id = ?", row.id)
    return { _tag: "Found", article, issueKept: (kept?.issue ?? "") !== "" } satisfies NavigationResult
  })

// Ends the tester's run before it finds its article, and deletes its issue.
// Anything else (unknown, another tester's, already finished or ended)
// changes nothing and reads the same.
export const endNavigation = (id: string, tester: Tester) =>
  Effect.gen(function*() {
    const row = yield* loadRun(id)
    if (row === null || row.result_ref !== null || !belongsTo(row.user_id, tester)) return
    const ended = now()
    yield* run("UPDATE calibration_sessions SET ended_at = COALESCE(ended_at, ?) WHERE id = ?", ended, row.session_id)
    yield* run("UPDATE navigation_runs SET issue = '', touched_at = ? WHERE id = ? AND result_ref IS NULL", ended, row.id)
  })

// The member's finished runs whose issue is kept, newest first: for their
// own dashboard only.
export const pastRuns = (userId: string, limit: number) =>
  Effect.gen(function*() {
    const rows = yield* all<{ id: string; issue: string; result_ref: string; finished_at: string }>(
      `SELECT n.id, n.issue, n.result_ref, n.finished_at FROM navigation_runs n
       JOIN calibration_sessions s ON s.id = n.session_id
       WHERE s.user_id = ? AND n.result_ref IS NOT NULL AND n.issue != ''
       ORDER BY n.finished_at DESC, n.rowid DESC LIMIT ?`,
      userId,
      limit
    )
    return rows.flatMap((row) => {
      const article = foundArticle(row.result_ref)
      return article === null ? [] : [{ id: row.id, issue: row.issue, article, finishedAt: row.finished_at }]
    })
  })

// Deletes one of the member's finished runs whole (Matt, 2026-12-13), with
// its navigation session. Whether it did: an unknown id, another tester's
// run and a run under way all read as not done. Ownership is checked in
// the DELETE itself, not only in the lookup that finds the session.
export const forgetRun = (userId: string, id: string) =>
  Effect.gen(function*() {
    const owned = yield* first<{ session_id: string }>(
      `SELECT n.session_id FROM navigation_runs n JOIN calibration_sessions s ON s.id = n.session_id
       WHERE n.id = ? AND n.result_ref IS NOT NULL AND s.user_id = ?`,
      id,
      userId
    )
    if (owned === null) return false
    const [deleted] = yield* batch([
      {
        sql: `DELETE FROM navigation_runs WHERE id = ? AND result_ref IS NOT NULL
                AND EXISTS (SELECT 1 FROM calibration_sessions s WHERE s.id = navigation_runs.session_id AND s.user_id = ?)`,
        binds: [id, userId]
      },
      deleteOrphanedSessions([owned.session_id])
    ])
    return deleted?.meta.changes === 1
  })

// Deletes the issues of every run of the member that has finished or ended
// (turning the keep setting off). A run under way keeps its issue until it
// finishes, when the setting deletes it. A finished run counts even before
// its session is marked ended (the step just after the claim). Every run of
// theirs goes back to the sweep (`kept` 0), which deletes each whole once
// it's a day untouched. The rows themselves aren't deleted here: Matt's
// rule for turning keeping off deletes the issues, and the sweep removes
// the rest a day after each run's last activity, as for anyone who doesn't
// keep runs.
export const forgetFinishedRuns = (userId: string) =>
  Effect.gen(function*() {
    yield* run(
      `UPDATE navigation_runs SET issue = '' WHERE issue != '' AND session_id IN (
         SELECT id FROM calibration_sessions WHERE user_id = ? AND mode = 'navigation')
         AND (result_ref IS NOT NULL
           OR session_id IN (SELECT id FROM calibration_sessions WHERE user_id = ? AND ended_at IS NOT NULL))`,
      userId,
      userId
    )
    yield* run(
      `UPDATE navigation_runs SET kept = 0 WHERE kept = 1 AND session_id IN (
         SELECT id FROM calibration_sessions WHERE user_id = ? AND mode = 'navigation')`,
      userId
    )
  })

const foundArticle = (id: string): FoundArticle | null => {
  const topic = findTopic(id)
  return topic === undefined || topic.id !== id ? null : { id: topic.id, title: topic.title }
}
