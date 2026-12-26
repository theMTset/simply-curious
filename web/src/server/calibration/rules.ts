// The rules every part of the calibration data shares: which readings are
// official (they join the collective data) and which may be seen now (their
// item is revealed). The engine, the shared stats and description approval
// (descriptions.ts) all read them from here.

// Which finished readings count toward the shared data and every approval
// (Matt, 2026-12-18: "Keep the approval rule a setting that's easy to
// change later"). This is that setting: change COUNTING_RULE below.
//
// - "guided-and-approved-by-hand" (the default, Matt's rule): guided blind
//   readings (Strong and Weak, step by step) count; a number typed in by
//   hand ("Enter a number") counts only from an approved calibrator.
// - "guided-only": only guided readings count; nothing typed in does.
// - "approved-only": only readings by approved calibrators count, guided or
//   typed in (for a panel of experienced testers, if Matt ever wants one).
//
// "Approved" is whether the tester was an approved calibrator when the
// reading finished (`readings.calibrator`, migration 0016), so approving or
// removing someone later never changes what their older readings counted
// for. It applies, through `official` and `OFFICIAL`, to item_stats (the
// less-calibrated pool), the shared stats and histograms, description
// approval (descriptions.ts), thread proposals' thresholds (proposals.ts)
// and members' bands (members.ts). A change applies at once to the stats,
// descriptions and proposals still to be decided (they're read from the
// readings each time); item_stats and members' bands were added to as each
// reading finished, so they keep what the rule said then.
export const COUNTING_RULES = ["guided-and-approved-by-hand", "guided-only", "approved-only"] as const
export type CountingRule = (typeof COUNTING_RULES)[number]
export const COUNTING_RULE: CountingRule = "guided-and-approved-by-hand"

// What the rule reads of a reading: how it finished and whether its tester
// was an approved calibrator then.
export interface Counted {
  readonly entry: string
  readonly calibrator: number
}

export const countsUnder = (rule: CountingRule, reading: Counted): boolean =>
  rule === "guided-only"
    ? reading.entry === "guided"
    : rule === "approved-only"
    ? reading.calibrator === 1
    : reading.entry === "guided" || reading.calibrator === 1

// The same rule as a SQL condition on a reading `r`.
export const countsSql = (rule: CountingRule): string =>
  rule === "guided-only"
    ? "(r.entry = 'guided')"
    : rule === "approved-only"
    ? "(r.calibrator = 1)"
    : "(r.entry = 'guided' OR r.calibrator = 1)"

export const COUNTS = countsSql(COUNTING_RULE)

// A finished reading joins the collective data (item_stats, which the
// less-calibrated pool reads, and the official stats) only when it is
// official: a real reading by a signed-in tester, with no failed baseline
// and no "no" on permission, that the counting rule above counts. Tagged
// ones (a failed baseline or a "no") are kept for the tester's own
// dashboard and the histogram toggle.
//
// Signed in (Matt, 2026-12-18: "sign-in is required to calibrate, but no
// approval is needed to be a calibrator"): the engine refuses to open a
// real session for an anonymous tester (`SignInToCalibrate`), so no new
// anonymous real reading is made. This rule is the second lock: any
// anonymous real reading made before then (local or dev data) never counts
// toward item_stats, the stats, description approval, proposal thresholds
// or members' bands.
export const official = (
  reading: Counted & {
    readonly user_id: string | null
    readonly practice: number
    readonly baseline_failed: number | null
    readonly permission_no: number | null
  }
) =>
  reading.user_id !== null && reading.practice === 0 && reading.baseline_failed !== 1 && reading.permission_no !== 1 &&
  countsUnder(COUNTING_RULE, reading)

// The same rule as a SQL condition on a reading `r`.
export const OFFICIAL =
  `(r.user_id IS NOT NULL AND r.practice = 0 AND COALESCE(r.baseline_failed, 0) = 0 AND COALESCE(r.permission_no, 0) = 0 AND ${COUNTS})`

// A SQL condition on a finished reading `r` joined to its session `cs`
// (LEFT JOIN calibration_sessions cs ON cs.id = r.session_id): its item may
// be seen. That's at once, or, in a session revealed at the end, once that
// session has ended. Sessions from before the envelope (no envelope_version)
// were stored as 'end' but named each item at its last answer, so their
// readings count as revealed. Not-blind practice has no envelope version
// either: its statements were shown openly, so they count as revealed too.
export const REVEALED_NOW =
  "(cs.id IS NULL OR cs.reveal <> 'end' OR cs.ended_at IS NOT NULL OR cs.envelope_version IS NULL)"
