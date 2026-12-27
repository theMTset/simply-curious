// The practice walkthrough (/practice/start; Matt, 2026-12-26, test site
// first): "a pop up kind of interactive full screen thing that walks you
// through what it is, how to do it, gives prompts to see if people want more
// information about certain things. Or allows them to keep moving on."
//
// Six short steps, each with Next and a "Tell me more" for depth: what this
// is, your method, trust the first one, one guided practice envelope, where
// you landed, then on to regular practice. The envelope is a real practice
// reading on the server (never in the shared data), recording the method and
// how long each answer took. While each envelope shows, a soft ring fills
// for TRUST_WINDOW_MS: the first tap counts, and a tap after the ring fills
// still counts, tagged slow. The words are DRAFT copy for Matt.
import "./Walkthrough.css"
import { Clock, Effect, Layer, Schema } from "effect"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { SaveTestingMethod } from "#account/queries/Profile"
import { AccountClient } from "#account/services/AccountClient"
import { DEFAULT_PRECISION, rangeWords } from "#domain/narrowing"
import { AnswerResult, isMemberReading, LevelReading } from "#domain/Reading"
import { TESTING_METHODS, TestingMethod } from "#domain/testingMethod"
import { ENVELOPE_ALT } from "#readings/components/EnvelopeReveal"
import { VoiceAnswersTimed, VoiceSettingCard } from "#readings/VoiceAnswers"
import { Readings } from "#readings/services/Readings"
import { ReadingsClient } from "#readings/services/ReadingsClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"

// "Trust the first one": how long the ring takes to fill (a draft pick for
// Matt). Walkthrough.css's ring animation lasts the same.
export const TRUST_WINDOW_MS = 5000

export const STEPS = ["What this is", "Your method", "Trust the first one", "Try one envelope", "See where you landed", "Keep going"] as const
const ENVELOPE_STEP = 3
const LANDED_STEP = 4
const LAST_STEP = STEPS.length - 1

export const ReadingPhase = UiSchema.TaggedEnum({
  Ready: {},
  Starting: {},
  // `shownAt`: when the envelope arrived, to time the answer.
  Testing: {
    readingId: Schema.String,
    step: Schema.Int,
    sending: Schema.Boolean,
    image: Schema.NullOr(Schema.String),
    shownAt: Schema.Number
  },
  Done: { reading: LevelReading, slow: Schema.Int },
  Failed: { reason: Schema.String }
})
export type ReadingPhase = typeof ReadingPhase.Type

const WalkthroughModel = Schema.Struct({
  step: Schema.Int,
  method: Schema.NullOr(TestingMethod),
  methodNote: Schema.String,
  attempt: Schema.Int,
  // Answers in this reading that came after the ring filled.
  slow: Schema.Int,
  reading: ReadingPhase
})
type WalkthroughModel = typeof WalkthroughModel.Type

export const WalkthroughMessage = UiSchema.TaggedEnum({
  ClickedNext: {},
  ClickedBack: {},
  ClickedSkipToEnvelope: {},
  PickedMethod: { method: TestingMethod },
  SavedMethod: { saved: Schema.Boolean },
  ClickedBegin: {},
  ClickedStrong: {},
  ClickedWeak: {},
  // A spoken answer, with when it was said (before the three seconds to undo).
  SpokeAnswer: { strong: Schema.Boolean, heardAt: Schema.Number },
  ClickedTryAgain: {},
  SucceededStart: { attempt: Schema.Int, readingId: Schema.String },
  FailedStart: { attempt: Schema.Int, reason: Schema.String },
  SucceededImage: { readingId: Schema.String, step: Schema.Int, url: Schema.String, at: Schema.Number },
  FailedImage: { readingId: Schema.String, step: Schema.Int, reason: Schema.String },
  SucceededAnswer: { readingId: Schema.String, step: Schema.Int, result: AnswerResult, slow: Schema.Boolean },
  FailedAnswer: { readingId: Schema.String, step: Schema.Int, reason: Schema.String }
})
type WalkthroughMessage = typeof WalkthroughMessage.Type

