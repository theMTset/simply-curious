import type { Html } from "effect/ui/html"

// A star tetrahedron seen from above: two triangles and the lines to the
// centre. Decorative, so hidden from assistive technology.
export const StarTetrahedron = <Msg>(h: Html.H<Msg>) => {
  const points = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2
    return [100 + 80 * Math.cos(a), 100 + 80 * Math.sin(a)] as const
  })
  const triangle = (idx: ReadonlyArray<number>) =>
    idx.map((i) => {
      const [x, y] = points[i]!
      return `${x.toFixed(2)},${y.toFixed(2)}`
    }).join(" ")
  return h.svg.class("star-tetrahedron").attrs({ viewBox: "0 0 200 200", "aria-hidden": "true" }).children(
    h.circle.attrs({ cx: "100", cy: "100", r: "92", fill: "none", stroke: "currentColor", "stroke-width": "0.6", opacity: "0.5" }),
    h.polygon.attrs({ points: triangle([0, 2, 4]), fill: "none", stroke: "currentColor", "stroke-width": "1.2" }),
    h.polygon.attrs({ points: triangle([1, 3, 5]), fill: "none", stroke: "currentColor", "stroke-width": "1.2" }),
    ...points.map(([x, y], i) =>
      h.line.key(String(i)).attrs({
        x1: "100", y1: "100", x2: x.toFixed(2), y2: y.toFixed(2), stroke: "currentColor", "stroke-width": "0.6", opacity: "0.7"
      })
    ),
    h.circle.attrs({ cx: "100", cy: "100", r: "3", fill: "currentColor" })
  )
}
