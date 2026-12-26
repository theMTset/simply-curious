import { expect, it } from "vitest"
import { centers, pairs, segments } from "./equilibrium.ts"
import { length, sub } from "./hexagramStar.ts"

it("assembles all six-bit patterns in 32 unique complementary pairs", () => {
  expect(new Set(centers.map(String)).size).toBe(32)
  expect(new Set(pairs.map((p) => p.id)).size).toBe(64)
  for (let i = 0; i < 64; i += 2) expect(pairs[i]!.id ^ pairs[i + 1]!.id).toBe(63)
  expect(segments(0, 0, 0, false)).toHaveLength(576)
})
it("keeps all 384 rigid edges through pairing, assembly and rotation", () => {
  for (const t of [1, 1.5, 2, 2.6, 3, 4]) {
    const lines = segments(t, .5, .25, true)
    expect(lines).toHaveLength(384)
    for (const line of lines) expect(length(sub(line.a, line.b))).toBeCloseTo(Math.sqrt(8), 8)
  }
})