// A one-envelope practice session on the server, with the method in use.
export class StartWalkReading extends Command.Service<StartWalkReading>()("practice/StartWalkReading", {
  args: { attempt: Schema.Int, method: Schema.NullOr(TestingMethod) },
  success: WalkthroughMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ attempt, method }) =>
      readings.openSession({
        kind: "practice",
        mode: "calibration",
        precision: DEFAULT_PRECISION,
        itemCount: 1,
        reveal: "each",
        blind: true,
        baseline: "skipped",
        permission: null,
        method
      }).pipe(
        Effect.flatMap(({ id }) => readings.start({ session: id })),
        Effect.match({
          onSuccess: ({ id }) => WalkthroughMessage.SucceededStart({ attempt, readingId: id }),
          onFailure: ({ reason }) => WalkthroughMessage.FailedStart({ attempt, reason })
        })
      )
  }))
}

// The step's envelope, and when it arrived.
export class LoadWalkImage extends Command.Service<LoadWalkImage>()("practice/LoadWalkImage", {
  args: { readingId: Schema.String, step: Schema.Int },
  success: WalkthroughMessage,
  mode: "switch"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ readingId, step }) =>
      readings.image({ id: readingId, step }).pipe(
        Effect.flatMap((url) => Effect.map(Clock.currentTimeMillis, (at) => ({ url, at }))),
        Effect.match({
          onSuccess: ({ at, url }) => WalkthroughMessage.SucceededImage({ readingId, step, url, at }),
          onFailure: ({ reason }) => WalkthroughMessage.FailedImage({ readingId, step, reason })
        })
      )
  }))
}

// How long an answer took: from the envelope arriving to the tap, or to the
// moment a spoken answer was heard (not after the three seconds to undo).
export const answerTiming = (shownAt: number, answeredAt: number) => {
  const ms = Math.max(0, answeredAt - shownAt)
  return { ms, slow: ms > TRUST_WINDOW_MS }
}

// The answer, with how long it took since the envelope arrived.
export class SendWalkAnswer extends Command.Service<SendWalkAnswer>()("practice/SendWalkAnswer", {
  args: { readingId: Schema.String, step: Schema.Int, strong: Schema.Boolean, shownAt: Schema.Number, answeredAt: Schema.NullOr(Schema.Number) },
  success: WalkthroughMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ answeredAt, readingId, shownAt, step, strong }) =>
      Effect.gen(function*() {
        const { ms, slow } = answerTiming(shownAt, answeredAt ?? (yield* Clock.currentTimeMillis))
        const result = yield* readings.answer({ id: readingId, step, strong, ms, slow })
        return { result, slow }
      }).pipe(Effect.match({
        onSuccess: ({ result, slow }) => WalkthroughMessage.SucceededAnswer({ readingId, step, result, slow }),
        onFailure: ({ reason }) => WalkthroughMessage.FailedAnswer({ readingId, step, reason })
      }))
  }))
}

const StepHeading = Html.ref("Walkthrough.heading", "h2")
const focusHeading = HtmlCommand.focus(StepHeading, () => Component.noop)

const testingAt = (phase: ReadingPhase, readingId: string, step: number) =>
  phase._tag === "Testing" && phase.readingId === readingId && phase.step === step ? phase : null

