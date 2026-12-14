// A calibration session, in one of two kinds, each on its own page:
// practice (/practice: the practice deck, read blind or not, kept to the
// tester's own dashboard) and real calibration (/sessions: catalog topics,
// drawn by the server from the less-calibrated pool, always blind, feeding
// the community data). Choose a precision, how many readings and when to see
// them; check the baseline and permission (neither stops the session: a
// failed baseline or a Weak permission tags its readings, which then stay
// out of the community data); then the server opens the session and each
// item is tested blind, sealed in an envelope, or in not-blind practice
// shown openly. The
// tester sees each statement after its reading, or all of them together
// once the session ends, so one reveal doesn't color the next reading; then
// the server sends nothing of them until the end. Each can come out of its
// envelope (an animation the tester can turn off; reduced motion skips it).
// Signed-in readings are saved to the reader's dashboard. Loaded on demand
// (see App).
import "./Practice.css"
import { Effect, Layer, Schema } from "effect"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { PRECISIONS } from "#domain/narrowing"
import { baselineItems, baselinePassed, distanceFromReference, PERMISSION_STATEMENT, SESSION_LENGTHS } from "#domain/practice"
import { isMemberReading, MEMBER_REVEALED, Reading, SessionKind, SessionReveal, SessionSettings } from "#domain/Reading"
import { EnvelopeReveal } from "#readings/components/EnvelopeReveal"
import { ReadingRun } from "#readings/components/ReadingRun"
import { RefreshReadings } from "#readings/queries/MyReadings"
import { Readings } from "#readings/services/Readings"
import { ReadingsClient } from "#readings/services/ReadingsClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"

const Response = Schema.Literals(["strong", "weak"])

export const PracticePhase = UiSchema.TaggedEnum({
  Setup: {},
  Baseline: { answers: Schema.Array(Response) },
  BaselineReview: { answers: Schema.Array(Response) },
  Permission: {},
  // The server opens the session; `failed` says why it couldn't.
  Opening: { failed: Schema.NullOr(Schema.String) },
  // `index` is the reading under way, from 0.
  Reading: { index: Schema.Int },
  // A breath between readings; `next` is the one to begin.
  Pause: { next: Schema.Int },
  // The server ends the session and reveals its readings; `failed` says
  // why it couldn't.
  Closing: { failed: Schema.NullOr(Schema.String) },
  Summary: {}
})
export type PracticePhase = typeof PracticePhase.Type

// Which page: practice or real calibration. `thread`: a real session that
// calibrates one conversation's proposals (its members only).
export const PracticeProps = Schema.Struct({ kind: SessionKind, thread: Schema.optionalKey(Schema.NullOr(Schema.String)) })

export const PracticeModel = Schema.Struct({
  // practice: the practice deck. real: catalog topics, read by their title.
  // Set by the page, never chosen in the setup.
  kind: SessionKind,
  // The conversation whose proposals a real session calibrates, or null.
  thread: Schema.NullOr(Schema.String),
  // Practice only: sealed in an envelope, or each statement shown openly.
  // A real session is always blind.
  blind: Schema.Boolean,
  precision: Schema.Int,
  length: Schema.Int,
  // each: see each statement after its reading. end: all at the end.
  reveal: SessionReveal,
  // Show each statement coming out of its envelope.
  animate: Schema.Boolean,
  withBaseline: Schema.Boolean,
  // How this session's baseline went, once the tester goes on from it:
  // null when they skipped it.
  baseline: Schema.NullOr(Schema.Literals(["passed", "failed"])),
  phase: PracticePhase,
  // Counts sessions begun, so each session's readings mount fresh.
  session: Schema.Int,
  // The session the server opened, once it has.
  sessionId: Schema.NullOr(Schema.String),
  permission: Schema.NullOr(Response),
  // How many readings are finished, and those revealed so far.
  finished: Schema.Int,
  results: Schema.Array(Reading),
  confirmingEnd: Schema.Boolean
})
export type PracticeModel = typeof PracticeModel.Type

