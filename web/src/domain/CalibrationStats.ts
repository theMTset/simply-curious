// The shared calibration data, as aggregate stats for an item's histograms
// (articles and reference pages, step 6).
//
// Every real reading joins one shared dataset; practice never does. Stats
// are counts only: never a reading's row, its tester, or anything that
// identifies them. The one exception is `publicReadings`: readings by
// members who chose to make theirs public (Settings), under their public
// name.
//
// Stats are split by resolution. The above/below-200 view (`split`) counts
// every reading, whatever its precision, since every reading first asks
// about 200. Each higher-resolution view counts only readings made at that
// precision, and says how many it used, so the histogram can say so.
//
// Readings with a failed baseline or a "no" on permission are never in the
// official histogram; asked for, they come apart, in `tagged`.
import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"

// Whose readings: every counted reading, or only those made by approved
// calibrators (testers a site admin approved; Matt, 2026-12-18: "Instead of
// the histogram toggle being about entered numbers, make it about approved
// calibrators"). A reading is an approved calibrator's when its tester was
// approved as it finished. It replaced the by-hand toggle, which had
// replaced the testers filter (everyone, signed in, not signed in).
export const StatsCalibrators = Schema.Literals(["all", "approved"])
export type StatsCalibrators = typeof StatsCalibrators.Type

// The "Approved calibrators" view shows a histogram only once at least this
// many different approved calibrators have readings in it; until then its
// numbers are withheld (`withheld`). While the group is small, a count could
// otherwise point at one person's readings. It is never told who is
// approved, and public readings aren't listed in that view.
export const MIN_APPROVED_TESTERS = 5

// Whether to include readings with a failed baseline or a "no" on
// permission. They're never mixed into the official histogram.
export const StatsTagged = Schema.Literals(["exclude", "include"])
export type StatsTagged = typeof StatsTagged.Type

// The envelope version of the A/B test: either, or one. Readings from
// before the envelope have none and count only under "all".
export const StatsVersion = Schema.Literals(["all", "A", "B"])
export type StatsVersion = typeof StatsVersion.Type

export const StatsFilters = Schema.Struct({
  calibrators: StatsCalibrators,
  tagged: StatsTagged,
  version: StatsVersion
})
export type StatsFilters = typeof StatsFilters.Type

export const defaultStatsFilters: StatsFilters = { calibrators: "all", tagged: "exclude", version: "all" }

// The readings that finished in one range, above lo and up to hi, or at
// one number when lo === hi (exact, or entered by hand).
export const StatsBin = Schema.Struct({ lo: Schema.Int, hi: Schema.Int, count: Schema.Int })
export type StatsBin = typeof StatsBin.Type

// One resolution's view: only readings made at this precision, binned by
// the range each finished in. `total` is how many readings it used.
export const ResolutionStats = Schema.Struct({
  precision: Schema.Int,
  total: Schema.Int,
  bins: Schema.Array(StatsBin)
})
export type ResolutionStats = typeof ResolutionStats.Type

// Above or below `threshold` (200), from every reading at every precision.
// `total` is how many readings it used.
export const SplitStats = Schema.Struct({
  threshold: Schema.Int,
  above: Schema.Int,
  below: Schema.Int,
  total: Schema.Int
})
export type SplitStats = typeof SplitStats.Type

export const Histogram = Schema.Struct({
  // Every reading counted, at every precision.
  total: Schema.Int,
  split: SplitStats,
  // Every precision a tester can choose, highest number (coarsest) first,
  // each with its own readings; empty ones too.
  resolutions: Schema.Array(ResolutionStats)
})
export type Histogram = typeof Histogram.Type

// Readings with a failed baseline or a "no" on permission, and how many of
// each (a reading can have both).
export const TaggedHistogram = Schema.Struct({
  ...Histogram.fields,
  baselineFailed: Schema.Int,
  permissionNo: Schema.Int
})
export type TaggedHistogram = typeof TaggedHistogram.Type

// A reading by a member who made their readings public, under their public
// name (their username, else their first name). The day it finished, not
// the time. `official` is false for a baseline-failed or permission-"no"
// reading, listed only when those are included. Whether a reading was
// typed in is never said: only approved calibrators can type a number, so
// it would tell others the member is approved.
export const PublicReading = Schema.Struct({
  name: Schema.String,
  lo: Schema.Int,
  hi: Schema.Int,
  precision: Schema.Int,
  finishedOn: Schema.String,
  official: Schema.Boolean
})
export type PublicReading = typeof PublicReading.Type

// The most public readings listed, newest first.
export const PUBLIC_READINGS_LIMIT = 50

export const CalibrationStats = Schema.Struct({
  item: Schema.Struct({ kind: Schema.String, ref: Schema.String }),
  filters: StatsFilters,
  official: Histogram,
  // Null unless asked for (tagged: "include").
  tagged: Schema.NullOr(TaggedHistogram),
  // Empty in the "Approved calibrators" view, so it can't name who is
  // approved.
  publicReadings: Schema.Array(PublicReading),
  // In the "Approved calibrators" view, a histogram whose readings come
  // from fewer than MIN_APPROVED_TESTERS approved calibrators is sent empty
  // and marked withheld. Always false in the "All readings" view.
  withheld: Schema.Struct({ official: Schema.Boolean, tagged: Schema.Boolean })
})
export type CalibrationStats = typeof CalibrationStats.Type

// No stats for this item: not an item with shared data (a member, a
// practice statement, an unknown kind) or no such item.
export class StatsUnavailable extends Schema.TaggedError<StatsUnavailable>()(
  "StatsUnavailable",
  { message: Schema.String },
  { httpApiStatus: 404 }
) {}

// Public: anyone can see an item's shared data. `kind` is "topic" today
// (a catalog topic, by its id or slug). Members never have stats.
export const StatsGroup = HttpApiGroup.make("stats").add(
  HttpApiEndpoint.get("participation", "/calibration-participation", {
    success: Schema.Struct({ signups: Schema.Int, testers: Schema.Int })
  }),
  HttpApiEndpoint.get("itemStats", "/calibration-stats/:kind/:ref", {
    params: { kind: Schema.String, ref: Schema.String },
    query: {
      calibrators: Schema.optional(StatsCalibrators),
      tagged: Schema.optional(StatsTagged),
      version: Schema.optional(StatsVersion)
    },
    success: CalibrationStats,
    error: StatsUnavailable
  })
)

// The stats endpoint alone, for the browser. Same paths as `Api`.
export class StatsApi extends HttpApi.make("simply-curious-stats").add(StatsGroup).prefix("/api") {}
