// The shared calibration data: aggregate stats for an item (step 5), which
// the histograms on articles and reference pages draw (step 6).
//
// One shared dataset: every real reading, read straight from `readings`
// (practice never joins it). Only counts leave here, grouped by range and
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
import { Effect } from "effect"
import {
  type CalibrationStats,
  type Histogram,
  PUBLIC_READINGS_LIMIT,
  type PublicReading,
  type StatsFilters,
  StatsUnavailable,
  type TaggedHistogram
} from "#domain/CalibrationStats"
import { FIRST_THRESHOLD, PRECISIONS } from "#domain/narrowing"
import { findTopic } from "../catalog/catalog.ts"
import { all } from "../Env.ts"
import { PUBLIC_NAME } from "../publicName.ts"
import { OFFICIAL, REVEALED_NOW } from "./rules.ts"

// Readings that finished in one range at one precision, and how many.
export interface RangeCount {
  readonly precision: number
  readonly lo: number
  readonly hi: number
  readonly count: number
}

// The histogram of a set of readings. The above/below view counts every
// reading, at every precision: each one's first step asked about 200, so
// each finished above it (lo >= 200) or below it (hi <= 200). Each
// resolution's view counts only readings made at that precision. Every
// precision a tester can choose is listed, coarsest first, empty ones too;
// a precision found only in older readings follows.
export const histogram = (ranges: ReadonlyArray<RangeCount>): Histogram => {
  const sum = (rows: ReadonlyArray<RangeCount>) => rows.reduce((n, row) => n + row.count, 0)
  const above = sum(ranges.filter((row) => row.lo >= FIRST_THRESHOLD))
  const below = sum(ranges.filter((row) => row.lo < FIRST_THRESHOLD && row.hi <= FIRST_THRESHOLD))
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
  topic: (ref) => findTopic(ref)?.id ?? null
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
    REVEALED_NOW
  ]
  const binds: Array<unknown> = [kind, ref]
  if (filters.audience === "signedIn") conditions.push("r.signed_in = 1")
  if (filters.audience === "signedOut") conditions.push("r.signed_in = 0")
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
    const { where, binds } = whereFor(kind, canonical, filters)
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
    const official = groups.filter((group) => group.official === 1)
    const tagged = groups.filter((group) => group.official !== 1)
    const taggedHistogram: TaggedHistogram | null = filters.tagged === "include"
      ? {
        ...histogram(tagged),
        baselineFailed: tagged.filter((group) => group.tag_baseline === 1).reduce((n, group) => n + group.count, 0),
        permissionNo: tagged.filter((group) => group.tag_permission === 1).reduce((n, group) => n + group.count, 0)
      }
      : null
    const publicRows = yield* all<{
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
    const publicReadings = publicRows.map((row): PublicReading => ({ ...row, official: row.official === 1 }))
    return {
      item: { kind, ref: canonical },
      filters,
      official: histogram(official),
      tagged: taggedHistogram,
      publicReadings
    } satisfies CalibrationStats
  })
