// The blind tester. The service picks a hidden statement, words each step at
// random as "above N" or "below N", and shows only a sealed envelope for it.
// The tester answers Strong or Weak; the words arrive only once the reading
// is finished, coming out of the envelope (an animation the tester can turn
// off, and reduced motion skips).
import { VoiceAnswers } from "../VoiceAnswers.ts"
import { Effect, Layer, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { DEFAULT_PRECISION, PRECISIONS, precisionLabel, rangeWords } from "#domain/narrowing"
import { AnswerResult, isMemberReading, LevelReading } from "#domain/Reading"
import { Readings } from "../services/Readings.ts"
import { ENVELOPE_ALT, EnvelopeReveal } from "./EnvelopeReveal.ts"
import { AppRoute } from "#routes"

export const BlindTestPhase = UiSchema.TaggedEnum({
  Setup: {},
  Starting: {},
  // `image` is the envelope picture's URL, null while it loads. `sending`
  // holds the answer buttons while an answer is on its way.
  Testing: { readingId: Schema.String, step: Schema.Int, sending: Schema.Boolean, image: Schema.NullOr(Schema.String) },
  Revealed: { reading: LevelReading },
  Failed: { reason: Schema.String }
})
export type BlindTestPhase = typeof BlindTestPhase.Type

// `attempt` counts the readings begun, so a start that lands after the
// tester stopped and began again is told apart from the current one.
export const BlindTestModel = Schema.Struct({
  precision: Schema.Int,
  // Show the item coming out of its envelope at the reveal.
  animate: Schema.Boolean,
  attempt: Schema.Int,
  phase: BlindTestPhase,
  log: Schema.Array(LevelReading)
})
export type BlindTestModel = typeof BlindTestModel.Type

export const BlindTestMessage = UiSchema.TaggedEnum({
  ClickedPrecision: { precision: Schema.Int },
  ToggledAnimation: {},
  ClickedBegin: {},
  ClickedTestAnother: {},
  ClickedStrong: {},
  ClickedWeak: {},
  ClickedStop: {},
  ClickedStartOver: {},
  ClickedChangePrecision: {},
  SucceededStartReading: { attempt: Schema.Int, readingId: Schema.String },
  FailedStartReading: { attempt: Schema.Int, reason: Schema.String },
  SucceededLoadImage: { readingId: Schema.String, step: Schema.Int, url: Schema.String },
  FailedLoadImage: { readingId: Schema.String, step: Schema.Int, reason: Schema.String },
  SucceededSendAnswer: { readingId: Schema.String, step: Schema.Int, result: AnswerResult },
  FailedSendAnswer: { readingId: Schema.String, step: Schema.Int, reason: Schema.String }
})
export type BlindTestMessage = typeof BlindTestMessage.Type

// Every result names the start, reading and step it answers, so `update`
// can drop one that arrives after the tester moved on.
export class StartReading extends Command.Service<StartReading>()("readings/StartReading", {
  args: { attempt: Schema.Int, precision: Schema.Int },
  success: BlindTestMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    // Each demo reading is a one-item practice session on the demo deck.
    return ({ attempt, precision }) =>
      readings.openSession({ kind: "practice", mode: "calibration", precision, itemCount: 1, reveal: "each", blind: true, baseline: "skipped", permission: null }).pipe(
        Effect.flatMap(({ id }) => readings.start({ session: id })),
        Effect.match({
          onSuccess: ({ id }) => BlindTestMessage.SucceededStartReading({ attempt, readingId: id }),
          onFailure: ({ reason }) => BlindTestMessage.FailedStartReading({ attempt, reason })
        })
      )
  }))
}

// `switch`: a newer step's image replaces one still loading.
export class LoadImage extends Command.Service<LoadImage>()("readings/LoadImage", {
  args: { readingId: Schema.String, step: Schema.Int },
  success: BlindTestMessage,
  mode: "switch"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ readingId, step }) =>
      readings.image({ id: readingId, step }).pipe(Effect.match({
        onSuccess: (url) => BlindTestMessage.SucceededLoadImage({ readingId, step, url }),
        onFailure: ({ reason }) => BlindTestMessage.FailedLoadImage({ readingId, step, reason })
      }))
  }))
}

export class SendAnswer extends Command.Service<SendAnswer>()("readings/SendAnswer", {
  args: { readingId: Schema.String, step: Schema.Int, strong: Schema.Boolean },
  success: BlindTestMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ readingId, step, strong }) =>
      readings.answer({ id: readingId, step, strong }).pipe(Effect.match({
        onSuccess: (result) => BlindTestMessage.SucceededSendAnswer({ readingId, step, result }),
        onFailure: ({ reason }) => BlindTestMessage.FailedSendAnswer({ readingId, step, reason })
      }))
  }))
}

// Each phase has a heading, and focus moves to it when the phase changes, so
// keyboard and screen reader users follow along when the buttons they used
// are replaced.
const PhaseHeading = Html.ref("BlindTest.heading", "h3")
const focusHeading = HtmlCommand.focus(PhaseHeading, () => Component.noop)

