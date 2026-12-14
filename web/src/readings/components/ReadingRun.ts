// One blind reading, from start to reveal, as a step of a calibration
// session. It starts the session's next reading on mount (the server picks
// the item), shows each step's picture, the sealed envelope, takes Strong
// or Weak, and reports the finished reading to its parent. In not-blind
// practice (`blind` false) each step's statement is shown openly instead. The words arrive
// only with the final answer, or, in a session revealed at the end, only
// when the session ends: then the reading finishes sealed (`reading` null).
import { Effect, Layer, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { AnswerResult, Reading } from "#domain/Reading"
import { Readings } from "../services/Readings.ts"
import { ReadingsClient } from "../services/ReadingsClient.ts"
import { ENVELOPE_ALT } from "./EnvelopeReveal.ts"

export const ReadingRunPhase = UiSchema.TaggedEnum({
  Starting: {},
  // `image` is the envelope picture's URL, or, read not blind, `words` is
  // the statement; null while it loads.
  Testing: {
    readingId: Schema.String,
    step: Schema.Int,
    sending: Schema.Boolean,
    image: Schema.NullOr(Schema.String),
    words: Schema.NullOr(Schema.String)
  },
  Failed: { reason: Schema.String }
})
export type ReadingRunPhase = typeof ReadingRunPhase.Type

export const ReadingRunProps = Schema.Struct({
  // The calibration session this reading belongs to.
  session: Schema.String,
  // Where this reading sits in the session: "Reading 2 of 3".
  label: Schema.String,
  // Sealed in its envelope, or (not-blind practice) shown openly.
  blind: Schema.Boolean
})

export const ReadingRunMessage = UiSchema.TaggedEnum({
  ClickedStrong: {},
  ClickedWeak: {},
  ClickedTryAgain: {},
  SucceededStartReading: { attempt: Schema.Int, readingId: Schema.String },
  FailedStartReading: { attempt: Schema.Int, reason: Schema.String },
  SucceededLoadImage: { readingId: Schema.String, step: Schema.Int, url: Schema.String },
  FailedLoadImage: { readingId: Schema.String, step: Schema.Int, reason: Schema.String },
  SucceededLoadStatement: { readingId: Schema.String, step: Schema.Int, words: Schema.String },
  SucceededSendAnswer: { readingId: Schema.String, step: Schema.Int, result: AnswerResult },
  FailedSendAnswer: { readingId: Schema.String, step: Schema.Int, reason: Schema.String }
})
export type ReadingRunMessage = typeof ReadingRunMessage.Type

export const ReadingRunEvents = UiSchema.TaggedEnum({ Finished: { reading: Schema.NullOr(Reading) } })

export class StartRun extends Command.Service<StartRun>()("readings/StartRun", {
  args: { attempt: Schema.Int, session: Schema.String },
  success: ReadingRunMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ attempt, session }) =>
      readings.start({ session }).pipe(Effect.match({
        onSuccess: ({ id }) => ReadingRunMessage.SucceededStartReading({ attempt, readingId: id }),
        onFailure: ({ reason }) => ReadingRunMessage.FailedStartReading({ attempt, reason })
      }))
  }))
}

export class LoadRunImage extends Command.Service<LoadRunImage>()("readings/LoadRunImage", {
  args: { readingId: Schema.String, step: Schema.Int },
  success: ReadingRunMessage,
  mode: "switch"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ readingId, step }) =>
      readings.image({ id: readingId, step }).pipe(Effect.match({
        onSuccess: (url) => ReadingRunMessage.SucceededLoadImage({ readingId, step, url }),
        onFailure: ({ reason }) => ReadingRunMessage.FailedLoadImage({ readingId, step, reason })
      }))
  }))
}