export const PracticeMessage = UiSchema.TaggedEnum({
  ClickedBlind: { blind: Schema.Boolean },
  ClickedPrecision: { precision: Schema.Int },
  ClickedLength: { length: Schema.Int },
  ClickedReveal: { reveal: SessionReveal },
  ToggledAnimation: {},
  ToggledBaseline: {},
  ClickedBegin: {},
  ClickedBaselineAnswer: { response: Response },
  ClickedRetryBaseline: {},
  ClickedContinueBaseline: {},
  ClickedPermissionAnswer: { response: Response },
  SucceededOpenSession: { session: Schema.Int, id: Schema.String },
  FailedOpenSession: { session: Schema.Int, reason: Schema.String },
  ClickedRetryOpen: {},
  // `reading` is null while the session keeps it sealed until the end.
  FinishedReading: { index: Schema.Int, reading: Schema.NullOr(Reading) },
  ClickedBeginNext: {},
  ClickedEndSession: {},
  ClickedKeepGoing: {},
  ClosedEndDialog: {},
  ConfirmedEndSession: {},
  SucceededEndSession: { session: Schema.Int, readings: Schema.Array(Reading) },
  FailedEndSession: { session: Schema.Int, reason: Schema.String },
  ClickedRetryEnd: {},
  ClickedNewSession: {}
})
export type PracticeMessage = typeof PracticeMessage.Type

// Opens the session on the server. `session` is the page's count, so a late
// answer for a session already left behind is told apart.
export class OpenSession extends Command.Service<OpenSession>()("practice/OpenSession", {
  args: { session: Schema.Int, settings: SessionSettings },
  success: PracticeMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ session, settings }) =>
      readings.openSession(settings).pipe(Effect.match({
        onSuccess: ({ id }) => PracticeMessage.SucceededOpenSession({ session, id }),
        onFailure: ({ reason }) => PracticeMessage.FailedOpenSession({ session, reason })
      }))
  }))
}

// Ends the session on the server and reveals its finished readings.
export class EndSession extends Command.Service<EndSession>()("practice/EndSession", {
  args: { session: Schema.Int, id: Schema.String },
  success: PracticeMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const readings = yield* Readings
    return ({ session, id }) =>
      readings.endSession({ session: id }).pipe(Effect.match({
        onSuccess: (revealed) => PracticeMessage.SucceededEndSession({ session, readings: [...revealed] }),
        onFailure: ({ reason }) => PracticeMessage.FailedEndSession({ session, reason })
      }))
  }))
}

// Each step has a heading that takes focus when the step changes. The
// reading steps focus their own heading (ReadingRun).
const StepHeading = Html.ref("Practice.heading", "h2")
const focusStep = HtmlCommand.focus(StepHeading, () => Component.noop)

const inSession = (phase: PracticePhase) => phase._tag !== "Setup" && phase._tag !== "Summary" && phase._tag !== "Closing"

