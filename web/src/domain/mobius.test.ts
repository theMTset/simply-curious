import { describe, expect, it } from "vitest"
import {
  chooseSides,
  choosePreset,
  describeRings,
  faceCount,
  faceCountText,
  faces,
  gcd,
  initialRings,
  isPresetChosen,
  isSideChosen,
  presets,
  readout,
  type Rings,
  setTwist,
  stepChoices,
  story,
  twistRange
} from "./mobius.ts"

const ring = (sides: number, steps: number, cut = false): Rings => ({ ...initialRings, sides, steps, cut })

describe("faces", () => {
  it("is gcd(n, k), and n with no twist", () => {
    expect(gcd(12, 8)).toBe(4)
    expect(faces(ring(3, 1))).toBe(1)
    expect(faces(ring(4, 2))).toBe(2)
    expect(faces(ring(6, 0))).toBe(6)
    expect(faces(ring(6, 6))).toBe(6)
  })
})

describe("the face count shown full screen", () => {
  it("is one plain count: faces, pieces once cut, and one face for the circle", () => {
    expect(faceCountText(ring(4, 3))).toBe("1 face")
    expect(faceCountText(ring(6, 2))).toBe("2 faces")
    expect(faceCountText(ring(6, 4, true))).toBe("2 pieces")
    expect(faceCountText(ring(3, 1, true))).toBe("1 piece")
    expect(faceCount(chooseSides(initialRings, "∞"))).toEqual({ count: 1, word: "face" })
  })

  it("starts as the ring most like the logo: four sides, three quarter-turns", () => {
    expect(initialRings).toMatchObject({ sides: 4, steps: 3, circle: false, cut: false })
  })

  it("names the circle's presets in words, with the angles for screen readers", () => {
    expect(presets.map((p) => p.label)).toEqual(["Limit", "None", "Quarter", "Third", "Half", "Golden"])
    for (const p of presets) expect(p.label).not.toMatch(/\d|°/)
  })
})

describe("readout", () => {
  it("reads a twisted polygon as the old page did", () => {
    expect(readout(ring(3, 1))).toEqual({
      headline: "1 face",
      detail: "n = 3 · twist 1 × 120° = 120° · gcd(3, 1) = 1",
      sidesLabel: "n = 3",
      twistLabel: "1 step · 120°",
      note: "Possible face counts for n = 3: 1, 3. All faces join into one, but the ring is still a solid donut with an inside and an outside.",
      summary: "1 face · n = 3 · 120°"
    })
    expect(readout(ring(7, 2)).detail).toBe("n = 7 · twist 2 × 51.43° = 102.86° · gcd(7, 2) = 1")
    expect(readout(ring(2, 1)).note).toContain("This is the Möbius strip")
    expect(readout(ring(6, 2)).note).toContain("The faces join in 2 groups of 3.")
  })

  it("counts pieces once the ring is cut, and names a torus knot", () => {
    const cut = readout(ring(6, 4, true))
    expect(cut.headline).toBe("2 pieces")
    expect(cut.note).toBe(
      "Cut with 6 blades from the center to each face. The wedges join in 2 separate pieces, each 3× as long. Each piece winds 3 laps around the ring and 2 turns around its core: a (3, 2) torus knot."
    )
    expect(readout(ring(3, 1, true)).note).toContain("the ring stays in one piece, each 3× as long")
  })

  it("follows the line on the circle", () => {
    const circle = chooseSides(initialRings, "∞")
    expect(readout(circle).headline).toBe("Never closes")
    expect(readout(circle).detail).toBe("n = ∞ (circle) · twist 2.22° (irrational)")
    const third = choosePreset(circle, 120)
    expect(readout(third)).toMatchObject({ headline: "Closes in 3 laps", detail: "n = ∞ (circle) · twist 120° = 1/3 turn" })
    expect(readout(choosePreset(circle, 0)).headline).toBe("Closes in 1 lap")
  })
})

describe("controls", () => {
  it("keeps the twist within the sides, and opens the circle at its limit", () => {
    const six = setTwist(chooseSides(initialRings, 6), 5)
    expect(chooseSides(six, 4).steps).toBe(4)
    const circle = chooseSides(six, "∞")
    expect(circle).toMatchObject({ circle: true, irrational: "Tiny" })
    expect(isSideChosen(circle, "∞")).toBe(true)
    expect(isSideChosen(circle, 6)).toBe(false)
    expect(chooseSides(circle, "∞")).toBe(circle)
    expect(isPresetChosen(circle, "Tiny")).toBe(true)
  })

  it("moves the slider in steps for a polygon and in degrees for the circle", () => {
    expect(twistRange(ring(5, 2))).toEqual({ min: 0, max: 5, value: 2 })
    const circle = setTwist(chooseSides(initialRings, "∞"), 90)
    expect(circle).toMatchObject({ irrational: null, degrees: 90 })
    expect(twistRange(circle)).toEqual({ min: 0, max: 360, value: 90 })
    expect(twistRange(choosePreset(circle, "Golden")).value).toBe(222)
  })

  it("lists each step with the faces it gives", () => {
    expect(stepChoices(4).map((c) => c.label)).toEqual([
      "0 steps · 0° · 4 faces",
      "1 step · 90° · one face ✓",
      "2 steps · 180° · 2 faces",
      "3 steps · 270° · one face ✓",
      "4 steps · 360° · 4 faces"
    ])
  })
})

describe("story and description", () => {
  it("tours from the Möbius strip to the tiny irrational twist", () => {
    const end = story.reduce((rings, step) => step.apply(rings), initialRings)
    expect(story).toHaveLength(11)
    expect(story[0]!.apply(initialRings)).toMatchObject({ sides: 2, steps: 1, circle: false })
    expect(end).toMatchObject({ circle: true, irrational: "Tiny" })
    expect(story.map((s) => s.ms).slice(-3)).toEqual([5200, 9000, 16000])
  })

  it("describes what the drawing shows", () => {
    expect(describeRings(ring(2, 1))).toBe(
      "A flat strip, twisted 180° before its ends join: its faces merge into 1 face. A gold line runs along one face."
    )
    expect(describeRings(ring(4, 2, true))).toBe(
      "A ring with a 4-sided cross-section, twisted 180° before its ends join, cut from its center to each face: it comes apart into 2 pieces."
    )
    expect(describeRings(choosePreset(chooseSides(initialRings, "∞"), 120))).toBe(
      "A round ring, twisted 120° before its ends join. A gold line runs around its surface: it closes after 3 laps."
    )
  })
})
