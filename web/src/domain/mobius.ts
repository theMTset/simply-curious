// The Twisted Polygon Rings: the pure part of
// reference/blind-test-landing/public/mobius.html (deleted in phase 6; see git history). A ring with an n-sided cross-section, twisted k steps of 360°/n before its
// ends join, has gcd(n, k) faces. As n grows the ring becomes a circle, and
// the twist is any angle. The 3D drawing is in #mobius-rings/ringsScene.
import { Schema } from "effect"

export const PHI = (1 + Math.sqrt(5)) / 2
// The golden angle, and a tiny irrational twist: 360° / (φ · 100).
export const GOLDEN_DEGREES = 360 / PHI
export const TINY_DEGREES = 360 / (PHI * 100)

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

// An irrational twist on the circle, or none (the twist is then `degrees`).
export const Irrational = Schema.NullOr(Schema.Literals(["Golden", "Tiny"]))
export type Irrational = typeof Irrational.Type

export const Rings = Schema.Struct({
  // Sides of the cross-section, 2 to 12, while `circle` is false.
  sides: Schema.Int,
  // The twist in steps of 360°/sides, 0 to sides.
  steps: Schema.Int,
  circle: Schema.Boolean,
  // The circle's rational twist, in whole degrees.
  degrees: Schema.Int,
  irrational: Irrational,
  cut: Schema.Boolean
})
export type Rings = typeof Rings.Type

// The ring as it first shows, on Home and on its own page: four sides and
// three quarter-turns, which, seen from above with its lit faces toward the
// viewer, comes closest to the Simply Curious ring mark
// (public/logo/sc-logo-mark-thick.svg; Matt, 2026-12-18). The view itself is
// `LOGO_VIEW` in #mobius-rings/ringsScene.
export const initialRings: Rings = { sides: 4, steps: 3, circle: false, degrees: 120, irrational: null, cut: false }

export const irrationalDegrees = (irrational: Irrational): number =>
  irrational === "Golden" ? GOLDEN_DEGREES : irrational === "Tiny" ? TINY_DEGREES : 0

// The circle's twist in degrees.
export const circleDegrees = (rings: Rings): number =>
  rings.irrational === null ? rings.degrees : irrationalDegrees(rings.irrational)

export const faces = (rings: Rings): number => gcd(rings.sides, rings.steps) || rings.sides

// The one count shown while the ring is open full screen (Matt,
// 2026-12-18: how many faces, and none of the other numbers). A cut ring
// counts its separate pieces. The circle is one smooth surface, so it has one
// face whatever its twist.
export interface FaceCount {
  readonly count: number
  // "face", "faces", "piece" or "pieces".
  readonly word: string
}

export const faceCount = (rings: Rings): FaceCount => {
  const count = rings.circle ? 1 : faces(rings)
  const noun = !rings.circle && rings.cut ? "piece" : "face"
  return { count, word: count === 1 ? noun : `${noun}s` }
}

export const faceCountText = (rings: Rings): string => {
  const { count, word } = faceCount(rings)
  return `${count} ${word}`
}

