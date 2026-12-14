// Thread proposals (phase 5b step 10): statements a thread's members
// propose for the thread's other members to calibrate.
//
// - A proposal is an item of kind "proposal"; its ref is its row in
//   `thread_proposals`. Each step's words are "“{statement}” calibrates
//   above N. (proposal <id>)", sealed in the envelope like every item.
// - Only a session calibrating that thread (calibration_sessions.thread_id)
//   draws it, and only for a member of the thread, never its proposer
//   (`threadProposals`). A member reads each proposal once, at random
//   among the sealed ones: an opened one is no longer drawn, since its
//   statement shows in the thread. One that opens while a member is still
//   reading it stays sealed to them until their reading is revealed.
// - Blind until the threshold: the statement is served to no one but its
//   proposer until `threshold` of the thread's other members have each
//   finished an official reading of it that is revealed (REVEALED_NOW, so a
//   session revealed at the end counts once it ends). `settleProposals`
//   then sets opened_at, and the statement and its results show in the
//   thread. Until then the reveal names it only as a sealed proposal, in
//   the answer, endSession and the tester's own dashboard alike.
// - Thread-scoped: proposal readings are never added to item_stats, never
//   in the shared stats (stats.ts serves topics only) or the histograms,
//   and never in a less-calibrated pool. Their results show only in the
//   thread, to whoever can read it.
import { Effect } from "effect"
import { wordStatement } from "#domain/narrowing"
import type { ProposalView } from "#domain/Threads"
import { all, first, run } from "../Env.ts"
import { PUBLIC_NAME } from "../publicName.ts"
import { isMember } from "../threadMembers.ts"
import type { Item, ItemSource } from "./items.ts"
import { OFFICIAL, REVEALED_NOW } from "./rules.ts"
import { histogram } from "./stats.ts"

export const PROPOSAL_TEMPLATE = "“{thing}” calibrates {dir} {n}."
// How a proposal reads, once its reading is finished, until it opens.
export const SEALED_PROPOSAL = "A thread proposal, sealed until it opens"

const now = () => new Date().toISOString()
const randomIndex = (size: number): number => crypto.getRandomValues(new Uint32Array(1))[0]! % size

export const wordProposal = (ref: string, above: boolean, threshold: number) =>
  first<{ statement: string }>("SELECT statement FROM thread_proposals WHERE id = ?", ref).pipe(Effect.map((row) =>
    row === null ? null : `${wordStatement(PROPOSAL_TEMPLATE, row.statement, above, threshold)} (proposal ${ref})`
  ))

// A finished proposal reading, named: its statement once the proposal has
// opened, and only that it was a sealed proposal before.
export const revealProposal = (ref: string) =>
  first<{ statement: string; opened_at: string | null }>(
    "SELECT statement, opened_at FROM thread_proposals WHERE id = ?",
    ref
  ).pipe(Effect.map((row) =>
    row === null ? null : { thing: row.opened_at === null ? SEALED_PROPOSAL : `“${row.statement}”`, reference: null }
  ))

// A proposal reading `r` (of the proposal `tp`) the viewer still has in
// hand: running as the live reading of a session that hasn't ended, or
// finished in a session revealed at the end that hasn't ended yet. Bind
// the viewer's id.
const IN_HAND = `EXISTS (SELECT 1 FROM readings r JOIN calibration_sessions cs ON cs.id = r.session_id
  WHERE r.item_kind = 'proposal' AND r.item_ref = tp.id AND r.user_id = ? AND cs.ended_at IS NULL
    AND ((r.done = 0 AND cs.reading_id = r.id) OR (r.done = 1 AND NOT ${REVEALED_NOW})))`

// A thread's proposals for one member to calibrate: only sealed ones (once
// a proposal opens, its statement shows in the thread, so a reading of it
// could no longer be blind), never their own, never one they have finished
// a reading of or are reading in another session, each pick at random.
// Nothing for someone who isn't a member.
export const threadProposals = (threadId: string, tester: string | null): ItemSource => ({
  pick: (read) =>
    Effect.gen(function*() {
      if (tester === null || !(yield* isMember(threadId, tester))) return null
      const rows = yield* all<{ id: string }>(
        `SELECT tp.id FROM thread_proposals tp
         WHERE tp.thread_id = ? AND tp.user_id <> ? AND tp.opened_at IS NULL
           AND NOT EXISTS (SELECT 1 FROM readings r WHERE r.item_kind = 'proposal' AND r.item_ref = tp.id
             AND r.user_id = ? AND r.done = 1)
           AND NOT ${IN_HAND}`,
        threadId,
        tester,
        tester,
        tester
      )
      const pool = rows.filter((row) => !read.some((r) => r.kind === "proposal" && r.ref === row.id))
      if (pool.length === 0) return null
      return { kind: "proposal", ref: pool[randomIndex(pool.length)]!.id, statementId: null } satisfies Item
    })
})

