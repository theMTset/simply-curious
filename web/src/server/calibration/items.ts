// What a calibration session can read: the kinds of item, and where a
// session's items come from. The engine (engine.ts) knows nothing else about
// an item: it asks its kind for the words on each step's picture and, once
// the reading is finished, for the item's name.
//
// Kinds today: a practice deck's statement, a catalog topic read by its
// title, a topic's description (descriptions.ts, step 8) and a member
// (members.ts, step 9) and a thread proposal (proposals.ts, step 10, drawn
// only by a session calibrating its thread: `threadProposals`).
import { Effect } from "effect"
import { wordStatement } from "#domain/narrowing"
import { MIN_DECK_STATEMENTS } from "#domain/Reading"
import { findTopic, topics } from "../catalog/catalog.ts"
import { all, type Env, first } from "../Env.ts"
import { descriptionsNeedingReadings, revealDescription, wordDescription } from "./descriptions.ts"
import { MEMBER_REVEALED, wordMember } from "./members.ts"
import { revealEdit, revealOpinion, wordEdit, wordOpinion } from "./opinions.ts"
import { revealProposal, wordProposal } from "./proposals.ts"

export type ItemKind = "practice" | "topic" | "description" | "member" | "proposal" | "opinion" | "opinion_edit"

// An item as a reading holds it. `ref` is the statement id for a practice
// item and the catalog id for a topic. `statementId` is set for practice
// items only. A description's ref is its id in `descriptions`. A member's
// ref is their keyed pseudonym (members.ts), never their user id. A
// proposal's ref is its id in `thread_proposals`.
export interface Item {
  readonly kind: ItemKind
  readonly ref: string
  readonly statementId: number | null
  // A member's user id, as drawn, for the reading to keep sealed while it
  // runs (members.ts). Never stored in plain form.
  readonly owner?: string
}

// A finished reading's item, named. `reference` is a published level to
// compare with, when there is one.
export interface Revealed {
  readonly thing: string
  readonly reference: string | null
}

export interface ItemKindSpec {
  // The words the step's picture carries, worded "above N" or "below N".
  readonly word: (ref: string, above: boolean, threshold: number) => Effect.Effect<string | null, never, Env>
  // The item's name, for after its reading is finished.
  readonly reveal: (ref: string) => Effect.Effect<Revealed | null, never, Env>
}

// Calibration mode tests a catalog topic by its title.
export const TOPIC_TEMPLATE = "{thing} calibrates {dir} {n}."

const topicTitle = (ref: string): string | null => {
  const topic = findTopic(ref)
  return topic === undefined || topic.id !== ref ? null : topic.title
}

export const itemKinds: Record<ItemKind, ItemKindSpec> = {
  practice: {
    word: (ref, above, threshold) =>
      first<{ thing: string; template: string }>(
        "SELECT s.thing, d.template FROM statements s JOIN decks d ON d.id = s.deck WHERE s.id = ?",
        Number(ref)
      ).pipe(Effect.map((row) => row === null ? null : wordStatement(row.template, row.thing, above, threshold))),
    reveal: (ref) => first<Revealed>("SELECT thing, reference FROM statements WHERE id = ?", Number(ref))
  },
  topic: {
    word: (ref, above, threshold) =>
      Effect.sync(() => {
        const title = topicTitle(ref)
        return title === null ? null : wordStatement(TOPIC_TEMPLATE, title, above, threshold)
      }),
    reveal: (ref) =>
      Effect.sync(() => {
        const title = topicTitle(ref)
        return title === null ? null : { thing: title, reference: null }
      })
  },
  // How well a description describes its topic: "“This description
  // describes {title} well” calibrates above 200.", narrowed like any level.
  description: { word: wordDescription, reveal: revealDescription },
  // A member, sealed as "Member #1a2b3c4d calibrates above 200." The reveal
  // says only that it was a member (the engine never names one).
  member: {
    word: wordMember,
    reveal: () => Effect.succeed({ thing: MEMBER_REVEALED, reference: null })
  },
  // A thread proposal: "“{statement}” calibrates above 200. (proposal
  // <id>)". Revealed by its statement only once it has opened.
  proposal: { word: wordProposal, reveal: revealProposal },
  // An opinion article its author chose to calibrate, and a proposed edit
  // of one (opinions.ts).
  opinion: { word: wordOpinion, reveal: revealOpinion },
  opinion_edit: { word: wordEdit, reveal: revealEdit }
}

// Kinds whose readings stay with their thread: never in item_stats (so
// never in a less-calibrated pool) nor the shared stats.
export const THREAD_SCOPED: ReadonlySet<ItemKind> = new Set(["proposal"])

// Where a session's items come from. Each pick is at random on the server;
// nothing the tester sends chooses the item. `pick` is told the items the
// session has already finished, so a source can avoid repeating them.
export interface ItemSource {
  readonly pick: (read: ReadonlyArray<Item>) => Effect.Effect<Item | null, never, Env>
}

