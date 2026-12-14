// The home page hero. The intro shows its stanzas one at a time, then the
// finished hero with the calls to action. "Skip intro" ends it at once and
// turns into "Replay intro" in the same place, so focus stays put. With
// reduced motion the hero starts finished, and Replay shows it finished.
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"
import { FADE_MS, fadeInAfter, holdFor, nextStanza, stanzas } from "#domain/intro"
import { AppRoute } from "#routes"
import { StarTetrahedron } from "./StarTetrahedron.ts"

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

export const IntroModel = Schema.Struct({
  index: Schema.Int,
  // Whether the current stanza has faded in.
  visible: Schema.Boolean,
  finished: Schema.Boolean,
  // Whether the visitor asked for reduced motion.
  reduced: Schema.Boolean,
  // Bumped on every step, so a wait from an earlier step is ignored.
  generation: Schema.Int
})
export type IntroModel = typeof IntroModel.Type

export const IntroMessage = UiSchema.TaggedEnum({
  ClickedSkip: {},
  ClickedReplay: {},
  ChangedReducedMotion: { reduced: Schema.Boolean },
  CompletedWaitToShowStanza: { generation: Schema.Int },
  CompletedWaitToMoveOn: { generation: Schema.Int }
})
export type IntroMessage = typeof IntroMessage.Type

// Time is I/O: each wait is a Command, so tests move a TestClock.
export const WaitToShowStanza = Command.make(
  "intro/WaitToShowStanza",
  { args: { generation: Schema.Int, millis: Schema.Int } },
  ({ generation, millis }) =>
    Effect.sleep(millis).pipe(Effect.as(IntroMessage.CompletedWaitToShowStanza({ generation })))
)

export const WaitToMoveOn = Command.make(
  "intro/WaitToMoveOn",
  { args: { generation: Schema.Int, millis: Schema.Int } },
  ({ generation, millis }) =>
    Effect.sleep(millis).pipe(Effect.as(IntroMessage.CompletedWaitToMoveOn({ generation })))
)

const startAt = (index: number, generation: number, reduced: boolean) => ({
  model: { index, visible: false, finished: false, reduced, generation },
  wait: WaitToShowStanza.make({ generation, millis: fadeInAfter(index) })
})

const finished = (model: IntroModel): IntroModel => ({ ...model, visible: false, finished: true, generation: model.generation + 1 })

export const Intro = Html.component({
  name: "Intro",
  model: IntroModel,
  message: IntroMessage
}).make({
  init: ($) => {
    const first = startAt(0, 0, false)
    return $.set(first.model).run(first.wait)
  },
  update: ($, message) =>
    IntroMessage.match(message, {
      ClickedSkip: () => ($.model.finished ? $.model : finished($.model)),
      ClickedReplay: () => {
        if ($.model.reduced) return finished($.model)
        const next = startAt(0, $.model.generation + 1, false)
        return $.set(next.model).run(next.wait)
      },
      ChangedReducedMotion: ({ reduced }) =>
        reduced && !$.model.finished ? finished({ ...$.model, reduced }) : { ...$.model, reduced },
      CompletedWaitToShowStanza: ({ generation }) =>
        generation !== $.model.generation || $.model.finished
          ? $.model
          : $.evolve({ visible: true }).run(WaitToMoveOn.make({
            generation,
            millis: FADE_MS + holdFor(stanzas[$.model.index] ?? "")
          })),
      CompletedWaitToMoveOn: ({ generation }) => {
        if (generation !== $.model.generation || $.model.finished) return $.model
        const index = nextStanza($.model.index)
        if (index === null) return finished($.model)
        const next = startAt(index, generation + 1, $.model.reduced)
        return $.set(next.model).run(next.wait)
      }
    }),
  subscriptions: () => [
    HtmlSubscription.onMediaQuery(REDUCED_MOTION, (reduced) => IntroMessage.ChangedReducedMotion({ reduced }))
  ],
  view: (h, model) =>
    h.section.class(model.finished ? "hero finished" : "hero").attr("aria-labelledby", "hero-title").children(
      StarTetrahedron(h),
      h.h1.class("hero-title").id("hero-title").children("Simply Curious"),
      h.p.class("hero-tagline").children("Curiosity leads to discovery."),
      // The stanzas as they play: decorative, since they come and go. The
      // same words follow for screen readers, all at once and in order.
      h.div.class("hero-stanzas").attr("aria-hidden", "true").children(
        stanzas.map((text, i) =>
          h.p.key(String(i))
            .class(!model.finished && model.visible && i === model.index ? "hero-stanza shown" : "hero-stanza")
            .children(text)
        )
      ),
      h.div.class("visually-hidden").children(stanzas.map((text, i) => h.p.key(String(i)).children(text))),
      h.div.class("hero-finale").attr("hidden", model.finished ? undefined : "").children(
        h.p.class("hero-punch").children("Don't believe. Don't dismiss. ", h.span("Be Simply Curious.")),
        h.div.class("hero-ctas").children(
          h.a.class("button").attr("href", "#demo").children("Try a blind reading"),
          h.a.class("button secondary").attr("href", AppRoute.Archive.href()).children("Explore the archive")
        )
      ),
      model.finished
        ? h.button.key("intro-control").class("hero-skip").on("click", IntroMessage.ClickedReplay()).children("Replay intro")
        : h.button.key("intro-control").class("hero-skip").on("click", IntroMessage.ClickedSkip()).children("Skip intro")
    )
})
