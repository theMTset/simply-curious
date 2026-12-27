import { ChanceView } from "#components/ChanceView"
// The community's calibrations of one item, as a histogram with toggles:
// resolution, whose readings (all, or only approved calibrators', withheld
// while fewer than MIN_APPROVED_TESTERS of them have read the item),
// readings with a failed baseline
// or a "no" on permission (shown apart, never merged), and envelope version.
//
// The resolution rule is drawn, not just stated: the above/below-200 view
// counts every reading, and each finer view counts only readings made at
// that precision, with the counts used under each chart. Hawkins' level is
// listed, and marked on the scale, when his Map names the item.
//
// Every chart has a text alternative (its accessible name and a table), its
// toggles are buttons, and nothing moves under reduced motion. Loaded on
// demand (LazyCalibrationHistogram), so it stays out of the entry chunk and
// out of the pages' own chunks.
import "./CalibrationHistogram.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  type CalibrationStats,
  type Histogram,
  MIN_APPROVED_TESTERS,
  PUBLIC_READINGS_LIMIT,
  type PublicReading,
  type ResolutionStats,
  StatsCalibrators,
  type StatsFilters,
  StatsTagged,
  StatsVersion
} from "#domain/CalibrationStats"
import { type HawkinsMatch, hawkinsLevelOf } from "#domain/hawkins"
import { PRECISIONS, precisionLabel, precisionPhrase } from "#domain/narrowing"
import {
  type Bar,
  barPath,
  baseline,
  COLUMNS,
  columnBars,
  countAxis,
  levelTicks,
  plural,
  rangeLabel,
  resolutionCounting,
  resolutionSummary,
  share,
  SPLIT,
  splitBars,
  splitCounting,
  splitRows,
  splitSummary,
  THRESHOLD,
  tooltipAlign,
  xOf,
  yOf
} from "../chart.ts"
import { ItemStats, RetryItemStats } from "../queries/ItemStats.ts"
import { StatsClient } from "../services/StatsClient.ts"

export const EMPTY_TEXT = "No community calibration data yet"

// Public readings listed before "Show more".
const PUBLIC_SHOWN = 10

export const StatsItem = Schema.Struct({ kind: Schema.String, ref: Schema.String })

export const CalibrationHistogramMessage = UiSchema.TaggedEnum({
  // null: the above/below-200 view.
  ClickedResolution: { resolution: Schema.NullOr(Schema.Int) },
  ClickedCalibrators: { calibrators: StatsCalibrators },
  ClickedTagged: { tagged: StatsTagged },
  ClickedVersion: { version: StatsVersion },
  PointedAtBar: { key: Schema.String },
  LeftBar: {},
  ClickedTryAgain: {}
})
type Message = typeof CalibrationHistogramMessage.Type

const filtersOf = (
  model: { readonly calibrators: StatsCalibrators; readonly tagged: StatsTagged; readonly version: StatsVersion }
): StatsFilters => ({
  calibrators: model.calibrators,
  tagged: model.tagged,
  version: model.version
})

const isDefault = (filters: StatsFilters) => filters.calibrators === "all" && filters.tagged === "exclude" && filters.version === "all"

// Above or below 200, then each precision a tester can choose, then any
// older one (within 50 or 25, before 2026-12-18) that still has readings.
export const resolutionOptions = (
  histogram: Histogram | null
): ReadonlyArray<{ readonly value: number | null; readonly label: string }> => {
  const older = (histogram?.resolutions ?? [])
    .filter((r) => r.total > 0 && !PRECISIONS.some((p) => p === r.precision))
    .map((r) => r.precision)
  return [
    { value: null, label: `Above or below ${THRESHOLD}` },
    ...[...PRECISIONS, ...older].sort((a, b) => b - a).map((p) => ({ value: p, label: precisionLabel(p) }))
  ]
}
// Replaces the by-hand toggle (Matt, 2026-12-18: "make it about approved
// calibrators").
export const CALIBRATORS_LABEL = "Whose readings"
const calibratorOptions: ReadonlyArray<{ readonly value: StatsCalibrators; readonly label: string }> = [
  { value: "all", label: "All readings" },
  { value: "approved", label: "Approved calibrators" }
]
// Shown in place of a histogram the approved view withholds.
export const WITHHELD_TEXT =
  `Not shown yet: fewer than ${MIN_APPROVED_TESTERS} approved calibrators have read this, and with so few, the numbers could point to one person's readings.`