// Not-blind practice: the step's statement, in words.
export class LoadRunStatement extends Command.Service<LoadRunStatement>()("readings/LoadRunStatement", {
  args: { readingId: Schema.String, step: Schema.Int },
  success: ReadingRunMessage,
  mode: "switch"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ readingId, step }) =>
      readings.statement({ id: readingId, step }).pipe(Effect.match({
        onSuccess: (words) => ReadingRunMessage.SucceededLoadStatement({ readingId, step, words }),
        onFailure: ({ reason }) => ReadingRunMessage.FailedLoadImage({ readingId, step, reason })
      }))
  }))
}

export class SendRunAnswer extends Command.Service<SendRunAnswer>()("readings/SendRunAnswer", {
  args: { readingId: Schema.String, step: Schema.Int, strong: Schema.Boolean },
  success: ReadingRunMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ readingId, step, strong }) =>
      readings.answer({ id: readingId, step, strong }).pipe(Effect.match({
        onSuccess: (result) => ReadingRunMessage.SucceededSendAnswer({ readingId, step, result }),
        onFailure: ({ reason }) => ReadingRunMessage.FailedSendAnswer({ readingId, step, reason })
      }))
  }))
}

// Focus moves to the heading when the phase changes, so keyboard and screen
// reader users follow along when the buttons they used are replaced.
const RunHeading = Html.ref("ReadingRun.heading", "h2")
const focusHeading = HtmlCommand.focus(RunHeading, () => Component.noop)

const testingAt = (phase: ReadingRunPhase, readingId: string, step: number) =>
  phase._tag === "Testing" && phase.readingId === readingId && phase.step === step ? phase : null

