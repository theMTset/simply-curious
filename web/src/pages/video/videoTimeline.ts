// The recording page's timeline (Matt's "Opening animation video script",
// rev 14, "Animation brief for the site build"): ten scenes played as one
// take, as pure functions of the time since Start, so the order and the
// holds are tested and every frame is reproducible.
//
// Each scene's `minimum` is the script's timing for its words (the words are
// for timing only and are never drawn); `hold` is how long the take gives
// it, a little more, transitions included. Scenes 5, 6, 8 and 9 and the
// title are the site's opening animation as it is (domain/hexagramStar.ts),
// shown at the opening times `openingTimeAt` gives.
import { clamp01, DURATION, easeInOut, STAR_OF_DAVID_TIME } from "#domain/hexagramStar"

export const SceneId = [
  "grid",
  "lines",
  "qianKun",
  "edges",
  "fold",
  "join",
  "balance",
  "david",
  "backAndForth",
  "title"
] as const
export type SceneId = typeof SceneId[number]

export interface VideoScene {
  readonly id: SceneId
  // What the script says (for reading this table only; never shown).
  readonly script: string
  // The script's timing, in seconds: the least the scene may hold.
  readonly minimum: number
  // How long the take holds it, in seconds.
  readonly hold: number
  // New for the video, or the site's opening animation as it is.
  readonly source: "new" | "opening"
}

export const SCENES: ReadonlyArray<VideoScene> = [
  { id: "grid", script: "64 hexagrams filling the screen", minimum: 6, hold: 6.3, source: "new" },
  { id: "lines", script: "One solid line and one broken line, close up", minimum: 4, hold: 4.3, source: "new" },
  { id: "qianKun", script: "The others fade, leaving Qian and Kun", minimum: 6, hold: 6.2, source: "new" },
  { id: "edges", script: "Tetrahedron, six edges lighting one by one", minimum: 4, hold: 4.7, source: "new" },
  { id: "fold", script: "Solid lines fold into one tetrahedron, broken lines into another", minimum: 5, hold: 5.3, source: "opening" },
  { id: "join", script: "The two move into each other, locking into the star tetrahedron", minimum: 6, hold: 6.3, source: "opening" },
  { id: "balance", script: "Arrows, one up, one down, meeting at the center and holding still", minimum: 5, hold: 5.7, source: "new" },
  { id: "david", script: "The star slowly turns until it's the Star of David", minimum: 5, hold: 5.9, source: "opening" },
  { id: "backAndForth", script: "The star tetrahedron animation playing back and forth", minimum: 5, hold: 5.2, source: "opening" },
  { id: "title", script: "The Simply Curious title", minimum: 4, hold: 4.2, source: "opening" }
]

// When each scene starts, and the whole take, in seconds.
export const SCENE_STARTS: ReadonlyArray<number> = SCENES.reduce<Array<number>>(
  (starts, scene, i) => [...starts, i === 0 ? 0 : starts[i - 1]! + SCENES[i - 1]!.hold],
  []
)
export const TOTAL = SCENE_STARTS[SCENES.length - 1]! + SCENES[SCENES.length - 1]!.hold

export const startOf = (id: SceneId): number => SCENE_STARTS[SceneId.indexOf(id)]!
export const holdOf = (id: SceneId): number => SCENES[SceneId.indexOf(id)]!.hold

export interface SceneAt {
  readonly index: number
  readonly id: SceneId
  // Seconds into the scene, and the same as 0 to 1.
  readonly local: number
  readonly progress: number
}

// The scene at time `t` of the take (kept to [0, TOTAL]; past the end, the
// title holds).
export const sceneAt = (t: number): SceneAt => {
  const time = Math.min(TOTAL, Math.max(0, Number.isFinite(t) ? t : 0))
  let index = SCENES.length - 1
  while (index > 0 && time < SCENE_STARTS[index]!) index--
  const scene = SCENES[index]!
  const local = time - SCENE_STARTS[index]!
  return { index, id: scene.id, local, progress: clamp01(local / scene.hold) }
}

// 0 to 1 through [from, to] seconds, eased in and out.
export const ramp = (t: number, from: number, to: number): number => easeInOut(clamp01((t - from) / (to - from)))

// ---- The opening animation's time ----

