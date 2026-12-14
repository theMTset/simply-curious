// Who is in a thread, and what their role lets them do (phase 5b step 10).
// The creator (threads.user_id) is the thread's moderator, always, with or
// without a thread_members row. Shared by the threads endpoints (Threads.ts)
// and proposal calibration (calibration/proposals.ts).
import { Effect } from "effect"
import type { ThreadAccess, ThreadRole } from "#domain/Threads"
import { first } from "./Env.ts"

export interface Standing {
  readonly creator: string
  readonly access: ThreadAccess
  readonly state: string
  // The person's role, or null when they aren't a member.
  readonly role: ThreadRole | null
  readonly isCreator: boolean
}

const isRole = (role: string | null): role is ThreadRole => role === "moderator" || role === "admin" || role === "member"

// The thread, and where `userId` stands in it; null when there's no such
// thread. `userId` null: someone signed out, never a member.
export const standingIn = (threadId: string, userId: string | null) =>
  first<{ creator: string; access: string; state: string; role: string | null }>(
    `SELECT t.user_id AS creator, t.access, t.state, m.role FROM threads t
     LEFT JOIN thread_members m ON m.thread_id = t.id AND m.user_id = ?
     WHERE t.id = ?`,
    userId ?? "",
    threadId
  ).pipe(Effect.map((row): Standing | null => {
    if (row === null) return null
    const isCreator = userId !== null && row.creator === userId
    return {
      creator: row.creator,
      access: row.access === "members" ? "members" : "open",
      state: row.state,
      role: isCreator ? "moderator" : isRole(row.role) ? row.role : null,
      isCreator
    }
  }))

// Whether `userId` is a member of the thread, in any role.
export const isMember = (threadId: string, userId: string) =>
  standingIn(threadId, userId).pipe(Effect.map((standing) => standing?.role != null))

// Whether the standing lets them read the body, replies and proposals.
export const canRead = (standing: Standing) => standing.access === "open" || standing.role !== null

// What each role may do lives in the domain, shared with the thread page.
export { mayGrant, mayManage } from "#domain/Threads"
