import type { Html } from "effect/ui/html"
import { abovePower, belowForce, type Level, THRESHOLD } from "#domain/hawkins"

// The Map of Consciousness as a table: one row per level, highest first,
// with the 200 threshold as a row of its own between power and force.
export const HawkinsScale = <Msg>(h: Html.H<Msg>) => {
  const row = (level: Level) =>
    h.tr.key(level.name).class(`scale-row ${level.band}`).children(
      h.td.class("scale-number").children(level.calibration),
      h.th.attr("scope", "row").class("scale-name").children(level.name),
      h.td.class("scale-emotion").children(level.emotion)
    )
  return h.table.class("hawkins-scale").children(
    h.caption.children("The Map of Consciousness, by calibration"),
    h.thead.children(
      h.tr.children(
        h.th.attr("scope", "col").children("Calibration"),
        h.th.attr("scope", "col").children("Level"),
        h.th.attr("scope", "col").children("Emotion")
      )
    ),
    h.tbody.children(
      ...abovePower.map(row),
      h.tr.key("threshold").class("scale-threshold").children(
        h.td.attr("colspan", "3").children(`${THRESHOLD}: the threshold. Power above, force below.`)
      ),
      ...belowForce.map(row)
    )
  )
}
