// The shared calibration data: aggregate stats for an item (step 5), which
// the histograms on articles and reference pages draw (step 6).
//
// One shared dataset: every real reading by a signed-in tester, read
// straight from `readings` (practice and anonymous readings never join it). Only counts leave here, grouped by range and
// precision, never a reading's row or tester. Readings of members who opted
// in (profiles.readings_public) are listed too, under their public name.
//
// Rules, each kept here:
// - Only finished readings whose item may be seen now (REVEALED_NOW): a
//   reading in a session revealed at the end counts only once that session
//   has ended, so watching the stats can't unseal it. (item_stats is
//   counted as each reading finishes, sealed or not, so it is never served.)
// - Official readings (OFFICIAL) and tagged ones (a failed baseline or a
//   "no" on permission) are kept apart: tagged ones only when asked for, in
//   their own histogram.
// - Members never have stats (step 9): `STATS_KINDS` holds the kinds that
//   do, and `itemStats` refuses every other, members by name.
// - Only readings the counting rule counts (COUNTS, COUNTING_RULE in
//   rules.ts) are shown at all, tagged ones included: by default a number
//   typed in shows only when an approved calibrator typed it.
// - The "Approved calibrators" view (Matt, 2026-12-18) shows only readings
//   whose tester was an approved calibrator as it finished
//   (`readings.calibrator`). Each of its histograms is withheld (sent
//   empty) until readings from at least MIN_APPROVED_TESTERS different
//   approved calibrators are in it, and it lists no public readings, so it
//   never points at one person or says who is approved.
import { Effect } from "effect"
import {
  type CalibrationStats,
  type Histogram,
  MIN_APPROVED_TESTERS,
  PUBLIC_READINGS_LIMIT,
  type PublicReading,
  type StatsFilters,
  StatsUnavailable,
  type TaggedHistogram
} from "#domain/CalibrationStats"
import { FIRST_THRESHOLD, isAbove200, isBelow200, PRECISIONS } from "#domain/narrowing"
import { findTopic } from "../catalog/catalog.ts"
import { all, first } from "../Env.ts"
import { PUBLIC_NAME } from "../publicName.ts"
import { COUNTS, OFFICIAL, REVEALED_NOW } from "./rules.ts"

// Readings that finished in one range at one precision, and how many.
export interface RangeCount {
  readonly precision: number
  readonly lo: number
  readonly hi: number
  readonly count: number
}

// The histogram of a set of readings. The above/below view counts every
// reading, at every precision: each one's first step asked about 200, so
// each finished at 200 and above or below it (`isAbove200`, `isBelow200`
// in domain/narrowing.ts). 200 itself counts as "200 and above", as the
// view labels it: an exact 200, one entered by hand, and since 2026-12-18
// every guided range above 199 (the first statement cuts at 199, worded
// "at or above 200"). Older guided readings cut at 200, so their "up to
// 200" stays below. Each
// resolution's view counts only readings made at that precision. Every
// precision a tester can choose is listed, coarsest first, empty ones too;
// a precision found only in older readings follows.
export const histogram = (ranges: ReadonlyArray<RangeCount>): Histogram => {
  const sum = (rows: ReadonlyArray<RangeCount>) => rows.reduce((n, row) => n + row.count, 0)
  const above = sum(ranges.filter(isAbove200))
  const below = sum(ranges.filter(isBelow200))
  const precisions = [...new Set<number>([...PRECISIONS, ...ranges.map((row) => row.precision)])].sort((a, b) => b - a)
  return {
    total: sum(ranges),
    split: { threshold: FIRST_THRESHOLD, above, below, total: above + below },
    resolutions: precisions.map((precision) => {
      const bins = new Map<string, { lo: number; hi: number; count: number }>()
      for (const row of ranges) {
        if (row.precision !== precision) continue
        const key = `${row.lo}-${row.hi}`
        const bin = bins.get(key)
        bins.set(key, { lo: row.lo, hi: row.hi, count: (bin?.count ?? 0) + row.count })
      }
      const sorted = [...bins.values()].sort((a, b) => a.lo - b.lo || a.hi - b.hi)
      return { precision, total: sorted.reduce((n, bin) => n + bin.count, 0), bins: sorted }
    })
  }
}

// The kinds of item with shared stats. Never "member" (step 9: no endpoint
// returns anything of a member's level) and never "practice" (practice
// never joins the shared data). Each resolves a ref to its canonical one,
// or null when there's no such item.
const STATS_KINDS: Record<string, (ref: string) => string | null> = {
  topic: (ref) => findTopic(ref)?.id ?? null,
  // Publication and author consent are checked in itemStats.
  opinion: (ref) => /^[a-z0-9-]{1,64}$/.test(ref) ? ref : null
}

const unavailable = new StatsUnavailable({ message: "There's no calibration data for this item." })