export const PracticePageNoDeps = Html.component({
  name: "PracticePage",
  props: PracticeProps,
  model: PracticeModel,
  message: PracticeMessage,
  reads: { session: Session }
}).make({
  init: ($) => ({
    kind: $.props.kind,
    thread: $.props.kind === "real" ? $.props.thread ?? null : null,
    blind: true,
    precision: 50,
    length: 3,
    reveal: "end" as const,
    animate: true,
    withBaseline: true,
    baseline: null,
    phase: PracticePhase.Setup(),
    session: 0,
    sessionId: null,
    permission: null,
    finished: 0,
    results: [],
    confirmingEnd: false
  }),
  update: ($, message) => {
    const m = $.model
    const settings = (permission: PracticeModel["permission"]): SessionSettings => ({
      kind: m.kind,
      mode: "calibration",
      precision: m.precision,
      itemCount: m.length,
      reveal: m.reveal,
      blind: m.kind === "real" || m.blind,
      baseline: m.baseline ?? "skipped",
      permission,
      ...(m.thread === null ? {} : { thread: m.thread })
    })
    const openSession = (permission: PracticeModel["permission"]) =>
      $.evolve({ permission, phase: PracticePhase.Opening({ failed: null }) })
        .run(OpenSession.make({ session: m.session, settings: settings(permission) }))
    const opening = (session: number) => m.phase._tag === "Opening" && m.session === session
    const closing = (session: number) => m.phase._tag === "Closing" && m.session === session
    const closeSession = (id: string, done: Pick<PracticeModel, "finished" | "results"> = m) =>
      $.evolve({ ...done, confirmingEnd: false, phase: PracticePhase.Closing({ failed: null }) })
        .run(EndSession.make({ session: m.session, id }), focusStep)
    return PracticeMessage.match(message, {
      ClickedBlind: ({ blind }) => m.phase._tag === "Setup" && m.kind === "practice" ? $.evolve({ blind }) : m,
      ClickedPrecision: ({ precision }) => m.phase._tag === "Setup" ? $.evolve({ precision }) : m,
      ClickedLength: ({ length }) =>
        m.phase._tag === "Setup" && SESSION_LENGTHS.some((n) => n === length) ? $.evolve({ length }) : m,
      ClickedReveal: ({ reveal }) => m.phase._tag === "Setup" ? $.evolve({ reveal }) : m,
      ToggledAnimation: () => m.phase._tag === "Setup" ? $.evolve({ animate: !m.animate }) : m,
      ToggledBaseline: () => m.phase._tag === "Setup" ? $.evolve({ withBaseline: !m.withBaseline }) : m,
      ClickedBegin: () => {
        if (m.phase._tag !== "Setup") return m
        const fresh = {
          session: m.session + 1,
          sessionId: null,
          permission: null,
          baseline: null,
          finished: 0,
          results: [],
          confirmingEnd: false
        }
        return m.withBaseline
          ? $.evolve({ ...fresh, phase: PracticePhase.Baseline({ answers: [] }) }).run(focusStep)
          : $.evolve({ ...fresh, phase: PracticePhase.Permission() }).run(focusStep)
      },
      ClickedBaselineAnswer: ({ response }) => {
        if (m.phase._tag !== "Baseline" || m.confirmingEnd) return m
        const answers = [...m.phase.answers, response]
        return answers.length === baselineItems.length
          ? $.evolve({ phase: PracticePhase.BaselineReview({ answers }) }).run(focusStep)
          : $.evolve({ phase: PracticePhase.Baseline({ answers }) }).run(focusStep)
      },
      ClickedRetryBaseline: () =>
        m.phase._tag === "BaselineReview" ? $.evolve({ phase: PracticePhase.Baseline({ answers: [] }) }).run(focusStep) : m,
      // Passed or not, the tester may go on: a failed baseline is noted and
      // tags the session's readings, but doesn't stop the session.
      ClickedContinueBaseline: () =>
        m.phase._tag === "BaselineReview"
          ? $.evolve({
            baseline: baselinePassed(m.phase.answers) ? "passed" : "failed",
            phase: PracticePhase.Permission()
          }).run(focusStep)
          : m,
      // Noted either way: it's the tester's own check, not a gate. A Weak
      // ("no") tags the session's readings.
      ClickedPermissionAnswer: ({ response }) =>
        m.phase._tag === "Permission" && !m.confirmingEnd
          ? openSession(response)
          : m,
      SucceededOpenSession: ({ session, id }) =>
        opening(session) ? $.evolve({ sessionId: id, phase: PracticePhase.Reading({ index: 0 }) }) : m,
      FailedOpenSession: ({ session, reason }) =>
        opening(session) ? $.evolve({ phase: PracticePhase.Opening({ failed: reason }) }).run(focusStep) : m,
      ClickedRetryOpen: () => m.phase._tag === "Opening" && m.phase.failed !== null ? openSession(m.permission) : m,
      // The last reading ends the session: the server then reveals them all.
      FinishedReading: ({ index, reading }) => {
        if (m.phase._tag !== "Reading" || m.phase.index !== index) return m
        const finished = m.finished + 1
        const results = reading === null ? m.results : [...m.results, reading]
        if (finished >= m.length && m.sessionId !== null) return closeSession(m.sessionId, { finished, results })
        return $.evolve({ finished, results, phase: PracticePhase.Pause({ next: index + 1 }) })
          .run(RefreshReadings.make(), focusStep)
      },
      ClickedBeginNext: () =>
        m.phase._tag === "Pause" && !m.confirmingEnd ? $.evolve({ phase: PracticePhase.Reading({ index: m.phase.next }) }) : m,
      ClickedEndSession: () => inSession(m.phase) ? $.evolve({ confirmingEnd: true }) : m,
      ClickedKeepGoing: () => $.evolve({ confirmingEnd: false }),
      ClosedEndDialog: () => m.confirmingEnd ? $.evolve({ confirmingEnd: false }) : m,
      // Readings already finished stay and are revealed; the one under way
      // is set aside. Before the session opens there's nothing to end.
      ConfirmedEndSession: () =>
        !m.confirmingEnd
          ? m
          : m.sessionId !== null
          ? closeSession(m.sessionId)
          : $.evolve({ confirmingEnd: false, phase: PracticePhase.Setup() }).run(focusStep),
      SucceededEndSession: ({ session, readings }) =>
        closing(session)
          ? $.evolve({ results: readings, phase: readings.length > 0 ? PracticePhase.Summary() : PracticePhase.Setup() })
            .run(RefreshReadings.make(), focusStep)
          : m,
      FailedEndSession: ({ session, reason }) =>
        closing(session) ? $.evolve({ phase: PracticePhase.Closing({ failed: reason }) }).run(focusStep) : m,
      ClickedRetryEnd: () =>
        m.phase._tag === "Closing" && m.phase.failed !== null && m.sessionId !== null ? closeSession(m.sessionId) : m,
      ClickedNewSession: () => $.evolve({ phase: PracticePhase.Setup(), results: [], permission: null }).run(focusStep)
    })
  },
  head: ({ props }) => [Head.title(pageTitle(props.kind, props.thread ?? null))],
  view: (h, model) => {
    const signedIn = h.reads.session._tag === "SignedIn"
    return h.section.class("page practice").children(
      h.h1(pageTitle(model.kind, model.thread)),
      model.kind === "practice"
        ? h.p.class("lede").children(
          "Practice at your own pace with the practice deck, blind or with each statement in view. Practice stays on your own dashboard and is never added to the community data. Ready to contribute? Try a ",
          h.a.attr("href", AppRoute.Sessions.href()).children("calibration session"),
          "."
        )
        : model.thread !== null
        ? h.p.class("lede").children(
          "Calibrate the proposals in a conversation you belong to. Each one stays sealed in its envelope until your reading is done, and you'll never draw your own. Your readings stay with the conversation. ",
          h.a.attr("href", AppRoute.ThreadDetail.href({ params: { id: model.thread } })).children("Back to the conversation"),
          "."
        )
        : h.p.class("lede").children(
          "Calibrate catalog topics blind. Each one stays sealed in an envelope until your reading is done, so your mind can't steer the answer, and your readings join the community data. New to this? Start with ",
          h.a.attr("href", AppRoute.Practice.href()).children("practice"),
          ". Looking for the article that best helps with an issue in your life? ",
          h.a.attr("href", AppRoute.Navigate.href()).children("Navigate to it"),
          "."
        ),
      PracticePhase.match(model.phase, {
        Setup: () => SetupView(h, model),
        Baseline: ({ answers }) => BaselineView(h, answers.length),
        BaselineReview: ({ answers }) => BaselineReviewView(h, answers, taggedNote(model.kind, signedIn)),
        Permission: () => PermissionView(h, taggedNote(model.kind, signedIn)),
        Opening: ({ failed }) => OpeningView(h, failed),
        Reading: ({ index }) =>
          model.sessionId !== null &&
          h.div.class("practice-step").children(
            ReadingRun(h, {
              key: `${model.session}-${index}`,
              props: { session: model.sessionId, label: `Reading ${index + 1} of ${model.length}`, blind: readBlind(model) },
              onEmit: { Finished: ({ reading }) => PracticeMessage.FinishedReading({ index, reading }) }
            })
          ),
        Pause: ({ next }) => PauseView(h, model, next),
        Closing: ({ failed }) => ClosingView(h, failed, readBlind(model)),
        Summary: () => SummaryView(h, model, signedIn)
      }),
      inSession(model.phase) &&
        h.p.class("practice-end").children(
          h.button.class("link-button").on("click", PracticeMessage.ClickedEndSession()).children("End session")
        ),
      h.dialog.class("practice-dialog")
        .attr("aria-labelledby", "end-title")
        .attr("aria-describedby", "end-description")
        .modal(model.confirmingEnd)
        .on("cancel", PracticeMessage.ClickedKeepGoing())
        // The browser can close a modal itself; then the session goes on.
        .on("close", PracticeMessage.ClosedEndDialog())
        .children(
          h.h2.id("end-title").children("End this session?"),
          h.p.id("end-description").children(
            // finished, not results: in a session revealed at the end, the
            // finished readings are still sealed.
            model.finished > 0
              ? "Your finished readings stay, and you'll see them revealed. The reading under way is set aside."
              : "You'll go back to the setup. Nothing has been read yet."
          ),
          h.div.class("answer-row").children(
            h.button.class("button").attr("autofocus", "").on("click", PracticeMessage.ClickedKeepGoing())
              .children(model.kind === "practice" ? "Keep practicing" : "Keep calibrating"),
            h.button.class("button secondary").on("click", PracticeMessage.ConfirmedEndSession()).children("End session")
          )
        )
    )
  }
})

