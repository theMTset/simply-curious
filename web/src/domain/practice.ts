// A practice session: a short baseline check on statements everyone knows,
// a permission check, then a few blind readings in a row. Pure, so the page
// and its tests share it. The baseline statements are the old site's
// (baselineFixture.json, unchanged); they are plain checks, not deck
// statements, so they may be shown in words.
import baseline from "./baselineFixture.json" with { type: "json" }
import { MAX_SESSION_ITEMS } from "./Reading.ts"

export type Response = "strong" | "weak"

export interface BaselineItem {
  readonly id: string
  readonly statement: string
  readonly expected: Response
}

export const baselineItems: ReadonlyArray<BaselineItem> = baseline as ReadonlyArray<BaselineItem>

// The choices of how many items one session reads: from a single item up to
// the most a session can hold.
export const SESSION_LENGTHS = [1, 2, 3, 5, MAX_SESSION_ITEMS] as const

export const PERMISSION_STATEMENT = "I have permission to explore these statements in this session."

// Every baseline answer matches what the statement is known to test as.
export const baselinePassed = (answers: ReadonlyArray<Response>): boolean =>
  answers.length === baselineItems.length && baselineItems.every((item, i) => answers[i] === item.expected)

// How far a blind reading landed from the published level, when there is one:
// 0 when the level is inside the range, otherwise the distance to the
// nearer end.
export const distanceFromReference = (reading: { readonly lo: number; readonly hi: number; readonly reference: string | null }): number | null => {
  if (reading.reference === null) return null
  const level = Number(reading.reference)
  if (!Number.isFinite(level)) return null
  return level >= reading.lo && level <= reading.hi ? 0 : Math.min(Math.abs(level - reading.lo), Math.abs(level - reading.hi))
}