export const APPROVED_NOTE =
  "Approved calibrators are experienced muscle testers the site has approved. Who they are isn't shown, and public readings are listed under All readings."
const versionOptions: ReadonlyArray<{ readonly value: StatsVersion; readonly label: string }> = [
  { value: "all", label: "Both" },
  { value: "A", label: "Version A" },
  { value: "B", label: "Version B" }
]
const taggedOptions: ReadonlyArray<{ readonly value: StatsTagged; readonly label: string }> = [
  { value: "exclude", label: "Hide" },
  { value: "include", label: "Show apart" }
]

// An emotion's own number isn't on the Map: it is listed beside a level, so
// the words and the line name the level, never the emotion, with the number.
const hawkinsLine = (title: string, match: HawkinsMatch) =>
  match.via === "level"
    ? `On Hawkins' Map of Consciousness, ${match.level.name} is at ${match.level.calibration}.`
    : `Hawkins' Map of Consciousness lists ${title} as the emotion of ${match.level.name}, a level at ${match.level.calibration}.`

export const CalibrationHistogramNoDeps = Html.component({
  name: "CalibrationHistogram",
  // `item` is null when the page has no catalog record to calibrate yet.
  props: Schema.Struct({ item: Schema.NullOr(StatsItem), title: Schema.String }),
  model: Schema.Struct({
    resolution: Schema.NullOr(Schema.Int),
    calibrators: StatsCalibrators,
    tagged: StatsTagged,
    version: StatsVersion,
    // The bar under the pointer or keyboard focus, for its tooltip.
    pointed: Schema.NullOr(Schema.String)
  }),
  message: CalibrationHistogramMessage,
  queries: {
    stats: {
      query: ItemStats,
      args: ({ props, model }) =>
        props.item === null ? undefined : { params: { kind: props.item.kind, ref: props.item.ref }, query: filtersOf(model) }
    }
  }
}).make({
  init: () => ({ resolution: null, calibrators: "all", tagged: "exclude", version: "all", pointed: null }),
  update: ($, message) =>
    CalibrationHistogramMessage.match(message, {
      ClickedResolution: ({ resolution }) => $.evolve({ resolution, pointed: null }),
      ClickedCalibrators: ({ calibrators }) => $.evolve({ calibrators, pointed: null }),
      ClickedTagged: ({ tagged }) => $.evolve({ tagged, pointed: null }),
      ClickedVersion: ({ version }) => $.evolve({ version, pointed: null }),
      PointedAtBar: ({ key }) => $.evolve({ pointed: key }),
      LeftBar: () => $.evolve({ pointed: null }),
      ClickedTryAgain: () => {
        const item = $.props.item
        return item === null
          ? $.model
          : $.run(RetryItemStats.make({ kind: item.kind, ref: item.ref, filters: filtersOf($.model) }).pipe(Command.asNoop))
      }
    }),
  view: (h, model) => {
    const { item, title } = h.props
    const hawkins = hawkinsLevelOf(title)
    const filters = filtersOf(model)

    const pills = <A extends string | number | null>(
      id: string,
      label: string,
      options: ReadonlyArray<{ readonly value: A; readonly label: string; readonly count?: number | undefined }>,
      current: A,
      message: (value: A) => Message
    ) =>
      h.div.class("stats-toggle").attr("role", "group").attr("aria-labelledby", id).children(
        h.span.class("stats-toggle-label").id(id).children(label),
        options.map((o) =>
          h.button.key(String(o.value)).attr("type", "button")
            .class(o.value === current ? "stats-pill is-on" : "stats-pill")
            .attr("aria-pressed", o.value === current ? "true" : "false")
            .on("click", message(o.value))
            .children(
              o.label,
              o.count !== undefined && h.span.class("stats-pill-count").children(` · ${plural(o.count, "reading", "readings")}`)
            )
        )
      )

    // Each resolution's button says how many official readings it counts,
    // so the rule shows in the numbers: the split counts them all.
    const official = AsyncResult.isSuccess(h.queries.stats) ? h.queries.stats.value.official : null
    const countOf = (value: number | null) =>
      official === null
        ? undefined
        : value === null
        ? official.split.total
        : (official.resolutions.find((r) => r.precision === value)?.total ?? 0)

    const controls = h.div.class("stats-controls").children(
      pills(
        "stats-resolution",
        "Resolution",
        resolutionOptions(official).map((o) => ({ ...o, count: countOf(o.value) })),
        model.resolution,
        (resolution) => CalibrationHistogramMessage.ClickedResolution({ resolution })
      ),
      pills("stats-calibrators", CALIBRATORS_LABEL, calibratorOptions, model.calibrators, (calibrators) =>
        CalibrationHistogramMessage.ClickedCalibrators({ calibrators })),
      pills(
        "stats-tagged",
        "Failed baseline or \"no\" on permission",
        taggedOptions,
        model.tagged,
        (tagged) => CalibrationHistogramMessage.ClickedTagged({ tagged })
      ),
      pills("stats-version", "Envelope", versionOptions, model.version, (version) =>
        CalibrationHistogramMessage.ClickedVersion({ version }))
    )

    const rule = h.p.class("stats-rule").children(
      `Above or below ${THRESHOLD} counts every reading, since each one first asks about ${THRESHOLD}. `,
      "Within 100, within 10 and exact count only the readings made at that resolution. A number entered by hand counts as exact."
    )

    // A bar answers the pointer and keyboard focus alike, with its tooltip.
    const bar = (key: string, className: string, d: string, label: string) =>
      h.path.key(key).class(className).attrs({ d, tabindex: "0", role: "img", "aria-label": label })
        .on("pointerenter", CalibrationHistogramMessage.PointedAtBar({ key }))
        .on("focus", CalibrationHistogramMessage.PointedAtBar({ key }))
        .on("pointerleave", CalibrationHistogramMessage.LeftBar())
        .on("blur", CalibrationHistogramMessage.LeftBar())

    // A tooltip for the pointed bar, placed over it. The bar's own
    // accessible name says the same, so the tooltip is hidden from it.
    const tooltip = (series: string, bars: ReadonlyArray<Bar>, total: number, size: { width: number; height: number }) => {
      const pointed = bars.find((b) => `${series}:${b.key}` === model.pointed)
      if (pointed === undefined) return null
      const left = ((pointed.x + pointed.width / 2) / size.width) * 100
      const top = (pointed.y / size.height) * 100
      return h.div.class(`stats-tooltip is-${tooltipAlign(left)}`).attr("aria-hidden", "true")
        .style({ left: `${left}%`, top: `${top}%` })
        .children(
          h.strong(plural(pointed.count, "reading", "readings")),
          h.span(` ${pointed.label} · ${share(pointed.count, total)}`)
        )
    }

    const emptyText = (series: string, histogram: Histogram, resolution: ResolutionStats | null) =>
      histogram.total === 0
        ? (series === "tagged"
          ? "No readings like these yet"
          : isDefault(filters) || item === null
          ? EMPTY_TEXT
          : "No readings match these choices yet")
        : resolution !== null && resolution.total === 0
        ? `No readings made ${precisionPhrase(resolution.precision)} yet`
        : null

    const splitChart = (series: string, histogram: Histogram, name: string) => {
      const bars = splitBars(histogram)
      const empty = emptyText(series, histogram, null)
      return h.div.class("stats-scroll").children(h.div.class("stats-figure").children(
        h.svg.class("stats-chart").attrs({
          viewBox: `0 0 ${SPLIT.width} ${SPLIT.height}`,
          role: "group",
          "aria-label": `${name}. ${splitSummary(histogram)}`
        }).children(
          h.line.class("stats-axis").attrs({
            x1: String(SPLIT.left),
            x2: String(SPLIT.left),
            y1: String(SPLIT.top),
            y2: String(SPLIT.top + 2 * SPLIT.rowHeight)
          }),
          bars.map((b) =>
            h.g.key(b.key).children(
              h.svgText.class("stats-row-label").attrs({
                x: String(SPLIT.left - 10),
                y: String(b.y + b.height / 2),
                "text-anchor": "end",
                "dominant-baseline": "middle",
                "aria-hidden": "true"
              }).children(b.label),
              b.count > 0 && bar(
                `${series}:${b.key}`,
                `stats-bar is-${series}`,
                barPath(b, "right"),
                `${b.label}: ${plural(b.count, "reading", "readings")}, ${share(b.count, histogram.split.total)}`
              ),
              h.svgText.class("stats-value").attrs({
                x: String(SPLIT.left + b.width + 8),
                y: String(b.y + b.height / 2),
                "dominant-baseline": "middle",
                "aria-hidden": "true"
              }).children(String(b.count))
            )
          ),
          empty !== null && h.svgText.class("stats-empty").attrs({
            x: String(SPLIT.width / 2),
            y: String(SPLIT.top + 2 * SPLIT.rowHeight + 24),
            "text-anchor": "middle"
          }).children(empty)
        ),
        tooltip(series, bars, histogram.split.total, SPLIT)
      ))
    }

    const columnsChart = (series: string, histogram: Histogram, resolution: ResolutionStats, name: string) => {
      const bars = columnBars(resolution)
      const axis = countAxis(Math.max(0, ...resolution.bins.map((bin) => bin.count)))
      const empty = emptyText(series, histogram, resolution)
      const hawkinsX = hawkins === null ? null : xOf(hawkins.value)
      return h.div.class("stats-scroll").children(h.div.class("stats-figure").children(
        h.svg.class("stats-chart").attrs({
          viewBox: `0 0 ${COLUMNS.width} ${COLUMNS.height}`,
          role: "group",
          "aria-label": `${name}. ${resolutionSummary(resolution)}`
        }).children(
          // Count gridlines, hairline and recessive.
          empty === null && axis.ticks.map((tick) =>
            h.g.key(`y${tick}`).attr("aria-hidden", "true").children(
              h.line.class(tick === 0 ? "stats-axis" : "stats-grid").attrs({
                x1: String(COLUMNS.left),
                x2: String(COLUMNS.width - COLUMNS.right),
                y1: String(yOf(tick, axis.top)),
                y2: String(yOf(tick, axis.top))
              }),
              h.svgText.class("stats-tick").attrs({
                x: String(COLUMNS.left - 8),
                y: String(yOf(tick, axis.top)),
                "text-anchor": "end",
                "dominant-baseline": "middle"
              }).children(String(tick))
            )
          ),
          empty !== null && h.line.class("stats-axis").attrs({
            x1: String(COLUMNS.left),
            x2: String(COLUMNS.width - COLUMNS.right),
            y1: String(baseline),
            y2: String(baseline)
          }),
          // The 0 to 1000 scale, labeled every 200.
          levelTicks.map((level) =>
            h.g.key(`x${level}`).attr("aria-hidden", "true").children(
              h.line.class("stats-axis").attrs({
                x1: String(xOf(level)),
                x2: String(xOf(level)),
                y1: String(baseline),
                y2: String(baseline + 4)
              }),
              level % 200 === 0 && h.svgText.class("stats-tick").attrs({
                x: String(xOf(level)),
                y: String(baseline + 18),
                "text-anchor": "middle"
              }).children(String(level))
            )
          ),
          // The 200 line every reading first asks about, with its two sides.
          h.g.attr("aria-hidden", "true").children(
            h.line.class("stats-threshold").attrs({
              x1: String(xOf(THRESHOLD)),
              x2: String(xOf(THRESHOLD)),
              y1: String(COLUMNS.top - 20),
              y2: String(baseline)
            }),
            h.svgText.class("stats-side").attrs({
              x: String(xOf(THRESHOLD) - 6),
              y: String(COLUMNS.top - 10),
              "text-anchor": "end"
            }).children(`Below ${THRESHOLD}`),
            h.svgText.class("stats-side").attrs({ x: String(xOf(THRESHOLD) + 6), y: String(COLUMNS.top - 10) })
              .children(`${THRESHOLD} and above`)
          ),
          bars.map((b) =>
            bar(
              `${series}:${b.key}`,
              `stats-bar is-${series}`,
              barPath(b, "top"),
              `${b.label}: ${plural(b.count, "reading", "readings")}, ${share(b.count, resolution.total)}`
            )
          ),
          // Hawkins' level: a dashed reference line with its name and number.
          hawkins !== null && hawkinsX !== null && h.g.attr("aria-hidden", "true").children(
            h.line.class("stats-reference").attrs({
              x1: String(hawkinsX),
              x2: String(hawkinsX),
              y1: String(COLUMNS.top),
              y2: String(baseline)
            }),
            h.svgText.class("stats-reference-label").attrs({
              x: String(hawkinsX + (hawkinsX > COLUMNS.width * 0.7 ? -6 : 6)),
              y: String(COLUMNS.top + 12),
              "text-anchor": hawkinsX > COLUMNS.width * 0.7 ? "end" : "start"
            }).children(`Hawkins: ${hawkins.level.name}, ${hawkins.level.calibration}`)
          ),
          empty !== null && h.svgText.class("stats-empty").attrs({
            x: String(COLUMNS.left + (COLUMNS.width - COLUMNS.left - COLUMNS.right) / 2),
            y: String(COLUMNS.top + (baseline - COLUMNS.top) / 2),
            "text-anchor": "middle"
          }).children(empty)
        ),
        tooltip(series, bars, resolution.total, COLUMNS)
      ))
    }

    const resolutionOf = (histogram: Histogram) =>
      model.resolution === null ? null : histogram.resolutions.find((r) => r.precision === model.resolution) ??
        { precision: model.resolution, total: 0, bins: [] }

    const chart = (series: "official" | "tagged", histogram: Histogram, name: string) => {
      const resolution = resolutionOf(histogram)
      return h.div.class("stats-chart-block").children(
        resolution === null ? splitChart(series, histogram, name) : columnsChart(series, histogram, resolution, name),
        ChanceView(h, histogram.split, resolution),
        h.p.class("stats-counting").children(
          resolution === null ? splitCounting(histogram) : resolutionCounting(histogram, resolution)
        ),
        table(histogram, resolution, name)
      )
    }

    const table = (histogram: Histogram, resolution: ResolutionStats | null, name: string) => {
      const rows = resolution === null
        ? splitRows(histogram).map((row) => ({ key: row.key, label: row.label, count: row.count }))
        : resolution.bins.filter((bin) => bin.count > 0).map((bin) => ({
          key: `${bin.lo}-${bin.hi}`,
          label: rangeLabel(bin.lo, bin.hi),
          count: bin.count
        }))
      const total = resolution === null ? histogram.split.total : resolution.total
      return h.details.class("stats-table").children(
        h.summary("Show the numbers as a table"),
        h.table(
          h.caption(name),
          h.thead(h.tr(h.th.attr("scope", "col").children("Range"), h.th.attr("scope", "col").children("Readings"), h.th.attr("scope", "col").children("Share"))),
          h.tbody(
            rows.length === 0
              ? h.tr(h.td.attr("colspan", "3").children("No readings yet"))
              : rows.map((row) =>
                h.tr.key(row.key).children(h.th.attr("scope", "row").children(row.label), h.td(String(row.count)), h.td(share(row.count, total)))
              )
          ),
          h.tfoot(h.tr(h.th.attr("scope", "row").children("Readings counted"), h.td(String(total)), h.td(total === 0 ? "" : "100%")))
        )
      )
    }

    const publicList = (readings: ReadonlyArray<PublicReading>) =>
      readings.length > 0 && h.section.class("stats-public").attr("aria-labelledby", "stats-public-title").children(
        h.h3.id("stats-public-title").children("Public readings"),
        h.p.class("muted").children(
          readings.length >= PUBLIC_READINGS_LIMIT
            ? `The newest ${PUBLIC_READINGS_LIMIT} readings by members who chose to share theirs, newest first.`
            : "Readings by members who chose to share theirs, newest first."
        ),
        publicItems(readings.slice(0, PUBLIC_SHOWN)),
        readings.length > PUBLIC_SHOWN && h.details.class("stats-more").children(
          h.summary(`Show ${plural(readings.length - PUBLIC_SHOWN, "more reading", "more readings")}`),
          publicItems(readings.slice(PUBLIC_SHOWN))
        )
      )

    const publicItems = (readings: ReadonlyArray<PublicReading>) =>
      h.ul(
        readings.map((reading) =>
          h.li.children(
            h.strong(reading.name),
            `: ${rangeLabel(reading.lo, reading.hi)}, ${precisionPhrase(reading.precision)}, on ${reading.finishedOn}`,
            !reading.official && h.span.class("muted").children(" (a failed baseline or a \"no\" on permission)")
          )
        )
      )

    const taggedBlock = (stats: CalibrationStats) =>
      stats.tagged !== null && h.section.class("stats-tagged").attr("aria-labelledby", "stats-tagged-title").children(
        h.h3.id("stats-tagged-title").children("Readings with a failed baseline or a \"no\" on permission"),
        !stats.withheld.tagged && h.p.class("muted").children(
          `Kept apart from the official readings above: ${plural(stats.tagged.baselineFailed, "reading", "readings")} with a failed baseline, ${
            plural(stats.tagged.permissionNo, "reading", "readings")
          } with a "no" on permission (a reading can have both).`
        ),
        stats.withheld.tagged
          ? h.p.class("stats-withheld").children(WITHHELD_TEXT)
          : chart("tagged", stats.tagged, `Readings of ${title} with a failed baseline or a "no" on permission`)
      )

    const officialName = `Official community readings of ${title}`

    const body = () => {
      if (item === null) {
        const none = { total: 0, split: { threshold: THRESHOLD, above: 0, below: 0, total: 0 }, resolutions: [] }
        return h.div(
          chart("official", none, officialName),
          h.p.class("muted").children(
            `Calibration sessions draw from the archive's catalog records. Once ${title} has its own record, its readings will show here.`
          )
        )
      }
      const result = h.queries.stats
      return AsyncResult.match(result, {
        onInitial: () => h.p.class("muted").attr("role", "status").children("Loading community calibrations…"),
        onFailure: ({ waiting }) =>
          Option.exists(AsyncResult.error(result), (error) => error._tag === "StatsUnavailable")
            ? h.p.class("muted").children(EMPTY_TEXT)
            : h.div.class("article-status").attr("role", "alert").children(
              h.p(waiting ? "Trying again…" : "The community calibrations couldn't be loaded. Check your connection, then try again."),
              h.button.class("archive-button").attr("type", "button")
                .on("click", CalibrationHistogramMessage.ClickedTryAgain())
                .children("Try again")
            ),
        onSuccess: ({ value, waiting }) =>
          h.div.class(waiting ? "stats-body is-waiting" : "stats-body").attr("aria-busy", waiting ? "true" : "false").children(
            model.calibrators === "approved" && h.p.class("muted stats-approved-note").children(APPROVED_NOTE),
            value.withheld.official
              ? h.p.class("stats-withheld").attr("role", "status").children(WITHHELD_TEXT)
              : chart("official", value.official, officialName),
            taggedBlock(value),
            publicList(value.publicReadings)
          )
      })
    }

    return h.section.class("calibration-stats").attr("aria-labelledby", "calibration-stats-title").children(
      h.h2.id("calibration-stats-title").children("Community calibrations"),
      h.p.class("muted").children(
        `Blind readings of ${title} from real calibration sessions, shared anonymously unless a member chose to make theirs public. Practice readings never count here.`
      ),
      hawkins !== null && h.p.class("stats-hawkins").children(hawkinsLine(title, hawkins)),
      controls,
      rule,
      body()
    )
  }
})

export const CalibrationHistogram = CalibrationHistogramNoDeps.pipe(
  Component.provide(Layer.mergeAll(ItemStats.layer, RetryItemStats.layer).pipe(Layer.provide(StatsClient.layer)))
)
