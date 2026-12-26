import { describe, expect, it } from "vitest"
import { DURATION, STAR_OF_DAVID_TIME } from "#domain/hexagramStar"
import {
  arrowsAt,
  edgeLit,
  OPENING_KNOTS,
  OPENING_START,
  openingTimeAt,
  SCENE_STARTS,
  sceneAt,
  SCENES,
  showsOpening,
  startOf,
  titleMode,
  titleReveal,
  TOTAL
} from "./videoTimeline.ts"

describe("the take's timeline", () => {
  it("plays the script's ten scenes in order", () => {
    expect(SCENES.map((s) => s.id)).toEqual([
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
    ])
    // Scenes 5, 6, 8, 9 and the title are the site's opening as it is.
    expect(SCENES.filter((s) => s.source === "opening").map((s) => s.id)).toEqual(["fold", "join", "david", "backAndForth", "title"])
  })

  it("holds each scene at least as long as the script's timing for its words", () => {
    expect(SCENES.map((s) => s.minimum)).toEqual([6, 4, 6, 4, 5, 6, 5, 5, 5, 4])
    for (const scene of SCENES) expect(scene.hold, scene.id).toBeGreaterThanOrEqual(scene.minimum)
  })

  it("runs about 50 seconds in all, between 48 and 56", () => {
    expect(TOTAL).toBeGreaterThanOrEqual(48)
    expect(TOTAL).toBeLessThanOrEqual(56)
    expect(SCENE_STARTS[0]).toBe(0)
    SCENES.forEach((scene, i) => expect(sceneAt(SCENE_STARTS[i]! + scene.hold / 2).id).toBe(scene.id))
  })

  it("finds the scene at any time, and holds the title past the end", () => {
    expect(sceneAt(-1)).toMatchObject({ id: "grid", local: 0 })
    expect(sceneAt(startOf("lines"))).toMatchObject({ id: "lines", local: 0 })
    expect(sceneAt(startOf("lines") - 0.01).id).toBe("grid")
    expect(sceneAt(TOTAL + 10)).toMatchObject({ id: "title", progress: 1 })
    expect(sceneAt(Number.NaN).id).toBe("grid")
  })

  it("shows the opening from the fold on, its time never running back until back and forth", () => {
    expect(showsOpening(startOf("fold") - 0.01)).toBe(false)
    expect(showsOpening(startOf("fold"))).toBe(true)
    expect(openingTimeAt(startOf("fold"))).toBe(OPENING_START)
    let previous = -Infinity
    for (let t = startOf("fold"); t <= startOf("backAndForth"); t += 0.05) {
      const time = openingTimeAt(t)
      expect(time).toBeGreaterThanOrEqual(previous - 1e-9)
      previous = time
    }
    for (const [at, time] of OPENING_KNOTS) expect(openingTimeAt(at)).toBeCloseTo(time, 9)
    expect(openingTimeAt(startOf("backAndForth"))).toBe(STAR_OF_DAVID_TIME)
  })

  it("plays the star back and forth, then holds the Star of David under the title", () => {
    const start = startOf("backAndForth"), hold = SCENES[8]!.hold
    expect(openingTimeAt(start + hold / 2)).toBeLessThan(STAR_OF_DAVID_TIME - 4)
    expect(openingTimeAt(start + hold)).toBeCloseTo(STAR_OF_DAVID_TIME, 9)
    expect(openingTimeAt(TOTAL)).toBe(STAR_OF_DAVID_TIME)
    for (let t = 0; t <= TOTAL; t += 0.1) {
      expect(openingTimeAt(t)).toBeGreaterThanOrEqual(0)
      expect(openingTimeAt(t)).toBeLessThanOrEqual(DURATION)
    }
  })

  it("shows the arrows in the balance only, and the title at the end only", () => {
    expect(arrowsAt(startOf("balance") - 0.1).shown).toBe(0)
    expect(arrowsAt(startOf("balance") + 2.5)).toEqual({ reach: 1, shown: 1 })
    expect(arrowsAt(startOf("david") + 0.1).shown).toBe(0)
    expect(titleReveal(startOf("title"))).toBe(0)
    expect(titleReveal(TOTAL)).toBe(1)
    expect(titleMode(startOf("title") - 0.1)).toBe("inline")
    expect(titleMode(startOf("title"))).toBe("opening")
  })

  it("lights the tetrahedron's six edges one at a time, all lit before scene 4 ends", () => {
    const hold = SCENES[3]!.hold
    for (let k = 1; k < 6; k++) {
      // Each edge is fully lit before the next starts.
      const next = 0.8 + k * 0.42
      expect(edgeLit(next, k - 1)).toBe(1)
      expect(edgeLit(next, k)).toBe(0)
    }
    expect(edgeLit(hold - 1, 5)).toBe(1)
  })
})