const pageTitle = (kind: SessionKind, thread: string | null) =>
  kind === "practice" ? "Practice" : thread !== null ? "Calibrate proposals" : "Calibration sessions"

// Read blind: always in a real session, and in practice unless the tester
// chose to see each statement.
const readBlind = (model: Pick<PracticeModel, "kind" | "blind">) => model.kind === "real" || model.blind

// What a tagged session's readings become, for the tester. Only a signed-in
// tester has a dashboard to keep them on.
const taggedNote = (kind: SessionKind, signedIn: boolean) =>
  kind === "real"
    ? signedIn
      ? "Your readings are kept on your dashboard, marked, and not added to the community data."
      : "Your readings are marked and not added to the community data."
    : signedIn
    ? "Your practice readings are marked on your dashboard."
    : "Your practice readings are marked."

// A reading joins the community data: a real one, with a clear baseline and
// a yes on permission (as the server's `official`).
const contributes = (model: Pick<PracticeModel, "kind" | "baseline" | "permission">) =>
  model.kind === "real" && model.baseline !== "failed" && model.permission !== "weak"

const Heading = (h: Html.H<PracticeMessage>, text: string) =>
  h.h2.class("tester-heading").ref(StepHeading).attr("tabindex", "-1").children(text)

const pills = <A extends string | number>(
  h: Html.H<PracticeMessage>,
  id: string,
  label: string,
  options: ReadonlyArray<{ readonly value: A; readonly label: string }>,
  current: A,
  message: (value: A) => PracticeMessage
) =>
  h.div.class("pill-row").attr("role", "group").attr("aria-labelledby", id).children(
    h.p.class("tester-label").id(id).children(label),
    options.map((o) =>
      h.button.key(String(o.value))
        .class(o.value === current ? "pill is-on" : "pill")
        .attr("aria-pressed", o.value === current ? "true" : "false")
        .on("click", message(o.value))
        .children(o.label)
    )
  )