export const ReadingRunNoDeps = Html.component({
  name: "ReadingRun",
  props: ReadingRunProps,
  model: Schema.Struct({ attempt: Schema.Int, phase: ReadingRunPhase }),
  message: ReadingRunMessage,
  events: ReadingRunEvents
}).make({
  init: ($) =>
    $.set({ attempt: 1, phase: ReadingRunPhase.Starting() })
      .run(StartRun.make({ attempt: 1, session: $.props.session })),
  update: ($, message) => {
    // The step's picture, or its words when read not blind.
    const load = (readingId: string, step: number) =>
      $.props.blind ? LoadRunImage.make({ readingId, step }) : LoadRunStatement.make({ readingId, step })
    const fail = (reason: string) => $.evolve({ phase: ReadingRunPhase.Failed({ reason }) }).run(focusHeading)
    const answer = (strong: boolean) => {
      const phase = $.model.phase
      return phase._tag === "Testing" && !phase.sending && (phase.image !== null || phase.words !== null)
        ? $.evolve({ phase: { ...phase, sending: true } })
          .run(SendRunAnswer.make({ readingId: phase.readingId, step: phase.step, strong }))
        : $.model
    }
    const starting = (attempt: number) => $.model.phase._tag === "Starting" && $.model.attempt === attempt
    return ReadingRunMessage.match(message, {
      ClickedStrong: () => answer(true),
      ClickedWeak: () => answer(false),
      ClickedTryAgain: () => {
        if ($.model.phase._tag !== "Failed") return $.model
        const attempt = $.model.attempt + 1
        return $.evolve({ attempt, phase: ReadingRunPhase.Starting() })
          .run(StartRun.make({ attempt, session: $.props.session }), focusHeading)
      },
      SucceededStartReading: ({ attempt, readingId }) =>
        starting(attempt)
          ? $.evolve({ phase: ReadingRunPhase.Testing({ readingId, step: 0, sending: false, image: null, words: null }) })
            .run(load(readingId, 0), focusHeading)
          : $.model,
      FailedStartReading: ({ attempt, reason }) => starting(attempt) ? fail(reason) : $.model,
      SucceededLoadImage: ({ readingId, step, url }) => {
        const phase = testingAt($.model.phase, readingId, step)
        return phase === null ? $.model : $.evolve({ phase: { ...phase, image: url } })
      },
      SucceededLoadStatement: ({ readingId, step, words }) => {
        const phase = testingAt($.model.phase, readingId, step)
        return phase === null ? $.model : $.evolve({ phase: { ...phase, words } })
      },
      FailedLoadImage: ({ readingId, step, reason }) =>
        testingAt($.model.phase, readingId, step) === null ? $.model : fail(reason),
      SucceededSendAnswer: ({ readingId, step, result }) => {
        const phase = testingAt($.model.phase, readingId, step)
        if (phase === null || !phase.sending) return $.model
        if (result._tag === "Next") {
          return $.evolve({ phase: { ...phase, step: result.step, sending: false, image: null, words: null } })
            .run(load(readingId, result.step))
        }
        return $.emit(ReadingRunEvents.Finished({ reading: result._tag === "Finished" ? result.reading : null }))
      },
      FailedSendAnswer: ({ readingId, step, reason }) =>
        testingAt($.model.phase, readingId, step) === null ? $.model : fail(reason)
    })
  },
  view: (h, model) => {
    const heading = (text: string) => h.h2.class("tester-heading").ref(RunHeading).attr("tabindex", "-1").children(text)
    return h.div.class("tester").children(
      h.p.class("visually-hidden").attr("role", "status").children(runAnnouncement(h.props.label, model.phase, h.props.blind)),
      ReadingRunPhase.match(model.phase, {
        Starting: () =>
          h.div.class("tester-live").children(heading(`${h.props.label}: ${h.props.blind ? "sealing" : "choosing"} a statement…`)),
        Failed: ({ reason }) =>
          h.div.class("tester-reveal").children(
            heading(`${h.props.label} paused`),
            h.p.attr("role", "alert").children(reason),
            h.button.class("button").on("click", ReadingRunMessage.ClickedTryAgain()).children("Start this reading again")
          ),
        Testing: (t) => {
          // aria-disabled, not disabled: the button keeps focus between steps.
          const waiting = t.sending || (h.props.blind ? t.image === null : t.words === null)
          return h.div.class("tester-live").children(
            heading(`${h.props.label}: ${h.props.blind ? "sealed statement" : "statement"} ${t.step + 1}`),
            h.props.blind
              ? h.div.class("envelope-picture").children(
                t.image === null
                  ? h.div.class("envelope-wait").attr("aria-hidden", "true")
                  : h.img.key(`${t.readingId}-${t.step}`).attrs({
                    src: t.image,
                    alt: ENVELOPE_ALT,
                    draggable: "false"
                  })
              )
              : h.p.class("practice-statement").children(t.words ?? "…"),
            h.p.class("tester-note").children(
              h.props.blind
                ? "Hold this envelope and what it holds in your awareness, and test. Then record what you felt."
                : "Hold this statement in your awareness, and test. Then record what you felt."
            ),
            h.div.class("answer-row").children(
              h.button.class("answer strong").attr("aria-disabled", waiting ? "true" : "false")
                .on("click", ReadingRunMessage.ClickedStrong()).children("Strong"),
              h.button.class("answer weak").attr("aria-disabled", waiting ? "true" : "false")
                .on("click", ReadingRunMessage.ClickedWeak()).children("Weak")
            )
          )
        }
      })
    )
  }
})

// Focus stays on the answer buttons between steps, so read not blind, the
// statement itself is announced: it changes at every step.
export const runAnnouncement = (label: string, phase: ReadingRunPhase, blind = true): string =>
  ReadingRunPhase.match(phase, {
    Starting: () => `${label}: ${blind ? "sealing" : "choosing"} a statement.`,
    Testing: ({ step, image, words }) =>
      blind
        ? image === null
          ? `Loading sealed statement ${step + 1}.`
          : `Sealed statement ${step + 1} is ready. Test, then choose Strong or Weak.`
        : words === null
        ? `Loading statement ${step + 1}.`
        : `Statement ${step + 1}: ${words} Test, then choose Strong or Weak.`,
    Failed: () => ""
  })

// The real readings on the Worker. Stateless, so any instance can share it.
export const ReadingRun = ReadingRunNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(StartRun.layer, LoadRunImage.layer, LoadRunStatement.layer, SendRunAnswer.layer).pipe(
      Layer.provide(Readings.layerApi.pipe(Layer.provide(ReadingsClient.layer)))
    )
  )
)