export const WalkthroughPageNoDeps = Html.component({
  name: "WalkthroughPage",
  model: WalkthroughModel,
  message: WalkthroughMessage,
  reads: { session: Session }
}).make({
  init: () => ({ step: 0, method: null, methodNote: "", attempt: 0, slow: 0, reading: ReadingPhase.Ready() }),
  update: ($, message) => {
    const goTo = (step: number) => $.evolve({ step: Math.max(0, Math.min(LAST_STEP, step)) }).run(focusHeading)
    const begin = () => {
      const attempt = $.model.attempt + 1
      return $.evolve({ attempt, slow: 0, reading: ReadingPhase.Starting() })
        .run(StartWalkReading.make({ attempt, method: $.model.method }))
    }
    const answer = (strong: boolean, answeredAt: number | null = null) => {
      const phase = $.model.reading
      return phase._tag === "Testing" && !phase.sending && phase.image !== null
        ? $.evolve({ reading: { ...phase, sending: true } })
          .run(SendWalkAnswer.make({ readingId: phase.readingId, step: phase.step, strong, shownAt: phase.shownAt, answeredAt }))
        : $.model
    }
    const fail = (reason: string) => $.evolve({ reading: ReadingPhase.Failed({ reason }) })
    return WalkthroughMessage.match(message, {
      ClickedNext: () => goTo($.model.step + 1),
      ClickedBack: () => goTo($.model.step - 1),
      ClickedSkipToEnvelope: () => goTo(ENVELOPE_STEP),
      PickedMethod: ({ method }) =>
        $.reads.session._tag === "SignedIn"
          ? $.evolve({ method, methodNote: "Saving to your profile…" }).run(
            SaveTestingMethod.make({ payload: { method } }).pipe(Command.match({
              onSuccess: () => WalkthroughMessage.SavedMethod({ saved: true }),
              onFailure: () => WalkthroughMessage.SavedMethod({ saved: false })
            }))
          )
          : $.evolve({ method, methodNote: "" }),
      SavedMethod: ({ saved }) =>
        $.evolve({
          methodNote: saved
            ? "Saved to your profile. You can change it any time in Settings."
            : "We'll use it for this practice, but it couldn't be saved to your profile."
        }),
      ClickedBegin: begin,
      ClickedTryAgain: begin,
      ClickedStrong: () => answer(true),
      ClickedWeak: () => answer(false),
      SpokeAnswer: ({ heardAt, strong }) => answer(strong, heardAt),
      SucceededStart: ({ attempt, readingId }) =>
        $.model.reading._tag === "Starting" && $.model.attempt === attempt
          ? $.evolve({ reading: ReadingPhase.Testing({ readingId, step: 0, sending: false, image: null, shownAt: 0 }) })
            .run(LoadWalkImage.make({ readingId, step: 0 }))
          : $.model,
      FailedStart: ({ attempt, reason }) =>
        $.model.reading._tag === "Starting" && $.model.attempt === attempt ? fail(reason) : $.model,
      SucceededImage: ({ at, readingId, step, url }) => {
        const phase = testingAt($.model.reading, readingId, step)
        return phase === null ? $.model : $.evolve({ reading: { ...phase, image: url, shownAt: at } })
      },
      FailedImage: ({ readingId, reason, step }) => testingAt($.model.reading, readingId, step) === null ? $.model : fail(reason),
      SucceededAnswer: ({ readingId, result, slow, step }) => {
        const phase = testingAt($.model.reading, readingId, step)
        if (phase === null || !phase.sending) return $.model
        const slowCount = $.model.slow + (slow ? 1 : 0)
        if (result._tag === "Next") {
          return $.evolve({ slow: slowCount, reading: { ...phase, step: result.step, sending: false, image: null } })
            .run(LoadWalkImage.make({ readingId, step: result.step }))
        }
        if (result._tag !== "Finished" || isMemberReading(result.reading)) return fail("The reading couldn't be revealed.")
        return $.evolve({ slow: slowCount, step: LANDED_STEP, reading: ReadingPhase.Done({ reading: result.reading, slow: slowCount }) })
          .run(focusHeading)
      },
      FailedAnswer: ({ readingId, reason, step }) => testingAt($.model.reading, readingId, step) === null ? $.model : fail(reason)
    })
  },
  head: () => [Head.title("Learn to muscle test")],
  view: (h, model) =>
    h.div.class("walkthrough").attr("role", "dialog").attr("aria-modal", "true").attr("aria-labelledby", "walk-title").children(
      h.div.class("walk-top").children(
        h.p.class("walk-progress").children(`Step ${model.step + 1} of ${STEPS.length}`),
        h.ol.class("walk-dots").attr("aria-hidden", "true").children(
          STEPS.map((name, i) => h.li.key(name).class(i === model.step ? "is-on" : i < model.step ? "is-done" : ""))
        ),
        h.a.class("walk-close").attr("href", AppRoute.Home.href()).attr("aria-label", "Close the walkthrough").children("✕")
      ),
      h.div.class("walk-stage").children(stepView(h, model))
    )
})