const fail = (reason: string) => ({ phase: BlindTestPhase.Failed({ reason }) })

// The Testing phase a result belongs to, or null when it's stale.
const testingAt = (phase: BlindTestPhase, readingId: string, step: number) =>
  phase._tag === "Testing" && phase.readingId === readingId && phase.step === step ? phase : null

export const BlindTestNoDeps = Html.component({
  name: "BlindTest",
  model: BlindTestModel,
  message: BlindTestMessage
}).make({
  init: () => ({ precision: DEFAULT_PRECISION, animate: true, attempt: 0, phase: BlindTestPhase.Setup(), log: [] }),
  update: ($, message) => {
    const start = () => {
      const attempt = $.model.attempt + 1
      return $.evolve({ attempt, phase: BlindTestPhase.Starting() })
        .run(StartReading.make({ attempt, precision: $.model.precision }), focusHeading)
    }
    const starting = (attempt: number) => $.model.phase._tag === "Starting" && $.model.attempt === attempt
    // Strong and Weak: send the answer for the current step, once.
    const answer = (strong: boolean) => {
      const phase = $.model.phase
      return phase._tag === "Testing" && !phase.sending && phase.image !== null
        ? $.evolve({ phase: { ...phase, sending: true } })
          .run(SendAnswer.make({ readingId: phase.readingId, step: phase.step, strong }))
        : $.model
    }
    const toSetup = () => $.evolve({ phase: BlindTestPhase.Setup() }).run(focusHeading)
    return BlindTestMessage.match(message, {
      ClickedPrecision: ({ precision }) => $.evolve({ precision }),
      ToggledAnimation: () => $.evolve({ animate: !$.model.animate }),
      ClickedBegin: start,
      ClickedTestAnother: start,
      ClickedStrong: () => answer(true),
      ClickedWeak: () => answer(false),
      ClickedStop: toSetup,
      ClickedStartOver: toSetup,
      ClickedChangePrecision: toSetup,
      SucceededStartReading: ({ attempt, readingId }) =>
        starting(attempt)
          ? $.evolve({ phase: BlindTestPhase.Testing({ readingId, step: 0, sending: false, image: null }) })
            .run(LoadImage.make({ readingId, step: 0 }), focusHeading)
          : $.model,
      SucceededLoadImage: ({ readingId, step, url }) => {
        const phase = testingAt($.model.phase, readingId, step)
        return phase === null ? $.model : $.evolve({ phase: { ...phase, image: url } })
      },
      SucceededSendAnswer: ({ readingId, step, result }) => {
        const phase = testingAt($.model.phase, readingId, step)
        if (phase === null || !phase.sending) return $.model
        // The buttons wait for the next picture, so no answer goes to a
        // statement the tester hasn't seen.
        if (result._tag === "Next") {
          return $.evolve({ phase: { ...phase, step: result.step, sending: false, image: null } })
            .run(LoadImage.make({ readingId: phase.readingId, step: result.step }))
        }
        // The demo reveals each reading as it finishes.
        // The demo deck holds only statements, never a member.
        if (result._tag !== "Finished" || isMemberReading(result.reading)) {
          return $.evolve(fail("The reading couldn't be revealed.")).run(focusHeading)
        }
        const { reading } = result
        return $.evolve({ phase: BlindTestPhase.Revealed({ reading }), log: (log) => [...log, reading] }).run(focusHeading)
      },
      // A failure is shown only while it belongs to what's on screen.
      FailedStartReading: ({ attempt, reason }) =>
        starting(attempt) ? $.evolve(fail(reason)).run(focusHeading) : $.model,
      FailedLoadImage: ({ readingId, step, reason }) =>
        testingAt($.model.phase, readingId, step) === null ? $.model : $.evolve(fail(reason)).run(focusHeading),
      FailedSendAnswer: ({ readingId, step, reason }) =>
        testingAt($.model.phase, readingId, step) === null ? $.model : $.evolve(fail(reason)).run(focusHeading)
    })
  },
  view: (h, model) =>
    h.div.class("tester").children(
      // What changed, for screen readers: the phase headings move focus, and
      // this says when each new picture is ready.
      h.p.class("visually-hidden").attr("role", "status").children(announcement(model.phase)),
      BlindTestPhase.match(model.phase, {
        Setup: () => SetupView(h, model),
        Starting: () =>
          h.div.class("tester-live").children(
            Heading(h, "Sealing a statement…")
          ),
        Testing: (t) => TestingView(h, t),
        Revealed: ({ reading }) => RevealedView(h, reading, model.animate),
        Failed: ({ reason }) =>
          h.div.class("tester-reveal").children(
            Heading(h, "The reading stopped"),
            h.p.attr("role", "alert").children(reason),
            h.button.class("button").on("click", BlindTestMessage.ClickedStartOver()).children("Start over")
          )
      }),
      model.log.length > 0 && LogView(h, model.log)
    )
})

// The demo Readings live as long as the tester: a stateful service is
// provided by the component that owns its lifetime.
export const BlindTest = BlindTestNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(StartReading.layer, LoadImage.layer, SendAnswer.layer).pipe(Layer.provide(Readings.layerDemo))
  )
)

