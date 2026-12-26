// The Map of Consciousness as horizontal bars, highest first, with the 200
// threshold marked between power and force. Each level is a button: its
// name and bar always show, and its emotion and Hawkins' number show on
// hover (CSS), on focus and on a tap (the Model's `active`), since a tap
// doesn't reliably focus or hover a button on every phone. The details are
// in the button's accessible name either way, so a screen reader hears them whether
// or not they show. One tab stop: arrow keys, Home and End move between the
// levels (a roving tabindex). Only Hawkins' published Map (domain/hawkins.ts);
// the words are DRAFT copy in domain/home.ts.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { abovePower, barShare, belowForce, type Level, levels } from "#domain/hawkins"
import { homeSections } from "#domain/home"

const copy = homeSections.map

export const MapBarsMessage = UiSchema.TaggedEnum({
  FocusedLevel: { index: Schema.Int },
  ClickedLevel: { index: Schema.Int },
  PressedLevelKey: { index: Schema.Int, key: Schema.String },
  CompletedFocus: {}
})
export type MapBarsMessage = typeof MapBarsMessage.Type

const Bar = Html.ref("MapBars.bar", "button")

const moveKeys = new Set(["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End"])

// Where a key moves from `index`, kept within the levels (no wrapping).
export const nextIndex = (index: number, key: string, count = levels.length): number =>
  key === "Home"
    ? 0
    : key === "End"
    ? count - 1
    : key === "ArrowDown" || key === "ArrowRight"
    ? Math.min(count - 1, index + 1)
    : key === "ArrowUp" || key === "ArrowLeft"
    ? Math.max(0, index - 1)
    : index

// The detail a level's bar shows: its number and its emotion.
export const levelDetail = (level: Level) => `${level.calibration} · ${level.emotion}`
// A level's accessible name: its name, then its details, shown or not.
export const levelLabel = (level: Level) => `${level.name}, ${levelDetail(level)}`

export const MapBars = Html.component({
  name: "MapBars",
  model: Schema.Struct({
    // The level whose details show after a tap or focus, by index in
    // `levels`, or null for none.
    active: Schema.NullOr(Schema.Int),
    // The one level in the tab order.
    cursor: Schema.Int
  }),
  message: MapBarsMessage
}).make({
  init: () => ({ active: null, cursor: 0 }),
  update: ($, message) =>
    MapBarsMessage.match(message, {
      FocusedLevel: ({ index }) => $.evolve({ active: index, cursor: index }),
      ClickedLevel: ({ index }) => $.evolve({ active: index, cursor: index }),
      PressedLevelKey: ({ index, key }) => {
        const to = nextIndex(index, key)
        return to === index
          ? $.model
          : $.evolve({ active: to, cursor: to }).run(
            HtmlCommand.focus(Bar.at(levels[to]!.name), () => MapBarsMessage.CompletedFocus())
          )
      },
      CompletedFocus: () => $.model
    }),
  view: (h, { active, cursor }) => {
    const bar = (level: Level) => {
      const index = levels.indexOf(level)
      return h.li.key(level.name).class(`map-level is-${level.band}`).children(
        h.button.ref(Bar.at(level.name))
          .class(active === index ? "map-bar is-active" : "map-bar")
          // The name with the details, as one phrase (the grid makes its
          // parts blocks, which a browser would join with odd spaces).
          .attrs({ type: "button", tabindex: index === cursor ? "0" : "-1", "aria-label": levelLabel(level) })
          .style({ "--share": barShare(level).toFixed(3) })
          .on("focus", MapBarsMessage.FocusedLevel({ index }))
          .on("click", MapBarsMessage.ClickedLevel({ index }))
          .on("keydown", ({ key }) => moveKeys.has(key) ? MapBarsMessage.PressedLevelKey({ index, key }) : undefined, {
            preventDefault: true
          })
          .children(
            h.span.class("map-bar-name").children(level.name),
            h.span.class("map-bar-detail").children(levelDetail(level)),
            h.span.class("map-bar-track").attr("aria-hidden", "true").children(h.span.class("map-bar-fill"))
          )
      )
    }
    return h.figure.class("map-bars").children(
      h.figcaption.children(
        h.span.class("map-bars-title").id("map-bars-title").children(copy.barsTitle),
        h.span.class("map-bars-hint").children(copy.barsHint)
      ),
      h.ol.class("map-bars-list").attr("aria-labelledby", "map-bars-title").children(
        ...abovePower.map(bar),
        h.li.key("threshold").class("map-threshold").children(copy.threshold),
        ...belowForce.map(bar)
      )
    )
  }
})

