// One blind reading, from start to reveal, as a step of a calibration
// session. It starts the session's next reading on mount (the server picks
// the item), shows each step's picture, the sealed envelope, takes Strong
// or Weak, and reports the finished reading to its parent. In not-blind
// practice (`blind` false) each step's statement is shown openly instead. The words arrive
// only with the final answer, or, in a session revealed at the end, only
// when the session ends: then the reading finishes sealed (`reading` null).
//
// "Enter a number" (Matt, 2026-12-18): beside Strong and Weak, an approved
// calibrator (an experienced muscle tester a site admin approved) can type
// the level they found, 0 to 1000. It finishes the reading on the server
// just as the last answer would, so the item stays sealed until then, and
// the reading is kept exact, tagged as entered by hand. Anyone else never
// sees it (`mayEnter`), and the server refuses them. It is offered only
// here, in level readings: navigation runs and the baseline and permission
// checks are yes/no questions and never offer it.
//
// Each step says what to do (Matt, 2026-12-18: "Sessions walk you
// through"); `guide` (practice) adds the steps of a reading in full.
import { VoiceAnswers } from "../VoiceAnswers.ts"
import { Effect, Layer, Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { isLevel } from "#domain/narrowing"
import { AnswerResult, INVALID_LEVEL, Reading } from "#domain/Reading"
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
    words: Schema.NullOr(Schema.String),
    // "Enter a number": null while closed; else what's typed, and why it
    // can't be sent yet.
    hand: Schema.NullOr(Schema.Struct({ text: Schema.String, error: Schema.NullOr(Schema.String) }))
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
  blind: Schema.Boolean,
  // Offer "Enter a number": only for approved calibrators.
  mayEnter: Schema.Boolean,
  // Walk through each step in full (practice).
  guide: Schema.Boolean
})

export const ReadingRunMessage = UiSchema.TaggedEnum({
  ClickedStrong: {},
  ClickedWeak: {},
  ClickedTryAgain: {},
  ClickedEnterNumber: {},
  ClickedBackToAnswers: {},
  UpdatedLevel: { text: Schema.String },
  SubmittedLevel: {},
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

// A number entered by hand ("Enter a number"): the reading finishes with it.
export class SendRunLevel extends Command.Service<SendRunLevel>()("readings/SendRunLevel", {
  args: { readingId: Schema.String, step: Schema.Int, level: Schema.Int },
  success: ReadingRunMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ level, readingId, step }) =>
      readings.enter({ id: readingId, step, level }).pipe(Effect.match({
        onSuccess: (result) => ReadingRunMessage.SucceededSendAnswer({ readingId, step, result }),
        onFailure: ({ reason }) => ReadingRunMessage.FailedSendAnswer({ readingId, step, reason })
      }))
  }))
}

// What's typed as a level, if it is one: a whole number from 0 to 1000.
export const parseLevel = (text: string): number | null => {
  const trimmed = text.trim()
  if (!/^\d{1,4}$/.test(trimmed)) return null
  const level = Number(trimmed)
  return isLevel(level) ? level : null
}

