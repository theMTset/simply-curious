// Home's first section below the opening screen: what Simply Curious is,
// then the chooser (Matt's funnel, 2026-12-26): "What excites you most?" and
// four one-tap paths in his order, practice, the archive, building the site
// and future ideas. No sign-in to choose. The words are in domain/about.ts
// (`homeMessage`).
import { Schema } from "effect"
import { Html } from "effect/ui/html"
import { homeMessage } from "#domain/about"

const { chooser } = homeMessage

// One line icon per path, drawn in the gold accent (Home.css).
const iconPaths: Record<(typeof chooser.paths)[number]["icon"], ReadonlyArray<string>> = {
  // A hand, palm out: muscle testing.
  practice: ["M8 13V5.5a1.5 1.5 0 0 1 3 0V11", "M11 10V4a1.5 1.5 0 0 1 3 0v6", "M14 10V5.5a1.5 1.5 0 0 1 3 0V12", "M17 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1.2a6 6 0 0 1-4.6-2.2L3.6 15a1.6 1.6 0 0 1 2.4-2.1L8 15"],
  // An open book: the archive.
  archive: ["M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5", "M12 6.5C14 5 17 4.5 21 5v13c-4-.5-7 0-9 1.5", "M12 6.5v13"],
  // A wrench: building the site.
  build: ["M14.7 6.3a4 4 0 0 0-5.4 5l-6 6a1.9 1.9 0 0 0 2.7 2.7l6-6a4 4 0 0 0 5-5.4l-2.5 2.5-2.3-.5-.5-2.3z"],
  // A light bulb: future ideas.
  ideas: ["M9 18h6", "M10 21h4", "M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"]
}

export const HomeMessage = Html.component({
  name: "HomeMessage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.section.id("message").class("home-section home-message").attr("aria-labelledby", "message-title").children(
      h.p.class("eyebrow").children(homeMessage.eyebrow),
      h.h2.id("message-title").children(homeMessage.title),
      homeMessage.paragraphs.map((text, i) => h.p.key(String(i)).children(text)),
      h.p("If we all test the same thing without knowing what it is, do our answers cluster? In particle physics, you first ask what chance alone would look like. We can ask that here, too."),
      h.a.class("button secondary").attr("href", "/practice/guide").children("Try a blind reading"),
      h.p.children(h.a.attr("href", "/signal.html").children("Finding the signal in the noise")),
      h.div.class("chooser").attr("role", "group").attr("aria-labelledby", "chooser-title").children(
        h.h3.id("chooser-title").class("chooser-title").children(chooser.title),
        h.p.class("chooser-line").children(chooser.line),
        h.ul.class("chooser-paths").children(
          chooser.paths.map((path, i) =>
            h.li.key(path.href).children(
              // Named by its label alone; the line under it describes it.
              h.a.class("chooser-path").attr("href", path.href).attr("aria-label", path.label)
                .attr("aria-describedby", `chooser-${i}`).children(
                  h.svg.class("chooser-icon").attrs({
                    viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.6",
                    "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true"
                  }).children(iconPaths[path.icon].map((d) => h.path.attr("d", d))),
                  h.span.class("chooser-body").children(
                    h.span.class("chooser-label").children(path.label),
                    h.span.id(`chooser-${i}`).class("chooser-text").children(path.text)
                  ),
                  h.span.class("chooser-go").attr("aria-hidden", "true").children("→")
                )
            )
          )
        )
      )
    )
})