const blindness: ReadonlyArray<{ readonly value: "blind" | "open"; readonly label: string }> = [
  { value: "blind", label: "Blind, in an envelope" },
  { value: "open", label: "Not blind, statement shown" }
]

const reveals: ReadonlyArray<{ readonly value: SessionReveal; readonly label: string }> = [
  { value: "each", label: "After each reading" },
  { value: "end", label: "All at the end" }
]

const SetupView = (h: Html.H<PracticeMessage>, model: PracticeModel) =>
  h.div.class("tester practice-step").children(
    Heading(h, model.kind === "practice" ? "Set up a practice session" : "Set up a calibration session"),
    model.kind === "practice" &&
      pills(h, "blind-label", "How would you like to read?", blindness, model.blind ? "blind" : "open", (value) =>
        PracticeMessage.ClickedBlind({ blind: value === "blind" })),
    h.p.class("tester-note").children(
      model.thread !== null
        ? "Each reading tests a statement a member proposed in this conversation, picked at random by the server among those you haven't read yet. It stays sealed until it has enough readings; until then you'll see only that it was a sealed proposal."
        : model.kind === "real"
        ? "Each reading tests a catalog topic by its title or, when you're signed in, a member who's in the calibration pool. The server picks each one at random from the topics with the fewest readings so far, and keeps it sealed until your reading is done. A member is never named: you'll learn only that you calibrated a member."
        : model.blind
        ? "Practice reads statements from the practice deck, whose levels Hawkins published, so you can compare your readings with his at the end. Each stays sealed in its envelope until your reading is done."
        : "Practice reads statements from the practice deck, whose levels Hawkins published. Each statement is shown as you test it, a gentle way to learn the steps."
    ),
    pills(h, "precision-label", "How precise should each reading be?", PRECISIONS.map((p) => ({ value: p, label: `Within ${p}` })), model.precision, (p) =>
      PracticeMessage.ClickedPrecision({ precision: p })),
    pills(h, "length-label", "How many readings?", SESSION_LENGTHS.map((n) => ({ value: n, label: `${n}` })), model.length, (n) =>
      PracticeMessage.ClickedLength({ length: n })),
    pills(h, "reveal-label", "When would you like to see what you tested?", reveals, model.reveal, (reveal) =>
      PracticeMessage.ClickedReveal({ reveal })),
    readBlind(model) && h.label.class("practice-check").children(
      h.input.attr("type", "checkbox").checked(model.animate).on("change", PracticeMessage.ToggledAnimation()),
      " Show each statement coming out of its envelope"
    ),
    h.label.class("practice-check").children(
      h.input.attr("type", "checkbox").checked(model.withBaseline)
        .on("change", PracticeMessage.ToggledBaseline()),
      " Start with a baseline check"
    ),
    h.p.class("tester-note").children(
      readBlind(model)
        ? "Settle in, set your intention, and test the way you were taught: arm, sway or finger. Each statement stays sealed in its envelope until its reading is done."
        : "Settle in, set your intention, and test the way you were taught: arm, sway or finger."
    ),
    h.button.class("button").on("click", PracticeMessage.ClickedBegin()).children("Begin the session")
  )