type H = Html.H<WalkthroughMessage>

const Title = (h: H, text: string) =>
  h.h2.id("walk-title").class("walk-title").ref(StepHeading).attr("tabindex", "-1").children(text)

const More = (h: H, ...paragraphs: ReadonlyArray<string>) =>
  h.details.class("walk-more").children(
    h.summary("Tell me more"),
    h.div.class("walk-more-body").children(paragraphs.map((text, i) => h.p.key(String(i)).children(text)))
  )

const Nav = (h: H, options: { readonly next?: string; readonly skip?: boolean; readonly back?: boolean }) =>
  h.div.class("walk-nav").children(
    options.next !== undefined && h.button.class("button walk-next").attr("type", "button").on("click", WalkthroughMessage.ClickedNext()).children(options.next),
    options.skip === true &&
      h.button.class("link-button").attr("type", "button").on("click", WalkthroughMessage.ClickedSkipToEnvelope()).children("Skip to the envelope"),
    options.back === true && h.button.class("link-button").attr("type", "button").on("click", WalkthroughMessage.ClickedBack()).children("Back")
  )

const stepView = (h: H, model: WalkthroughModel) => {
  switch (model.step) {
    case 0:
      return h.div.key("what").class("walk-step").children(
        Title(h, "Blind muscle testing, in a few minutes"),
        h.p.class("walk-lede").children("Muscle testing asks your body a yes-or-no question. Here the question is sealed in an envelope, so you never see the words."),
        h.p("Your mind can’t steer an answer it can’t read. Only your body responds."),
        More(h,
          "Each statement asks whether something is above or below a number on David Hawkins’ scale of consciousness, from 0 to 1,000. Your answers narrow it down, step by step, until the reading lands on a range.",
          "Each statement is worded at random, above or below, so even a guess can’t push the result one way."
        ),
        Nav(h, { next: "Next", skip: true })
      )
    case 1:
      return h.div.key("method").class("walk-step").children(
        Title(h, "How do you muscle test?"),
        h.p.class("walk-lede").children("People test in different ways. Pick the one you use. It’s saved with your readings so we can compare methods later."),
        h.ul.class("walk-methods").attr("role", "group").attr("aria-label", "Your method").children(
          TESTING_METHODS.map((m) =>
            h.li.key(m.id).children(
              h.button.class(model.method === m.id ? "walk-method is-on" : "walk-method").attr("type", "button")
                .attr("aria-pressed", model.method === m.id ? "true" : "false")
                // Named by its label; the line under it describes it.
                .attr("aria-label", m.label).attr("aria-describedby", `method-${m.id}`)
                .on("click", WalkthroughMessage.PickedMethod({ method: m.id })).children(
                  h.span.class("walk-method-label").children(m.label),
                  h.span.id(`method-${m.id}`).class("walk-method-text").children(m.text)
                )
            )
          )
        ),
        h.p.class("walk-note").attr("role", "status").children(model.methodNote),
        More(h,
          "New to this? The finger ring is an easy start. Touch your thumb to a finger to make a ring, hold the envelope in mind, then pull gently at the ring with your other hand.",
          "A ring that holds is Strong. A ring that opens is Weak."
        ),
        VoiceSettingCard(h, "walk-voice", "Answer out loud (optional)", "h3"),
        Nav(h, { next: model.method === null ? "Skip for now" : "Next", back: true })
      )
    case 2:
      return h.div.key("trust").class("walk-step").children(
        Title(h, "Trust the first one"),
        h.p.class("walk-lede").children("The biggest stumbling block is second-guessing yourself."),
        h.p(`When an envelope appears, a soft ring fills around it for ${TRUST_WINDOW_MS / 1000} seconds. Go with your first response and tap. The first tap counts, and there’s no going back.`),
        h.p("If the ring fills before you tap, that’s fine. Your answer still counts."),
        More(h,
          "We keep how long each answer takes. Over many readings, that shows whether quick answers land closer than slow ones.",
          "You’ll answer several statements about the same envelope. Each one narrows the range."
        ),
        Nav(h, { next: "Next", back: true })
      )
    case ENVELOPE_STEP:
      return h.div.key("envelope").class("walk-step").children(envelopeView(h, model))
    case LANDED_STEP:
      return h.div.key("landed").class("walk-step").children(landedView(h, model))
    default:
      return h.div.key("next").class("walk-step").children(
        Title(h, "Keep going"),
        h.p.class("walk-lede").children("Practice a few more. When you’re ready, calibrate for real and add your readings to the community’s."),
        h.div.class("walk-finish").children(
          h.a.class("button").attr("href", AppRoute.Practice.href()).children("Practice more"),
          h.a.class("button secondary").attr("href", AppRoute.Sessions.href()).children("Calibrate for real")
        ),
        h.p.class("walk-note").children("Calibrating for real needs a free account. Practice never does."),
        Nav(h, { back: true }),
        h.p.children(h.a.attr("href", AppRoute.Home.href()).children("Back to the home page"))
      )
  }
}