const randomIndex = (size: number): number => crypto.getRandomValues(new Uint32Array(1))[0]! % size

// The deck practice sessions read. It's the only one: the tester doesn't
// choose a deck.
export const PRACTICE_DECK = "practice"

// A practice deck's statements, from a deck big enough that a session on it
// doesn't choose the statement.
export const practiceDeck = (deck: string): ItemSource => ({
  pick: () => Effect.gen(function*() {
    const size = yield* first<{ n: number }>("SELECT COUNT(*) AS n FROM statements WHERE deck = ?", deck)
    if ((size?.n ?? 0) < MIN_DECK_STATEMENTS) return null
    const row = yield* first<{ id: number }>("SELECT id FROM statements WHERE deck = ? ORDER BY random() LIMIT 1", deck)
    return row === null ? null : { kind: "practice", ref: String(row.id), statementId: row.id }
  })
})

// The less-calibrated pool (PORT-PLAN, "Defaults for the details left
// open"): the items whose count of real, official readings is in the lowest
// quarter of all eligible items, and never fewer than POOL_MIN items (every
// item, when there are fewer). Items tied with the last one in are in too,
// so the order of equal counts never decides. A session picks at random
// within the pool: never in a fixed order, and never simply the single
// least-calibrated item.
export const POOL_MIN = 20
export const POOL_SHARE = 1 / 4

export const lessCalibratedPool = <A>(items: ReadonlyArray<{ readonly item: A; readonly count: number }>): ReadonlyArray<A> => {
  if (items.length <= POOL_MIN) return items.map(({ item }) => item)
  const size = Math.max(POOL_MIN, Math.ceil(items.length * POOL_SHARE))
  const cutoff = items.map(({ count }) => count).sort((a, b) => a - b)[size - 1]!
  return items.filter(({ count }) => count <= cutoff).map(({ item }) => item)
}

// The items a real session can read, by kind: catalog topics, and members
// (members.ts). `counts` is how many real, official readings each has;
// item_stats when left out. Members keep theirs in member_levels.
export interface Candidates {
  readonly kind: ItemKind
  readonly refs: Effect.Effect<ReadonlyArray<string>, never, Env>
  readonly counts?: Effect.Effect<ReadonlyMap<string, number>, never, Env>
  // The refs with their owners (members' user ids), drawn in place of
  // `refs` when given.
  readonly owned?: Effect.Effect<ReadonlyArray<{ readonly ref: string; readonly owner: string }>, never, Env>
}

export const catalogTopics: Candidates = { kind: "topic", refs: Effect.sync(() => topics.map((topic) => topic.id)) }

// How many real, official readings each item of `kind` has (item_stats; the
// engine keeps it current as readings finish). An item with no row has none.
const readingCounts = (kind: ItemKind) =>
  all<{ item_ref: string; reading_count: number }>(
    "SELECT item_ref, reading_count FROM item_stats WHERE item_kind = ?",
    kind
  ).pipe(Effect.map((rows) => new Map(rows.map((row) => [row.item_ref, row.reading_count]))))

// A real session's items: at random from the less-calibrated pool of every
// candidate the session hasn't read yet (or of every candidate, once it has
// read them all).
export const lessCalibrated = (candidates: ReadonlyArray<Candidates>): ItemSource => ({
  pick: (read) =>
    Effect.gen(function*() {
      const eligible: Array<{ item: Item; count: number }> = []
      for (const { counts: countsOf, kind, owned, refs } of candidates) {
        const counts = yield* (countsOf ?? readingCounts(kind))
        const entries = owned === undefined ? (yield* refs).map((ref) => ({ ref })) : yield* owned
        for (const entry of entries) {
          eligible.push({ item: { kind, statementId: null, ...entry }, count: counts.get(entry.ref) ?? 0 })
        }
      }
      const unread = eligible.filter(({ item }) => !read.some((r) => r.kind === item.kind && r.ref === item.ref))
      const pool = lessCalibratedPool(unread.length > 0 ? unread : eligible)
      return pool.length === 0 ? null : pool[randomIndex(pool.length)]!
    })
})

export const isItemKind = (kind: string): kind is ItemKind => Object.hasOwn(itemKinds, kind)

// Description priority (step 8): while any description needs readings
// (descriptions.ts, `descriptionsNeedingReadings`), a real session draws one
// of those first, at random among the ones it hasn't read; otherwise it
// draws from `rest`, the less-calibrated pool of topics, by the pool rule as
// before. `tester` is the session's signed-in tester, or null.
export const descriptionsFirst = (tester: string | null, rest: ItemSource): ItemSource => ({
  pick: (read) =>
    Effect.gen(function*() {
      const needing = (yield* descriptionsNeedingReadings(tester))
        .filter((ref) => !read.some((r) => r.kind === "description" && r.ref === ref))
      if (needing.length > 0) return { kind: "description", ref: needing[randomIndex(needing.length)]!, statementId: null }
      return yield* rest.pick(read)
    })
})
