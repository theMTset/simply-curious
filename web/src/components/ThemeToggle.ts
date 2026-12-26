import { Effect, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { nextTheme, type Theme } from "#domain/theme"

const ThemeMessage = UiSchema.TaggedEnum({
  ClickedToggle: {},
  CompletedToggleTheme: { theme: Schema.Literals(["light", "dark"]) }
})

// Reads the theme in effect (the saved choice, else the browser's setting,
// else dark: Matt, 2026-12-25), flips it, applies it to the page and saves
// it. Browser I/O, so a Command.
class ToggleTheme extends Command.Service<ToggleTheme>()("theme/ToggleTheme", {
  args: {},
  success: ThemeMessage
}) {
  static readonly layer = this.toLayer(Effect.succeed(() =>
    Effect.sync(() => {
      const root = document.documentElement
      const chosen = root.dataset.theme
      const current: Theme = chosen === "light" || chosen === "dark"
        ? chosen
        : matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"
      const theme = nextTheme(current)
      root.dataset.theme = theme
      try { localStorage.setItem("sc-theme", theme) } catch { /* private mode */ }
      return ThemeMessage.CompletedToggleTheme({ theme })
    })
  ))
}

const iconAttrs = {
  viewBox: "0 0 24 24",
  width: "20",
  height: "20",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "1.5",
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
  "aria-hidden": "true"
} as const

export const ThemeToggle = Html.component({
  name: "ThemeToggle",
  model: Schema.Struct({ theme: Schema.NullOr(Schema.Literals(["light", "dark"])) }),
  message: ThemeMessage
}).make({
  init: () => ({ theme: null }),
  update: ($, message) =>
    ThemeMessage.match(message, {
      ClickedToggle: () => $.run(ToggleTheme.make({})),
      CompletedToggleTheme: ({ theme }) => $.evolve({ theme })
    }),
  // A moon in the light theme and a sun in the dark one, the theme a press
  // switches to. Both are drawn; the stylesheet shows the one that fits the
  // theme in effect, so the right one shows before any script has run.
  view: (h, { theme }) =>
    h.button.class("theme-toggle icon-button")
      .attr("type", "button")
      .attr("aria-label", "Switch between light and dark theme")
      .attr("title", theme === null ? "Switch theme" : `Theme: ${theme}`)
      .on("click", ThemeMessage.ClickedToggle())
      .children(
        h.svg.class("icon icon-moon").attrs(iconAttrs).children(
          h.path.attr("d", "M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z")
        ),
        h.svg.class("icon icon-sun").attrs(iconAttrs).children(
          h.circle.attrs({ cx: "12", cy: "12", r: "4" }),
          h.path.attr("d", "M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4")
        )
      )
}).pipe(Component.provide(ToggleTheme.layer))
