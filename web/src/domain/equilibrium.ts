// The 32 sites and complementary pairs from the original geometry experiment.
// Units are one half cube edge. The inner eight stars share the origin.
import { add, clamp01, lerp, lerp3, scale, tilt, type Vec3, yaw } from "./hexagramStar.ts"

const sites = (): Vec3[] => {
  const out: Vec3[] = []
  const axis = [-3, -1, 1, 3]
  for (const x of axis) for (const y of axis) for (const z of axis) {
    const p: Vec3 = [x, y, z]
    if (p.every((v) => Math.abs(v) === 1) || Math.max(...p) - Math.min(...p) === 4) out.push(p)
  }
  return out
}
export const centers = sites()
const vertices: Vec3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
const edges = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]] as const
export const pairs = centers.flatMap((center, i) => [i, i ^ 63].map((id, side) => ({
  id, center, side, index: i, corners: vertices.map((p) => scale(p, side ? -1 : 1))
})))
export const stages = ["64 hexagrams", "64 tetrahedra", "32 complementary pairs", "Vector equilibrium", "Isometric view"]
const ease = (x: number) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

export const segments = (time: number, spin: number, pitch: number, wide: boolean) => {
  const fold = ease(time), join = ease(time - 1), assemble = ease(time - 2), align = ease(time - 3)
  const columns = wide ? 8 : 4
  const rows = 32 / columns
  const lines: Array<{ a: Vec3; b: Vec3; side: number }> = []
  const angle = lerp(-.48, -Math.PI / 4, align) + spin
  const elevation = lerp(.32, Math.asin(1 / Math.sqrt(3)), align) + pitch
  const turn = (v: Vec3) => tilt(yaw(v, angle), elevation)
  for (const { id, center, side, index, corners } of pairs) {
    const grid: Vec3 = [
      (index % columns - (columns - 1) / 2) * lerp(7.6, 4, join) + (side ? 1 : -1) * 1.78 * (1 - join),
      ((rows - 1) / 2 - Math.floor(index / columns)) * 4, 0
    ]
    const at = lerp3(grid, turn(center), assemble)
    for (const [bit, [i, j]] of edges.entries()) {
      const y = (bit - 2.5) * .45
      const a = add(at, lerp3([-1.22, y, 0], turn(corners[i]!), fold))
      const b = add(at, lerp3([1.22, y, 0], turn(corners[j]!), fold))
      if ((id & (1 << bit)) || fold === 1) lines.push({ a, b, side })
      else {
        const gap = .11 * (1 - fold)
        lines.push({ a, b: lerp3(a, b, .5 - gap), side }, { a: lerp3(a, b, .5 + gap), b, side })
      }
    }
  }
  return lines.sort((l, r) => l.a[2] + l.b[2] - r.a[2] - r.b[2])
}