const OpeningView = (h: Html.H<PracticeMessage>, failed: string | null) =>
  failed === null
    ? h.div.class("tester practice-step").children(
      h.p.class("muted").attr("role", "status").children("Opening your session…")
    )
    : h.div.class("tester practice-step").children(
      Heading(h, "The session is waiting to open"),
      h.p.attr("role", "alert").children(failed),
      h.button.class("button").on("click", PracticeMessage.ClickedRetryOpen()).children("Try again")
    )

const answerButtons = (h: Html.H<PracticeMessage>, message: (response: "strong" | "weak") => PracticeMessage) =>
  h.div.class("answer-row").children(
    h.button.class("answer strong").on("click", message("strong")).children("Strong"),
    h.button.class("answer weak").on("click", message("weak")).children("Weak")
  )

const BaselineView = (h: Html.H<PracticeMessage>, done: number) => {
  const item = baselineItems[done]!
  return h.div.class("tester practice-step").children(
    Heading(h, `Baseline ${done + 1} of ${baselineItems.length}`),
    h.p.class("tester-note").children("A few statements with known answers, to check that your testing is clear today."),
    h.p.class("practice-statement").children(item.statement),
    answerButtons(h, (response) => PracticeMessage.ClickedBaselineAnswer({ response }))
  )
}