// Focus moves to the heading when the phase changes, so keyboard and screen
// reader users follow along when the buttons they used are replaced.
const RunHeading = Html.ref("ReadingRun.heading", "h2")
const focusHeading = HtmlCommand.focus(RunHeading, () => Component.noop)
// The level field takes focus when it opens, and back when it's refused.
const LevelInput = Html.ref("ReadingRun.level", "input")
const focusLevel = HtmlCommand.focus(LevelInput, () => Component.noop)
// The way back to "Enter a number" when the field closes.
const EnterNumberButton = Html.ref("ReadingRun.enterNumber", "button")
const focusEnterNumber = HtmlCommand.focus(EnterNumberButton, () => Component.noop)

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
    const ready = (phase: ReadingRunPhase) =>
      phase._tag === "Testing" && !phase.sending && (phase.image !== null || phase.words !== null) ? phase : null
    const answer = (strong: boolean) => {
      const phase = ready($.model.phase)
      // Answering instead of typing closes the number field and clears it.
      return phase !== null
        ? $.evolve({ phase: { ...phase, sending: true, hand: null } })
          .run(SendRunAnswer.make({ readingId: phase.readingId, step: phase.step, strong }))
        : $.model
    }
    const testing = $.model.phase._tag === "Testing" ? $.model.phase : null
    const starting = (attempt: number) => $.model.phase._tag === "Starting" && $.model.attempt === attempt
    return ReadingRunMessage.match(message, {
      ClickedStrong: () => answer(true),
      ClickedWeak: () => answer(false),
      ClickedEnterNumber: () =>
        !$.props.mayEnter || testing === null || testing.hand !== null
          ? $.model
          : $.evolve({ phase: { ...testing, hand: { text: "", error: null } } }).run(focusLevel),
      ClickedBackToAnswers: () =>
        testing === null || testing.sending ? $.model : $.evolve({ phase: { ...testing, hand: null } }).run(focusEnterNumber),
      UpdatedLevel: ({ text }) =>
        testing === null || testing.hand === null ? $.model : $.evolve({ phase: { ...testing, hand: { text, error: null } } }),
      SubmittedLevel: () => {
        const phase = ready($.model.phase)
        if (phase === null || phase.hand === null) return $.model
        const level = parseLevel(phase.hand.text)
        return level === null
          ? $.evolve({ phase: { ...phase, hand: { ...phase.hand, error: INVALID_LEVEL } } }).run(focusLevel)
          : $.evolve({ phase: { ...phase, sending: true } })
            .run(SendRunLevel.make({ readingId: phase.readingId, step: phase.step, level }))
      },
      ClickedTryAgain: () => {
        if ($.model.phase._tag !== "Failed") return $.model
        const attempt = $.model.attempt + 1
        return $.evolve({ attempt, phase: ReadingRunPhase.Starting() })
          .run(StartRun.make({ attempt, session: $.props.session }), focusHeading)
      },
      SucceededStartReading: ({ attempt, readingId }) =>
        starting(attempt)
          ? $.evolve({ phase: ReadingRunPhase.Testing({ readingId, step: 0, sending: false, image: null, words: null, hand: null }) })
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
            h.props.guide
              ? h.ol.class("tester-guide").attr("aria-label", "How to test this statement").children(
                guideSteps(h.props.blind, t.step).map((text, i) => h.li.key(String(i)).children(text))
              )
              : h.p.class("tester-note").children(
                h.props.blind
                  ? "Hold this envelope and what it holds in your awareness, and test. Then record what you felt."
                  : "Hold this statement in your awareness, and test. Then record what you felt."
              ),
            !waiting && t.hand === null && VoiceAnswers(h, t.step, ReadingRunMessage.ClickedStrong(), ReadingRunMessage.ClickedWeak()),
            h.div.class("answer-row").children(
              h.button.class("answer strong").attr("aria-disabled", waiting ? "true" : "false")
                .on("click", ReadingRunMessage.ClickedStrong()).children("Strong"),
              h.button.class("answer weak").attr("aria-disabled", waiting ? "true" : "false")
                .on("click", ReadingRunMessage.ClickedWeak()).children("Weak")
            ),
            h.props.mayEnter && (t.hand === null
              ? h.p.class("hand-entry-offer").children(
                h.button.class("link-button").ref(EnterNumberButton).attr("type", "button")
                  .on("click", ReadingRunMessage.ClickedEnterNumber()).children("Enter a number"),
                ` ${ENTRY_OFFER}`
              )
              : h.form.class("hand-entry").attr("aria-label", "Enter a number").attr("novalidate", "")
                .on("submit", ReadingRunMessage.SubmittedLevel())
                .children(
                  h.label.attr("for", LEVEL_ID).children(LEVEL_LABEL),
                  h.p.id(LEVEL_HINT_ID).class("tester-note").children(LEVEL_HINT),
                  h.input.id(LEVEL_ID).ref(LevelInput).attrs({
                    type: "text",
                    inputmode: "numeric",
                    autocomplete: "off",
                    "aria-describedby": t.hand.error === null ? LEVEL_HINT_ID : `${LEVEL_HINT_ID} ${LEVEL_ERROR_ID}`
                  })
                    .attr("aria-invalid", t.hand.error === null ? undefined : "true")
                    .value(t.hand.text)
                    .on("input", ({ value }) => ReadingRunMessage.UpdatedLevel({ text: value })),
                  t.hand.error !== null && h.p.id(LEVEL_ERROR_ID).class("hand-entry-error").attr("role", "alert").children(t.hand.error),
                  h.div.class("hand-entry-actions").children(
                    h.button.class("button").attr("type", "submit").attr("aria-disabled", waiting ? "true" : "false")
                      .children("Finish with this number"),
                    h.button.class("link-button").attr("type", "button").on("click", ReadingRunMessage.ClickedBackToAnswers())
                      .children("Back to Strong and Weak")
                  )
                ))
          )
        }
      })
    )
  }
})

const LEVEL_ID = "reading-run-level"
const LEVEL_HINT_ID = "reading-run-level-hint"
const LEVEL_ERROR_ID = "reading-run-level-error"
export const LEVEL_LABEL = "The level you found (0 to 1000)"
// Beside "Enter a number" (Matt, 2026-12-18: explain that typing a number
// is for experienced muscle testers).
export const ENTRY_OFFER =
  "Typing a number is for experienced muscle testers, approved by the site, who find the level on their own. Everyone else answers Strong or Weak."

// The steps of one statement, in full (practice). The first statement of a
// reading explains more; later ones remind.
export const guideSteps = (blind: boolean, step: number): ReadonlyArray<string> =>
  step === 0
    ? [
      blind
        ? "Hold this envelope, and the statement sealed inside it, in your awareness. You don't need to know what it says."
        : "Read this statement and hold it in your awareness.",
      "Test it the way you were taught: arm, sway or finger.",
      "Choose Strong if your test held strong (the statement is true), Weak if it went weak (it's false).",
      "Each answer narrows the level. The reading finishes by itself once it's as precise as you chose."
    ]
    : [
      blind ? "A new statement is sealed in the envelope. Hold it in your awareness." : "A new statement. Hold it in your awareness.",
      "Test, then choose Strong or Weak."
    ]
export const LEVEL_HINT =
  "Your number finishes this reading, as its last Strong or Weak would, and is kept as entered by hand. What you tested stays sealed until it's revealed, as with any reading."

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
    Layer.mergeAll(StartRun.layer, LoadRunImage.layer, LoadRunStatement.layer, SendRunAnswer.layer, SendRunLevel.layer).pipe(
      Layer.provide(Readings.layerApi.pipe(Layer.provide(ReadingsClient.layer)))
    )
  )
)