// The SQL conditions and binds for an item's shared readings under the
// filters, on a reading `r` joined to its session `cs`.
const whereFor = (kind: string, ref: string, filters: StatsFilters) => {
  const conditions = [
    "r.item_kind = ?",
    "r.item_ref = ?",
    "r.done = 1",
    "r.practice = 0",
    // Only signed-in testers' readings (Matt, 2026-12-18: sign-in is
    // required to calibrate). Anonymous real readings made before then
    // (local or dev data) count nowhere, tagged or not.
    "r.user_id IS NOT NULL",
    REVEALED_NOW,
    // The counting rule (rules.ts): a reading it doesn't count shows
    // nowhere, not even with the tagged ones.
    COUNTS
  ]
  const binds: Array<unknown> = [kind, ref]
  // Whose readings (Matt, 2026-12-18): all, or only approved calibrators'.
  if (filters.calibrators === "approved") conditions.push("r.calibrator = 1")
  if (filters.version !== "all") {
    conditions.push("r.envelope_version = ?")
    binds.push(filters.version)
  }
  if (filters.tagged === "exclude") conditions.push(OFFICIAL)
  return { where: conditions.join(" AND "), binds }
}

const FROM = "FROM readings r LEFT JOIN calibration_sessions cs ON cs.id = r.session_id"

// An item's stats under the filters. Refuses members, practice and any
// kind without shared stats, and unknown items.
export const itemStats = (kind: string, ref: string, filters: StatsFilters) =>
  Effect.gen(function*() {
    // Members never have stats, whatever is added below (step 9).
    if (kind === "member") return yield* unavailable
    const resolve = Object.hasOwn(STATS_KINDS, kind) ? STATS_KINDS[kind]! : null
    const canonical = resolve?.(ref) ?? null
    if (canonical === null) return yield* unavailable
    if (kind === "opinion") {
      const visible = yield* first(
        "SELECT 1 FROM opinion_articles WHERE id = ? AND status = 'published' AND calibrate = 1",
        canonical
      )
      if (visible === null) return yield* unavailable
    }
    const { where, binds } = whereFor(kind, canonical, filters)
    const approvedView = filters.calibrators === "approved"
    const groups = yield* all<RangeCount & {
      readonly official: number
      readonly tag_baseline: number
      readonly tag_permission: number
    }>(
      `SELECT r.precision AS precision, r.lo AS lo, r.hi AS hi, ${OFFICIAL} AS official,
         COALESCE(r.baseline_failed, 0) AS tag_baseline, COALESCE(r.permission_no, 0) AS tag_permission, COUNT(*) AS count
       ${FROM} WHERE ${where}
       GROUP BY r.precision, r.lo, r.hi, official, tag_baseline, tag_permission`,
      ...binds
    )
    // How many different approved calibrators each histogram of the
    // approved view draws on. Asked only in that view.
    const testers = approvedView
      ? yield* all<{ official: number; testers: number }>(
        `SELECT ${OFFICIAL} AS official, COUNT(DISTINCT r.user_id) AS testers ${FROM} WHERE ${where} GROUP BY official`,
        ...binds
      )
      : []
    const tooFew = (official: boolean) =>
      approvedView && (testers.find((row) => (row.official === 1) === official)?.testers ?? 0) < MIN_APPROVED_TESTERS
    const withheld = { official: tooFew(true), tagged: filters.tagged === "include" && tooFew(false) }
    const official = withheld.official ? [] : groups.filter((group) => group.official === 1)
    const tagged = withheld.tagged ? [] : groups.filter((group) => group.official !== 1)
    const taggedHistogram: TaggedHistogram | null = filters.tagged === "include"
      ? {
        ...histogram(tagged),
        baselineFailed: tagged.filter((group) => group.tag_baseline === 1).reduce((n, group) => n + group.count, 0),
        permissionNo: tagged.filter((group) => group.tag_permission === 1).reduce((n, group) => n + group.count, 0)
      }
      : null
    // Never in the approved view: a name listed there would say the member
    // is approved.
    const publicRows = approvedView ? [] : yield* all<{
      name: string
      lo: number
      hi: number
      precision: number
      finishedOn: string
      official: number
    }>(
      `SELECT ${PUBLIC_NAME} AS name, r.lo AS lo, r.hi AS hi, r.precision AS precision,
         substr(r.finished_at, 1, 10) AS finishedOn, ${OFFICIAL} AS official
       ${FROM} JOIN profiles p ON p.user_id = r.user_id
       WHERE ${where} AND r.user_id IS NOT NULL AND p.readings_public = 1
       ORDER BY r.finished_at DESC, r.rowid DESC LIMIT ?`,
      ...binds,
      PUBLIC_READINGS_LIMIT
    )
    // Whether a reading was typed in is never said here: only approved
    // calibrators can type a number, so it would say the member is one.
    const publicReadings = publicRows.map((row): PublicReading => ({ ...row, official: row.official === 1 }))
    return {
      item: { kind, ref: canonical },
      filters,
      official: histogram(official),
      tagged: taggedHistogram,
      publicReadings,
      withheld
    } satisfies CalibrationStats
  })