const BaselineReviewView = (h: Html.H<PracticeMessage>, answers: ReadonlyArray<"strong" | "weak">, note: string) => {
  const passed = baselinePassed(answers)
  return h.div.class("tester practice-step").children(
    Heading(h, passed ? "Your baseline is clear" : "Let's try the baseline again"),
    h.p.children(
      passed
        ? "Every answer matched. You're ready to test."
        : "Some answers didn't match what these statements usually test as. Take a moment to settle, drink some water, then try again."
    ),
    !passed && h.p.class("tester-note").children(`You can also continue as you are. ${note}`),
    h.ul.class("practice-list").children(
      baselineItems.map((item, i) =>
        h.li.key(item.id).children(
          `${item.statement}: `,
          h.strong(answers[i] === "strong" ? "Strong" : "Weak"),
          answers[i] === item.expected ? " ✓" : ` (usually ${item.expected === "strong" ? "Strong" : "Weak"})`
        )
      )
    ),
    h.div.class("answer-row").children(
      passed && h.button.class("button").on("click", PracticeMessage.ClickedContinueBaseline()).children("Continue"),
      h.button.class(passed ? "link-button" : "button").on("click", PracticeMessage.ClickedRetryBaseline()).children("Retry the baseline"),
      !passed && h.button.class("link-button").on("click", PracticeMessage.ClickedContinueBaseline()).children("Continue anyway")
    )
  )
}

const PermissionView = (h: Html.H<PracticeMessage>, note: string) =>
  h.div.class("tester practice-step").children(
    Heading(h, "Permission"),
    h.p.class("tester-note").children(
      `Test this statement. Your answer is noted with the session, and you can go on either way. If it tests Weak: ${note.toLowerCase()}`
    ),
    h.p.class("practice-statement").children(PERMISSION_STATEMENT),
    answerButtons(h, (response) => PracticeMessage.ClickedPermissionAnswer({ response }))
  )

// One finished reading: its statement, the tester's range, and Hawkins'
// level when there is one. `animate` brings the statement out of its
// envelope, `delay` seconds in. With no reference level, a reading that
// joins the community data is called the contribution.
const ReadingResult = (
  h: Html.H<PracticeMessage>,
  r: Reading,
  reveal: { readonly animate: boolean; readonly delay: number } | null,
  blind: boolean,
  contribution: boolean
) => {
  // A member is revealed only as a member: no name, no level, no range.
  if (isMemberReading(r)) {
    return [
      reveal === null ? h.p.class("reveal-thing").children(MEMBER_REVEALED) : EnvelopeReveal(h, { thing: MEMBER_REVEALED, ...reveal }),
      h.p.children("You calibrated a member."),
      h.p.class("reveal-ref").children(
        "Who they are and their level stay private, to everyone, them included. Thank you for your reading."
      )
    ]
  }
  const distance = distanceFromReference(r)
  return [
    reveal === null || !blind ? h.p.class("reveal-thing").children(r.thing) : EnvelopeReveal(h, { thing: r.thing, ...reveal }),
    h.p.children(blind ? "Your blind reading: " : "Your reading: ", h.strong(`above ${r.lo}, up to ${r.hi}`), ` · ${r.answered} statements`),
    h.p.class("reveal-ref").children(
      r.reference === null
        ? contribution ? "No reference level for this one: your reading is the contribution." : "No reference level for this one."
        : distance === 0
        ? `Hawkins' published level: ${r.reference}, inside your range.`
        : `Hawkins' published level: ${r.reference}, ${distance} from your range.`
    )
  ]
}

