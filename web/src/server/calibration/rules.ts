// The rules every part of the calibration data shares: which readings are
// official (they join the collective data) and which may be seen now (their
// item is revealed). The engine, the shared stats and description approval
// (descriptions.ts) all read them from here.

// A finished reading joins the collective data (item_stats, which the
// less-calibrated pool reads, and the official stats) only when it is
// official: a real reading, with no failed baseline and no "no" on
// permission. The others are kept, tagged, for the tester's own dashboard
// and the histogram toggle.
export const official = (
  reading: { readonly practice: number; readonly baseline_failed: number | null; readonly permission_no: number | null }
) =>
  reading.practice === 0 && reading.baseline_failed !== 1 && reading.permission_no !== 1

// The same rule as a SQL condition on a reading `r`.
export const OFFICIAL = "(r.practice = 0 AND COALESCE(r.baseline_failed, 0) = 0 AND COALESCE(r.permission_no, 0) = 0)"

// A SQL condition on a finished reading `r` joined to its session `cs`
// (LEFT JOIN calibration_sessions cs ON cs.id = r.session_id): its item may
// be seen. That's at once, or, in a session revealed at the end, once that
// session has ended. Sessions from before the envelope (no envelope_version)
// were stored as 'end' but named each item at its last answer, so their
// readings count as revealed. Not-blind practice has no envelope version
// either: its statements were shown openly, so they count as revealed too.
export const REVEALED_NOW =
  "(cs.id IS NULL OR cs.reveal <> 'end' OR cs.ended_at IS NOT NULL OR cs.envelope_version IS NULL)"
