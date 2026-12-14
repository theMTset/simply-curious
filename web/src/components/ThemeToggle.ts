import { Effect, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { nextTheme, type Theme } from "#domain/theme"

const ThemeMessage = UiSchema.TaggedEnum({
  ClickedToggle: {},
  CompletedToggleTheme: { theme: Schema.Literals(["light", "dark"]) }
})

// Reads the theme in effect (the saved choice, else the system setting),
// flips it, applies it to the page and saves it. Browser I/O, so a Command.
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
        : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
      const theme = nextTheme(current)
      root.dataset.theme = theme
      try { localStorage.setItem("sc-theme", theme) } catch { /* private mode */ }
      return ThemeMessage.CompletedToggleTheme({ theme })
    })
  ))
}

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
  view: (h, { theme }) =>
    h.button.class("theme-toggle")
      .attr("aria-label", "Switch between light and dark theme")
      .attr("title", theme === null ? "Switch theme" : `Theme: ${theme}`)
      .on("click", ThemeMessage.ClickedToggle())
      .children("◐")
}).pipe(Component.provide(ToggleTheme.layer))