// Between readings. Revealed after each reading, the one just finished
// comes out of its envelope here; otherwise it stays sealed until the end.
const PauseView = (h: Html.H<PracticeMessage>, model: PracticeModel, next: number) => {
  const last = model.reveal === "each" ? model.results[next - 1] : undefined
  return h.div.class("tester practice-step").children(
    Heading(h, `Reading ${next} of ${model.length} recorded`),
    last === undefined
      ? h.p.children(
        readBlind(model)
          ? "Take a breath. The statements stay sealed until the end of the session, then they're revealed together."
          : "Take a breath. You'll see what you tested together at the end of the session."
      )
      : h.div.class("practice-reveal").children(
        h.p.class("tester-label").children(readBlind(model) ? "The envelope opens. You tested:" : "You tested:"),
        ...ReadingResult(h, last, { animate: model.animate, delay: 0 }, readBlind(model), contributes(model))
      ),
    h.button.class("button").on("click", PracticeMessage.ClickedBeginNext()).children(`Begin reading ${next + 1}`)
  )
}

const ClosingView = (h: Html.H<PracticeMessage>, failed: string | null, blind: boolean) =>
  failed === null
    ? h.div.class("tester practice-step").children(
      h.p.class("muted").attr("role", "status").children(blind ? "Opening your envelopes…" : "Gathering your readings…")
    )
    : h.div.class("tester practice-step").children(
      Heading(h, blind ? "The envelopes are waiting to open" : "Your readings are waiting"),
      h.p.attr("role", "alert").children(failed),
      h.button.class("button").on("click", PracticeMessage.ClickedRetryEnd()).children("Try again")
    )

const SummaryView = (h: Html.H<PracticeMessage>, model: PracticeModel, signedIn: boolean) => h.div.class("tester practice-step").children(
    Heading(h, "Session complete"),
    h.p.class("tester-label").children(model.reveal === "end" && readBlind(model) ? "Now the envelopes open. You tested:" : "You tested:"),
    h.ol.class("practice-results").children(
      model.results.map((r, i) =>
        h.li.key(String(i)).children(
          // Revealed at the end, each comes out of its envelope in turn.
          ...ReadingResult(h, r, model.reveal === "end" ? { animate: model.animate, delay: i * 0.4 } : null, readBlind(model), contributes(model))
        )
      )
    ),
    model.permission !== null &&
      h.p.class("muted").children(`Permission check: ${model.permission === "strong" ? "Strong" : "Weak"}.`),
    model.baseline === "failed" && h.p.class("muted").children("Baseline check: some answers didn't match."),
    (model.baseline === "failed" || model.permission === "weak") && h.p.children(taggedNote(model.kind, signedIn)),
    signedIn
      ? h.p.children(
        model.kind === "practice" ? "These practice readings are saved to " : "These readings are saved to ",
        h.a.attr("href", AppRoute.Dashboard.href()).children("your dashboard"),
        "."
      )
      : h.p.children("Sign in to keep your readings on your own dashboard next time."),
    h.button.class("button").on("click", PracticeMessage.ClickedNewSession()).children("Start a new session")
  )

export const PracticePage = PracticePageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(RefreshReadings.layer, Layer.mergeAll(OpenSession.layer, EndSession.layer).pipe(Layer.provide(Readings.layerApi))).pipe(
      Layer.provide(ReadingsClient.layer)
    )
  )
)