// Where the opening's timeline stands at each scene boundary: the fold from
// 6 s (the lines start folding; folded by 11.5 s) and most of the turn
// edge-on, to 14.5 s, then the rest of the turn and the join to the star
// (24.5 s), a slow stretch of the star turning under the arrows, the
// settle into the Star of David (complete at 41 s), then back and forth.
// Between the knots the time runs on a monotone cubic, so its pace changes
// smoothly and it never runs backwards; it starts and ends at rest.
export const OPENING_START = 6
export const OPENING_KNOTS: ReadonlyArray<readonly [number, number]> = [
  [startOf("fold"), OPENING_START],
  [startOf("join"), 14.5],
  [startOf("balance"), 24.5],
  [startOf("david"), 29.5],
  [startOf("backAndForth"), STAR_OF_DAVID_TIME]
]
// How far back the star plays in "back and forth", in opening seconds: from
// the Star of David back into the turning star and forward again.
export const BACK_AND_FORTH = 5

// Fritsch–Carlson slopes, zero at both ends.
const slopes = (() => {
  const k = OPENING_KNOTS
  const d = k.slice(1).map(([x, y], i) => (y - k[i]![1]) / (x - k[i]![0]))
  const m = k.map((_, i) => (i === 0 || i === k.length - 1 ? 0 : d[i - 1]! * d[i]! <= 0 ? 0 : (d[i - 1]! + d[i]!) / 2))
  for (let i = 0; i < d.length; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0
      continue
    }
    const a = m[i]! / d[i]!, b = m[i + 1]! / d[i]!
    const s = a * a + b * b
    if (s > 9) {
      const tau = 3 / Math.sqrt(s)
      m[i] = tau * a * d[i]!
      m[i + 1] = tau * b * d[i]!
    }
  }
  return m
})()

const cubic = (t: number): number => {
  const k = OPENING_KNOTS
  if (t <= k[0]![0]) return k[0]![1]
  const last = k[k.length - 1]!
  if (t >= last[0]) return last[1]
  let i = 0
  while (t > k[i + 1]![0]) i++
  const [x0, y0] = k[i]!, [x1, y1] = k[i + 1]!
  const h = x1 - x0, s = (t - x0) / h
  const s2 = s * s, s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * h * slopes[i]! + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * h * slopes[i + 1]!
}

// The opening timeline's time to show at time `t` of the take, from the
// fold on (before it, the opening animation waits at its start).
export const openingTimeAt = (t: number): number => {
  const back = startOf("backAndForth")
  if (t < back) return cubic(t)
  const u = clamp01((t - back) / holdOf("backAndForth"))
  return Math.min(DURATION, STAR_OF_DAVID_TIME - BACK_AND_FORTH * (1 - Math.cos(2 * Math.PI * u)) / 2)
}

// Whether the opening animation is on screen (from the fold on).
export const showsOpening = (t: number): boolean => t >= startOf("fold")

// The camera behind the title moves back as the opening's does when its
// animation closes (the opening's "opening" mode).
export const titleMode = (t: number): "inline" | "opening" => (t >= startOf("title") ? "opening" : "inline")

// The title comes back as the opening's words do when its animation closes:
// from blurred, a little large and clear, to sharp. 0 to 1.
export const titleReveal = (t: number): number => ramp(t - startOf("title"), 0.3, 1.9)

// ---- The arrows (scene 7) ----

// How far the arrows have grown out of the centre (0 to 1) and how much they
// show (0 to 1): they grow, hold still, and go before the star settles.
export const arrowsAt = (t: number): { readonly reach: number; readonly shown: number } => {
  const local = t - startOf("balance")
  const hold = holdOf("balance")
  if (local < 0 || local > hold) return { reach: 0, shown: 0 }
  return { reach: ramp(local, 0.3, 1.5), shown: 1 - ramp(local, hold - 0.6, hold) }
}

// ---- The tetrahedron's edges (scene 4) ----

// When each of the six edges lights, in seconds into scene 4, in the order
// Qian's lines become edges (its bottom line first).
export const EDGE_LIGHT_START = 0.8
export const EDGE_LIGHT_STEP = 0.42
export const EDGE_LIGHT_RAMP = 0.3
// How lit edge `k` (in lighting order) is, 0 to 1, `local` seconds into
// scene 4.
export const edgeLit = (local: number, k: number): number => {
  const from = EDGE_LIGHT_START + k * EDGE_LIGHT_STEP
  return ramp(local, from, from + EDGE_LIGHT_RAMP)
}
