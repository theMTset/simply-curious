// A small line icon for each of the archive's categories, in the same style
// as the featured pages' emblems (featureEmblem.ts): round-ended strokes in
// the site's gold (currentColor), so it suits both themes. Decorative: the
// category's name says what it is. A category the icons don't know yet gets
// a plain ring.
import type { Html } from "effect/ui/html"

const f = (n: number) => n.toFixed(2)
const circle = (cx: number, cy: number, r: number) =>
  `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`

// Drawn on a 48 by 48 grid.
export const categoryIcons: Readonly<Record<string, string>> = {
  // A head and shoulders.
  people: circle(24, 16, 7) + "M10 40c0-8 6-13 14-13s14 5 14 13",
  // A pediment on four columns.
  organizations: "M8 17L24 8l16 9zM13 21v15M21 21v15M27 21v15M35 21v15M8 40h32",
  // An open book.
  media: "M24 15c-5-4-11-4-16-2v24c5-2 11-2 16 2c5-4 11-4 16-2V13c-5-2-11-2-16 2zM24 15v24",
  // Rings in rings, joined: a system of parts.
  systems: circle(24, 24, 16) + circle(24, 24, 6) + "M24 18V8M29.2 27l8.66 5M18.8 27l-8.66 5" +
    circle(24, 8, 2) + circle(37.86, 32, 2) + circle(10.14, 32, 2),
  // A light bulb.
  ideas: "M18 31c-4-3-6-7-6-11a12 12 0 0 1 24 0c0 4-2 8-6 11v3H18zM19 38h10M21 42h6",
  // A spiral, turning inward.
  "inner-world": "M24 24a2 2 0 0 1 4 0a4 4 0 0 1-8 0a6 6 0 0 1 12 0a8 8 0 0 1-16 0a10 10 0 0 1 20 0a12 12 0 0 1-24 0",
  // A lotus on still water.
  practices: "M24 34c-5-4-7-11 0-20c7 9 5 16 0 20zM24 34c-7 0-13-3-15-9c6-1 12 2 15 9zM24 34c7 0 13-3 15-9c-6-1-12 2-15 9zM10 39h28",
  // A map pin.
  places: "M24 42s12-12 12-21a12 12 0 0 0-24 0c0 9 12 21 12 21z" + circle(24, 21, 4),
  // A leaf and its vein.
  lifeforms: "M11 37C11 21 21 11 37 11c0 16-10 26-26 26zM11 37l18-18",
  // An hourglass: time passing.
  events: "M14 8h20M14 40h20M16 8c0 10 16 12 16 16s-16 6-16 16M32 8c0 10-16 12-16 16s16 6 16 16",
  // A flask.
  "objects-substances": "M20 8h8M21 8v12l-9 16a3 3 0 0 0 3 4h18a3 3 0 0 0 3-4l-9-16V8M15.5 30h17",
  // A speech bubble with lines of writing: members' own words.
  opinion: "M9 10h30a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H23l-9 7v-7H9a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4zM13 18h22M13 25h15"
}

export const categoryIconPath = (slug: string): string => categoryIcons[slug] ?? circle(24, 24, 14)

export const CategoryIcon = <M>(h: Html.H<M>, slug: string) =>
  h.svg.class("category-icon").attrs({ viewBox: "0 0 48 48", "aria-hidden": "true" }).children(
    h.path.attr("d", categoryIconPath(slug))
  )