// Whether `userId` may go on reading the proposal: a member of its thread,
// and not its proposer. A member removed mid-reading can't finish it.
export const mayReadProposal = (ref: string, userId: string | null) =>
  Effect.gen(function*() {
    if (userId === null) return false
    const row = yield* first<{ thread_id: string; user_id: string }>(
      "SELECT thread_id, user_id FROM thread_proposals WHERE id = ?",
      ref
    )
    if (row === null || row.user_id === userId) return false
    return yield* isMember(row.thread_id, userId)
  })

// The readings that count toward a proposal: finished, official and
// revealed, by members other than its proposer, as `r` joined to its
// session `cs` and the proposal `tp`.
const COUNTED = `r.item_kind = 'proposal' AND r.item_ref = tp.id AND r.done = 1 AND r.user_id IS NOT NULL
  AND r.user_id <> tp.user_id AND ${OFFICIAL} AND ${REVEALED_NOW}`
const FROM = "FROM readings r LEFT JOIN calibration_sessions cs ON cs.id = r.session_id"

// Opens each proposal whose threshold is met: from now on its statement and
// results show in the thread. Run when a proposal reading finishes and when
// a session ends (a session revealed at the end counts its readings then).
// Once open, a proposal stays open.
export const settleProposals = (refs: ReadonlyArray<string>) =>
  Effect.forEach([...new Set(refs)], (ref) =>
    run(
      `UPDATE thread_proposals AS tp SET opened_at = ? WHERE tp.id = ? AND tp.opened_at IS NULL
         AND tp.threshold <= (SELECT COUNT(DISTINCT r.user_id) ${FROM} WHERE ${COUNTED})`,
      now(),
      ref
    ), { discard: true })

// A thread's proposals as `viewer` sees them (null: signed out). The
// statement goes only to its proposer until the proposal opens; results
// only once it's open.
export const proposalViews = (threadId: string, viewer: string | null) =>
  Effect.gen(function*() {
    const rows = yield* all<{
      id: string
      user_id: string
      author: string
      statement: string
      threshold: number
      created_at: string
      opened_at: string | null
      readings: number
      in_hand: number
    }>(
      `SELECT tp.id, tp.user_id, ${PUBLIC_NAME} AS author, tp.statement, tp.threshold, tp.created_at, tp.opened_at,
         (SELECT COUNT(DISTINCT r.user_id) ${FROM} WHERE ${COUNTED}) AS readings, ${IN_HAND} AS in_hand
       FROM thread_proposals tp LEFT JOIN profiles p ON p.user_id = tp.user_id
       WHERE tp.thread_id = ? ORDER BY tp.created_at DESC, tp.rowid DESC`,
      viewer ?? "",
      threadId
    )
    return yield* Effect.forEach(rows, (row) =>
      Effect.gen(function*() {
        const yours = viewer !== null && row.user_id === viewer
        // A proposal that opened while the viewer is still reading it (or
        // waiting for its reveal at the end of their session) stays sealed
        // to them until that reading is revealed.
        const opened = row.opened_at !== null && row.in_hand !== 1
        const results = opened
          ? histogram(
            yield* all<{ precision: number; lo: number; hi: number; count: number }>(
              `SELECT r.precision AS precision, r.lo AS lo, r.hi AS hi, COUNT(*) AS count
               ${FROM} JOIN thread_proposals tp ON tp.id = r.item_ref WHERE tp.id = ? AND ${COUNTED}
               GROUP BY r.precision, r.lo, r.hi`,
              row.id
            )
          )
          : null
        return {
          id: row.id,
          author: row.author,
          yours,
          threshold: row.threshold,
          readings: row.readings,
          createdAt: row.created_at,
          opened,
          statement: opened || yours ? row.statement : null,
          results
        } satisfies ProposalView
      }))
  })