// As the old page printed numbers: at most two decimals, no trailing zeros.
const short = (x: number) => String(+x.toFixed(2))
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`

export interface Readout {
  // The headline: faces, pieces, or how the circle's line closes.
  readonly headline: string
  readonly detail: string
  readonly sidesLabel: string
  readonly twistLabel: string
  readonly note: string
  // One line for the collapsed options on a small screen.
  readonly summary: string
}

export const readout = (rings: Rings): Readout => {
  if (rings.circle) {
    const d = circleDegrees(rings)
    const irrational = rings.irrational !== null
    const whole = rings.degrees
    const q = 360 / gcd(whole, 360)
    const headline = irrational ? "Never closes" : `Closes in ${plural(q, "lap")}`
    const shown = d.toFixed(irrational ? 2 : 0)
    return {
      headline,
      detail: `n = ∞ (circle) · twist ${shown}°${irrational ? " (irrational)" : ` = ${whole / gcd(whole, 360)}/${q} turn`}`,
      sidesLabel: "n = ∞",
      twistLabel: `${shown}°`,
      note: irrational
        ? "An irrational twist: the line never meets itself and, given time, passes as close as you like to every point on the surface. This is the circle’s version of “one face”."
        : "A circle has no faces to merge, so follow the line instead. A twist of p/q of a turn makes the line close after q laps.",
      summary: `${headline} · n = ∞ · ${shown}°`
    }
  }
  const n = rings.sides
  const k = rings.steps
  const g = faces(rings)
  const d = k * 360 / n
  const headline = rings.cut ? plural(g, "piece") : plural(g, "face")
  const divisors = Array.from({ length: n }, (_, i) => i + 1).filter((x) => n % x === 0)
  let note = `Possible face counts for n = ${n}: ${divisors.join(", ")}. `
  if (n === 2) {
    note += g === 1
      ? "This is the Möbius strip: a flat strip has no thickness, so merging front and back makes it truly one-sided."
      : "A flat band with a front and a back."
  } else {
    note += g === 1
      ? "All faces join into one, but the ring is still a solid donut with an inside and an outside."
      : `The faces join in ${g} groups of ${n / g}.`
  }
  if (rings.cut) {
    const L = n / g
    const t = k / g
    note = `Cut with ${n} blades from the center to each face. ${
      g === 1
        ? "Every wedge flows into the next one, so the ring stays in one piece"
        : `The wedges join in ${g} separate pieces`
    }, each ${L}× as long. Each piece winds ${plural(L, "lap")} around the ring and ${plural(t, "turn")} around its core: ${
      L >= 2 && t >= 2 ? `a (${L}, ${t}) torus knot.` : "unknotted."
    }`
  }
  return {
    headline,
    detail: `n = ${n} · twist ${k} × ${short(360 / n)}° = ${short(d)}° · gcd(${n}, ${k}) = ${g}`,
    sidesLabel: `n = ${n}`,
    twistLabel: `${plural(k, "step")} · ${short(d)}°`,
    note,
    summary: `${headline} · n = ${n} · ${short(d)}°`
  }
}

// The figure's text alternative: what the drawing shows right now.
export const describeRings = (rings: Rings): string => {
  if (rings.circle) {
    const r = readout(rings)
    return `A round ring, twisted ${r.twistLabel} before its ends join. A gold line runs around its surface: ${
      rings.irrational === null ? `it closes after ${r.headline.replace("Closes in ", "")}.` : "it never closes, and slowly covers the whole ring."
    }`
  }
  const g = faces(rings)
  const d = short(rings.steps * 360 / rings.sides)
  const shape = rings.sides === 2 ? "A flat strip" : `A ring with a ${rings.sides}-sided cross-section`
  const twist = rings.steps === 0 ? "joined without a twist" : `twisted ${d}° before its ends join`
  return rings.cut
    ? `${shape}, ${twist}, cut from its center to each face: it comes apart into ${plural(g, "piece")}.`
    : `${shape}, ${twist}: its faces merge into ${plural(g, "face")}. A gold line runs along one face.`
}

// The choices for the sides: 2 to 12, then the circle.
export const sideChoices: ReadonlyArray<number | "∞"> = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, "∞"]

export const isSideChosen = (rings: Rings, side: number | "∞") =>
  side === "∞" ? rings.circle : !rings.circle && side === rings.sides

export const chooseSides = (rings: Rings, side: number | "∞"): Rings =>
  side === "∞"
    ? rings.circle ? rings : { ...rings, circle: true, irrational: "Tiny" }
    : { ...rings, circle: false, sides: side, steps: Math.min(rings.steps, side) }

// The circle's preset twists. `label` is the button's word (no numbers on
// screen; Matt, 2026-12-18); `name` says the angle for screen readers.
export type Preset = "Tiny" | "Golden" | 0 | 90 | 120 | 180
export const presets: ReadonlyArray<{ readonly preset: Preset; readonly label: string; readonly name: string }> = [
  { preset: "Tiny", label: "Limit", name: "The limit: a tiny irrational twist, about 2.2°" },
  { preset: 0, label: "None", name: "No twist" },
  { preset: 90, label: "Quarter", name: "A quarter turn, 90°" },
  { preset: 120, label: "Third", name: "A third of a turn, 120°" },
  { preset: 180, label: "Half", name: "Half a turn, 180°" },
  { preset: "Golden", label: "Golden", name: "The golden angle, about 222.5°" }
]

export const isPresetChosen = (rings: Rings, preset: Preset) =>
  typeof preset === "string" ? rings.irrational === preset : rings.irrational === null && rings.degrees === preset

export const choosePreset = (rings: Rings, preset: Preset): Rings =>
  typeof preset === "string" ? { ...rings, irrational: preset } : { ...rings, irrational: null, degrees: preset }

// The twist slider: steps for a polygon, whole degrees for the circle.
export const twistRange = (rings: Rings) =>
  rings.circle
    ? { min: 0, max: 360, value: Math.round(circleDegrees(rings)) }
    : { min: 0, max: rings.sides, value: rings.steps }

export const setTwist = (rings: Rings, value: number): Rings =>
  rings.circle ? { ...rings, irrational: null, degrees: value } : { ...rings, steps: value }

// The twist as a list of steps, each with the faces it gives.
export const stepChoices = (sides: number) =>
  Array.from({ length: sides + 1 }, (_, k) => {
    const g = gcd(sides, k) || sides
    return { steps: k, label: `${plural(k, "step")} · ${short(k * 360 / sides)}° · ${g === 1 ? "one face ✓" : `${g} faces`}` }
  })

// The story: a tour from the Möbius strip to the circle. Not shown since the
// rings became display-and-full-screen (2026-12-18): its captions are the
// technical readouts Matt asked to drop. Kept for his decision.
export interface StoryStep {
  readonly apply: (rings: Rings) => Rings
  readonly caption: string
  readonly ms: number
}

const polygon = (sides: number, steps: number, caption: string): StoryStep => ({
  apply: (rings) => ({ ...rings, circle: false, sides, steps }),
  caption,
  ms: 5200
})

export const story: ReadonlyArray<StoryStep> = [
  polygon(2, 1, "n = 2: a flat strip. One 180° step swaps front and back: the Möbius strip."),
  polygon(3, 0, "n = 3 with no twist: three separate faces."),
  polygon(3, 1, "One step of 120°: all three faces become one."),
  polygon(4, 2, "n = 4, twisted 180°: gcd(4, 2) = 2 faces."),
  polygon(4, 1, "n = 4, one 90° step: one face."),
  polygon(5, 2, "n = 5 is prime: every twist except 0° gives one face."),
  polygon(6, 3, "n = 6, twisted 180°: three faces."),
  polygon(12, 1, "n = 12: the smallest step is now 30°, and it keeps shrinking as n grows."),
  {
    apply: (rings) => ({ ...rings, circle: true, irrational: null, degrees: 120 }),
    caption: "n → ∞: a circle. With a 1/3-turn twist, the line closes after 3 laps.",
    ms: 5200
  },
  {
    apply: (rings) => ({ ...rings, circle: true, irrational: "Golden" }),
    caption: "An irrational twist: the line never closes and covers the whole surface.",
    ms: 9000
  },
  {
    apply: (rings) => ({ ...rings, circle: true, irrational: "Tiny" }),
    caption:
      "The limit: the step shrinks toward 0. A tiny irrational twist shifts the line slightly each lap, so it slowly fills the ring.",
    ms: 16000
  }
]