const envelopeView = (h: H, model: WalkthroughModel) =>
  ReadingPhase.match(model.reading, {
    Ready: () =>
      h.div.class("walk-envelope").children(
        Title(h, "Try one envelope"),
        h.p.class("walk-lede").children("One sealed statement at a time. Hold the envelope in mind, test, then tap Strong or Weak, or say it if voice answers are on."),
        h.p.class("walk-note").children("This is practice. It’s never added to the shared data."),
        h.div.class("walk-nav").children(
          h.button.class("button walk-next").attr("type", "button").on("click", WalkthroughMessage.ClickedBegin()).children("Open the envelope"),
          h.button.class("link-button").attr("type", "button").on("click", WalkthroughMessage.ClickedNext()).children("Skip the practice"),
          h.button.class("link-button").attr("type", "button").on("click", WalkthroughMessage.ClickedBack()).children("Back")
        )
      ),
    Starting: () => h.div.class("walk-envelope").children(Title(h, "Sealing a statement…")),
    Testing: (t) => {
      const waiting = t.sending || t.image === null
      return h.div.class("walk-envelope").children(
        Title(h, `Statement ${t.step + 1}`),
        h.div.class("walk-ring-wrap").children(
          // Keyed by step, so the ring starts again with each envelope.
          t.image !== null && h.svg.key(`ring-${t.readingId}-${t.step}`).class("walk-ring").attrs({ viewBox: "0 0 100 100", "aria-hidden": "true" }).children(
            h.circle.class("walk-ring-track").attrs({ cx: "50", cy: "50", r: "46" }),
            h.circle.class("walk-ring-fill").attrs({ cx: "50", cy: "50", r: "46", pathLength: "100" })
          ),
          t.image === null
            ? h.div.class("envelope-wait walk-wait").attr("aria-hidden", "true")
            : h.img.key(`${t.readingId}-${t.step}`).class("walk-envelope-img").attrs({ src: t.image, alt: ENVELOPE_ALT, draggable: "false" })
        ),
        t.image !== null && h.p.key(`late-${t.step}`).class("walk-late").children("Take your time. Your answer still counts."),
        h.div.class("answer-row walk-answers").children(
          h.button.class("answer strong").attr("aria-disabled", waiting ? "true" : "false")
            .on("click", WalkthroughMessage.ClickedStrong()).children("Strong"),
          h.button.class("answer weak").attr("aria-disabled", waiting ? "true" : "false")
            .on("click", WalkthroughMessage.ClickedWeak()).children("Weak")
        ),
        // Only when voice answers are on for this device; otherwise empty.
        !waiting && VoiceAnswersTimed(h, t.step, (strong, heardAt) => WalkthroughMessage.SpokeAnswer({ strong, heardAt })),
        h.p.class("visually-hidden").attr("role", "status").children(
          t.image === null ? `Loading statement ${t.step + 1}.` : `Statement ${t.step + 1} is ready. Test, then choose Strong or Weak.`
        )
      )
    },
    Done: () =>
      h.div.class("walk-envelope").children(
        Title(h, "Reading complete"),
        Nav(h, { next: "See where you landed" })
      ),
    Failed: ({ reason }) =>
      h.div.class("walk-envelope").children(
        Title(h, "The reading stopped"),
        h.p.attr("role", "alert").children(reason),
        h.div.class("walk-nav").children(
          h.button.class("button").attr("type", "button").on("click", WalkthroughMessage.ClickedTryAgain()).children("Try again"),
          h.button.class("link-button").attr("type", "button").on("click", WalkthroughMessage.ClickedNext()).children("Skip the practice")
        )
      )
  })