export const announcement = (phase: BlindTestPhase): string =>
  BlindTestPhase.match(phase, {
    Setup: () => "",
    Starting: () => "Sealing a statement.",
    Testing: ({ step, image }) =>
      image === null
        ? `Loading sealed statement ${step + 1}.`
        : `Sealed statement ${step + 1} is ready. Test, then choose Strong or Weak.`,
    Revealed: ({ reading }) => `Reading complete: ${reading.thing}.`,
    // The alert in the view says it, once.
    Failed: () => ""
  })

type H = Html.H<BlindTestMessage>

const Heading = (h: H, text: string) =>
  h.h3.class("tester-heading").ref(PhaseHeading).attr("tabindex", "-1").children(text)

const SetupView = (h: H, model: BlindTestModel) =>
  h.div.class("tester-setup").children(
    Heading(h, "Set up a reading"),
    h.div.class("pill-row").attr("role", "group").attr("aria-labelledby", "precision-label").children(
      h.p.class("tester-label").id("precision-label").children("How precise should the reading be?"),
      PRECISIONS.map((p) =>
        h.button
          .key(String(p))
          .class(p === model.precision ? "pill is-on" : "pill")
          .attr("aria-pressed", p === model.precision ? "true" : "false")
          .on("click", BlindTestMessage.ClickedPrecision({ precision: p }))
          .children(precisionLabel(p))
      )
    ),
    h.label.class("practice-check").children(
      h.input.attr("type", "checkbox").checked(model.animate).on("change", BlindTestMessage.ToggledAnimation()),
      " Show the statement coming out of its envelope"
    ),
    h.p.class("tester-note").children(
      "Settle in, set your intention, and test the way you were taught: arm, sway or finger. You won't see the words until the reading is done."
    ),
    h.button.class("button").on("click", BlindTestMessage.ClickedBegin()).children("Begin a blind reading")
  )

const TestingView = (h: H, t: { readonly readingId: string; readonly step: number; readonly sending: boolean; readonly image: string | null }) => {
  // aria-disabled, not disabled: the button keeps focus between steps.
  const waiting = t.sending || t.image === null
  return h.div.class("tester-live").children(
    Heading(h, `Sealed statement ${t.step + 1}`),
    h.div.class("envelope-picture").children(
      t.image === null
        ? h.div.class("envelope-wait").attr("aria-hidden", "true")
        // Keyed by step, so each new step fades in fresh.
        : h.img.key(`${t.readingId}-${t.step}`).attrs({
          src: t.image,
          alt: ENVELOPE_ALT,
          draggable: "false"
        })
    ),
    h.p.class("tester-note").children("Hold this envelope and what it holds in your awareness, and test. Then record what you felt."),
    !waiting && VoiceAnswers(h, t.step, BlindTestMessage.ClickedStrong(), BlindTestMessage.ClickedWeak()),
    h.div.class("answer-row").children(
      h.button.class("answer strong").attr("aria-disabled", waiting ? "true" : "false")
        .on("click", BlindTestMessage.ClickedStrong()).children("Strong"),
      h.button.class("answer weak").attr("aria-disabled", waiting ? "true" : "false")
        .on("click", BlindTestMessage.ClickedWeak()).children("Weak")
    ),
    h.button.class("link-button").on("click", BlindTestMessage.ClickedStop()).children("Stop this reading")
  )
}

const RevealedView = (h: H, r: LevelReading, animate: boolean) =>
  h.div.class("tester-reveal").children(
    Heading(h, "Reading complete"),
    h.p.class("tester-label").children("Now the envelope opens. You tested:"),
    EnvelopeReveal(h, { thing: r.thing, animate }),
    h.p.class("reveal-ref").children(r.reference === null ? "No reference level for this one." : `Hawkins' published level: ${r.reference}`),
    h.p.class("result").children("Your blind reading: ", h.strong(rangeWords(r)), ` · ${r.answered} statements`),
    h.div.class("answer-row").children(
      h.button.class("button").on("click", BlindTestMessage.ClickedTestAnother()).children("Test another"),
      h.button.class("link-button").on("click", BlindTestMessage.ClickedChangePrecision()).children("Change precision")
    ),
    // The end of the chooser's practice path (Matt's funnel, 2026-12-26):
    // practice never enters shared data; real sessions need sign-in.
    h.p.class("path-next").children(
      "Ready to calibrate for real? ",
      h.a.attr("href", AppRoute.Sessions.href()).children("Start a calibration session →")
    ),
    h.p.children("Or ", h.a.attr("href", AppRoute.Contribute.href()).children("help build the site →"))
  )

const LogView = (h: H, log: ReadonlyArray<LevelReading>) =>
  h.details.class("log").children(
    h.summary(`Your readings this visit (${log.length})`),
    h.ul(
      log.map((r, i) =>
        h.li.key(String(i)).children(
          h.strong(r.thing),
          ` · ${rangeWords(r)}${r.reference === null ? "" : ` · Hawkins: ${r.reference}`}`
        )
      )
    )
  )
