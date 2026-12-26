import { describe, expect, it } from "vitest"
import { fieldOfView } from "#domain/hexagramStar"
import { fitView, gridCentre, gridLayout, HEXAGRAMS, hexagramSegments, isSolid, KUN_INDEX, mixView, OPENING_VIEW, QIAN_INDEX } from "./videoGrid.ts"

describe("the 64 hexagrams", () => {
  it("are all 64, in the 64-hexagram animation's order, each beside its complement", () => {
    expect(new Set(HEXAGRAMS.map((h) => h.id)).size).toBe(64)
    for (let i = 0; i < 64; i += 2) {
      expect(HEXAGRAMS[i]!.id ^ HEXAGRAMS[i + 1]!.id).toBe(63)
      expect([HEXAGRAMS[i]!.side, HEXAGRAMS[i + 1]!.side]).toEqual([0, 1])
    }
    // Kun (green) then Qian (gold), first.
    expect([KUN_INDEX, QIAN_INDEX]).toEqual([0, 1])
  })

  it("draw solid lines whole and broken lines in two", () => {
    expect(hexagramSegments(63, [0, 0, 0])).toHaveLength(6)
    expect(hexagramSegments(0, [0, 0, 0])).toHaveLength(12)
    expect(isSolid(0b000001, 0)).toBe(true)
    expect(isSolid(0b000001, 5)).toBe(false)
    expect(hexagramSegments(0b100000, [0, 0, 0]).filter((s) => s.line === 5)).toHaveLength(1)
  })

  it("fill the screen in a grid shaped to it, with pairs kept side by side", () => {
    expect([gridLayout(1280 / 720).columns, gridLayout(1280 / 720).rows]).toEqual([8, 8])
    expect([gridLayout(1080 / 1350).columns, gridLayout(1080 / 1350).rows]).toEqual([8, 8])
    expect(gridLayout(1).columns).toBe(8)
    expect(gridLayout(4).columns).toBe(16)
    expect(gridLayout(0.25).columns).toBe(4)
    for (const aspect of [0.25, 0.5, 0.8, 1, 16 / 9, 2.4, 4]) {
      const layout = gridLayout(aspect)
      expect(layout.columns * layout.rows).toBe(64)
      expect(layout.columns % 2).toBe(0)
      // Within the screen, and filling most of it one way or the other.
      const shape = layout.halfWidth / layout.halfHeight
      expect(Math.abs(Math.log(shape / aspect))).toBeLessThan(0.45)
    }
    const layout = gridLayout(1)
    expect(gridCentre(layout, 0)[0]).toBeLessThan(gridCentre(layout, 1)[0])
    expect(gridCentre(layout, 0)[1]).toBeGreaterThan(gridCentre(layout, 63)[1])
  })

  it("frame a box with the opening's field of view", () => {
    const view = fitView([1, 2], 2, 1, 2, 0)
    const half = Math.tan((fieldOfView(2) * Math.PI) / 360) * view.z
    expect(view).toMatchObject({ x: 1, y: 2 })
    expect(half).toBeCloseTo(1, 9)
    expect(mixView(OPENING_VIEW, { x: 2, y: 0, z: 28 }, 0.5)).toEqual({ x: 1, y: 0, z: 14 })
  })
})