// The 0 to 1,000 scale with the reader's range and, when the deck has one,
// Hawkins' published level.
const pct = (level: number) => `${Math.max(0, Math.min(100, level / 10))}%`

const landedView = (h: H, model: WalkthroughModel) => {
  if (model.reading._tag !== "Done") {
    return h.div.children(
      Title(h, "See where you landed"),
      h.p.class("walk-lede").children("You skipped the practice envelope. Open one any time from the practice page."),
      Nav(h, { next: "Next", back: true })
    )
  }
  const { reading, slow } = model.reading
  const reference = reading.reference === null ? null : Number.parseInt(reading.reference, 10)
  return h.div.children(
    Title(h, "See where you landed"),
    h.p.class("walk-lede").children("The envelope held: ", h.strong(reading.thing)),
    h.div.class("walk-scale").attr("role", "img").attr(
      "aria-label",
      `Your reading: ${rangeWords(reading)}${reference === null || Number.isNaN(reference) ? "" : `. Hawkins’ published level: ${reference}`}`
    ).children(
      h.div.class("walk-scale-bar").children(
        h.span.class("walk-scale-you").attr("style", `left:${pct(reading.lo)};width:max(4px, calc(${pct(reading.hi)} - ${pct(reading.lo)}))`),
        reference !== null && !Number.isNaN(reference) && h.span.class("walk-scale-ref").attr("style", `left:${pct(reference)}`)
      ),
      h.div.class("walk-scale-ticks").attr("aria-hidden", "true").children(
        [[0, "0"], [200, "200"], [500, "500"], [1000, "1,000"]].map(([at, label]) =>
          h.span.key(String(label)).attr("style", `left:${pct(Number(at))}`).children(String(label))
        )
      )
    ),
    h.ul.class("walk-legend").children(
      h.li.class("is-you").children("Your reading: ", h.strong(rangeWords(reading))),
      h.li.class("is-ref").children(reading.reference === null ? "No published level for this one." : `Hawkins’ published level: ${reading.reference}`)
    ),
    slow > 0 && h.p.class("walk-note").children(
      `${slow} of your ${reading.answered} answers came after the ring filled. That’s fine; next time, try tapping a little sooner.`
    ),
    h.p("One reading can’t tell a real signal from chance. Over many readings, a pattern shows up, or it doesn’t. That’s the experiment."),
    More(h,
      "If you guessed at random, about half your readings would land below 200, because the first statement always asks about 200.",
      "A real signal shows as readings piling up near the published level, more often than guessing would put them there. Your practice history will show that once you have enough readings."
    ),
    Nav(h, { next: "Next", back: false })
  )
}

export const WalkthroughPage = WalkthroughPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      Layer.mergeAll(StartWalkReading.layer, LoadWalkImage.layer, SendWalkAnswer.layer).pipe(
        Layer.provide(Readings.layerApi),
        Layer.provide(ReadingsClient.layer)
      ),
      SaveTestingMethod.layer.pipe(Layer.provide(AccountClient.layer))
    )
  )
)
