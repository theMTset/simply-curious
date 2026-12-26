// A small line emblem for each featured page that has no picture of its own,
// drawn in the site's gold from the tokens (currentColor), so it suits both
// themes. Decorative: the card's title says what the page is.
import type { Html } from "effect/ui/html"
import type { FeatureId } from "#domain/featured"

const CX = 60
const CY = 40
const f = (n: number) => n.toFixed(2)

// A point on a circle round the centre, at a turn (0 = top, clockwise).
const at = (r: number, turn: number, cx = CX, cy = CY) => {
  const a = turn * 2 * Math.PI
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const
}

const circle = (cx: number, cy: number, r: number) =>
  `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`

const spokes = (count: number, inner: number, outer: number) =>
  Array.from({ length: count }, (_, i) => {
    const [x1, y1] = at(inner, i / count)
    const [x2, y2] = at(outer, i / count)
    return `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`
  }).join("")

// A hexagram, top line first: true for a solid line, false for a broken one.
const hexagram = (x: number, solid: boolean) =>
  Array.from({ length: 6 }, (_, i) => {
    const y = 18 + i * 9
    return solid ? `M${x} ${y}h28` : `M${x} ${y}h11M${x + 17} ${y}h11`
  }).join("")

// The Tree of Life's ten spheres, and the paths between them.
const tree = [[60, 7], [80, 17], [40, 17], [80, 37], [40, 37], [60, 45], [80, 57], [40, 57], [60, 65], [60, 75]] as const
const treePaths = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 5], [1, 5], [2, 5], [3, 6], [4, 7], [5, 6], [5, 7], [6, 7], [5, 8], [6, 8], [7, 8], [8, 9], [0, 5]] as const

const emblemPath = (id: FeatureId): string => {
  switch (id) {
    case "muscle-testing":
      // A sealed envelope, as each blind statement is shown.
      return "M30 22h60v38h-60zM30 22l30 22l30-22" + circle(60, 44, 4)
    case "hawkins":
      // The scale, with the threshold at 200 marked across it.
      return "M60 8v64" + Array.from({ length: 9 }, (_, i) => `M${i === 5 ? 40 : 54} ${f(12 + i * 7)}h${i === 5 ? 40 : 12}`).join("")
    case "human-design":
      // Centres stacked as on a BodyGraph, simplified.
      return "M60 8l6 9h-12zM54 22h12l-6 9zM54 34h12v10h-12zM60 47l7 7l-7 7l-7-7zM40 56l9 5l-9 5zM80 56l-9 5l9 5zM54 64h12v10h-12z"
    case "astrology":
      return circle(CX, CY, 32) + circle(CX, CY, 22) + spokes(12, 22, 32) + circle(CX, CY, 4)
    case "kabbalah":
      return treePaths.map(([a, b]) => `M${tree[a][0]} ${tree[a][1]}L${tree[b][0]} ${tree[b][1]}`).join("") +
        tree.map(([x, y]) => circle(x, y, 3)).join("")
    case "chakra-system":
      return "M60 6v68" + Array.from({ length: 7 }, (_, i) => circle(60, 10 + i * 10, 3.5)).join("")
    case "sacred-geometry":
      // Six circles round one (only drawn if its picture is missing).
      return circle(CX, CY, 14) + Array.from({ length: 6 }, (_, i) => circle(...at(14, i / 6), 14)).join("")
    case "i-ching":
      return hexagram(24, true) + hexagram(68, false)
    case "mobius":
      // A figure-eight: one line that runs over both loops and meets itself.
      return "M60 40C48 22 22 22 22 40S48 58 60 40S98 22 98 40S72 58 60 40"
  }
}

export const FeatureEmblem = <M>(h: Html.H<M>, id: FeatureId) =>
  h.svg.class("feature-emblem").attrs({ viewBox: "0 0 120 80", "aria-hidden": "true" }).children(
    h.path.attr("d", emblemPath(id))
  )
