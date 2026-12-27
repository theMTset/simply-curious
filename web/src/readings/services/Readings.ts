import { Context, Effect, Layer, Random } from "effect"
import { Base64 } from "effect/encoding"
import { envelopePng, SEAL_BYTES } from "#domain/envelope"
import { answer, firstProbe, isLevel, nextProbe, type Range, settle, startRange } from "#domain/narrowing"
import { type AnswerResult, INVALID_LEVEL, type Reading, ReadingError, type SessionReveal, type SessionSettings } from "#domain/Reading"
import { demoDeck } from "./demoDeck.ts"
import { ReadingsClient } from "./ReadingsClient.ts"

// What a reader sees when a request fails: the server's own words for the
// errors it explains, a plain note for anything else.
const reasonFor = (error: unknown): string => {
  const tagged = error as { readonly _tag?: string; readonly message?: string }
  switch (tagged._tag) {
    case "ReadingUnavailable":
    case "SessionUnavailable":
    case "InvalidSessionSettings":
    case "NothingToCalibrate":
    case "InvalidPrecision":
    case "TooManyReadings":
    case "SignInToCalibrate":
    case "InvalidLevel":
    case "NotACalibrator":
      return tagged.message ?? "The reading couldn't continue."
    default:
      return "The reading couldn't reach the server. Check your connection, then start again."
  }
}
const toReadingError = Effect.mapError((error: unknown) => new ReadingError({ reason: reasonFor(error) }))

// Blind readings in a calibration session, step by step. `openSession`
// opens a session with its settings; `start` begins its next reading on an
// item the server picks. `image` gives a URL for the current step's
// picture, the sealed envelope (`statement` gives the step's words instead,
// in not-blind practice only); `answer` records Strong or Weak for it.
// `enter` finishes it with a number the tester found on their own ("Enter
// a number"), as its last answer would.
// `endSession` ends the session and reveals its finished readings: in a
// session revealed at the end, that's the first the tester sees of them.
export class Readings extends Context.Service<Readings, {
  openSession(settings: SessionSettings): Effect.Effect<{ readonly id: string }, ReadingError>
  start(args: { readonly session: string }): Effect.Effect<{ readonly id: string }, ReadingError>
  image(args: { readonly id: string; readonly step: number }): Effect.Effect<string, ReadingError>
  // Not-blind practice only: the step's statement, shown openly.
  statement(args: { readonly id: string; readonly step: number }): Effect.Effect<string, ReadingError>
  // `ms` and `slow`: how long the answer took and whether it came after the
  // walkthrough's window (the server keeps them; the demo ignores them).
  answer(args: { readonly id: string; readonly step: number; readonly strong: boolean; readonly ms?: number; readonly slow?: boolean }): Effect.Effect<AnswerResult, ReadingError>
  enter(args: { readonly id: string; readonly step: number; readonly level: number }): Effect.Effect<AnswerResult, ReadingError>
  endSession(args: { readonly session: string }): Effect.Effect<ReadonlyArray<Reading>, ReadingError>
}>()("readings/Readings") {
  // Real sessions, read on the Worker: blind, and saved to a signed-in
  // reader's account. The picture arrives as PNG bytes and becomes a data URL.
  static readonly layerApi = Layer.effect(
    Readings,
    Effect.gen(function*() {
      const client = yield* ReadingsClient
      return Readings.of({
        openSession: (settings) => client.readings.openSession({ payload: settings }).pipe(toReadingError),
        start: ({ session }) => client.readings.startReading({ params: { id: session } }).pipe(toReadingError),
        image: ({ id, step }) =>
          client.readings.image({ params: { id }, query: { step } }).pipe(
            Effect.map((png) => `data:image/png;base64,${Base64.encode(png)}`),
            toReadingError
          ),
        statement: ({ id, step }) =>
          client.readings.statement({ params: { id }, query: { step } }).pipe(Effect.map(({ words }) => words), toReadingError),
        answer: ({ id, ms, slow, step, strong }) =>
          client.readings.answer({
            params: { id },
            payload: { step, strong, ...(ms === undefined ? {} : { ms: Math.round(ms) }), ...(slow === undefined ? {} : { slow }) }
          }).pipe(toReadingError),
        enter: ({ id, level, step }) => client.readings.enter({ params: { id }, payload: { step, level } }).pipe(toReadingError),
        endSession: ({ session }) =>
          client.readings.endSession({ params: { id: session } }).pipe(Effect.map(({ readings }) => readings), toReadingError)
      })
    })
  )

  // The in-page demo: the demo deck only, kept in memory, not blind (the
  // statements are in the bundle) and not saved. It shows the same envelope
  // picture, with an empty seal.
  static readonly layerDemo = Layer.sync(Readings, () => {
    interface State {
      readonly session: string
      readonly thing: string
      readonly precision: number
      range: Range
      threshold: number
      above: boolean
      answered: number
      done: boolean
    }
    const readings = new Map<string, State>()
    const sessions = new Map<string, { readonly precision: number; readonly reveal: SessionReveal; finished: Array<Reading> }>()
    const envelope = `data:image/png;base64,${Base64.encode(envelopePng(new Uint8Array(SEAL_BYTES)))}`
    let count = 0
    const gone = new ReadingError({ reason: "This reading has ended. Start a new one." })

    const find = (id: string, step: number) =>
      Effect.suspend(() => {
        const state = readings.get(id)
        return state === undefined || state.done || state.answered !== step ? Effect.fail(gone) : Effect.succeed(state)
      })

    const finish = (state: State, result: { lo: number; hi: number; answered: number; byHand?: boolean }): AnswerResult => {
      state.done = true
      const reading: Reading = { thing: state.thing, reference: null, ...result }
      const session = sessions.get(state.session)
      session?.finished.push(reading)
      return session?.reveal === "end" ? { _tag: "Sealed" } : { _tag: "Finished", reading }
    }

    return Readings.of({
      openSession: ({ precision, reveal }) =>
        Effect.gen(function*() {
          const id = `demo-session-${++count}`
          sessions.set(id, { precision, reveal, finished: [] })
          return { id }
        }),
      start: ({ session }) =>
        Effect.gen(function*() {
          const settings = sessions.get(session)
          if (settings === undefined) return yield* new ReadingError({ reason: "This session has ended. Start a new one." })
          const { precision } = settings
          const index = yield* Random.nextIntBetween(0, demoDeck.items.length, { halfOpen: true })
          const id = `demo-${++count}`
          readings.set(id, {
            session,
            thing: demoDeck.items[index]!,
            precision,
            range: startRange,
            threshold: firstProbe(precision),
            above: yield* Random.nextBoolean,
            answered: 0,
            done: false
          })
          return { id }
        }),
      image: ({ id, step }) => find(id, step).pipe(Effect.as(envelope)),
      // The demo is always read in its envelope.
      statement: () => Effect.fail(gone),
      answer: ({ id, step, strong }) =>
        Effect.gen(function*() {
          const state = yield* find(id, step)
          state.range = answer(state.range, state, strong)
          state.answered++
          const next = nextProbe({ range: state.range, precision: state.precision, answered: state.answered })
          if (next !== null) {
            state.threshold = next
            state.above = yield* Random.nextBoolean
            return { _tag: "Next", step: state.answered } as const
          }
          return finish(state, { ...settle(state.range), answered: state.answered })
        }),
      enter: ({ id, level, step }) =>
        Effect.gen(function*() {
          if (!isLevel(level)) return yield* new ReadingError({ reason: INVALID_LEVEL })
          const state = yield* find(id, step)
          return finish(state, { lo: level, hi: level, answered: state.answered, byHand: true })
        }),
      endSession: ({ session }) =>
        Effect.suspend(() => {
          const found = sessions.get(session)
          return found === undefined
            ? Effect.fail(new ReadingError({ reason: "This session has ended. Start a new one." }))
            : Effect.succeed([...found.finished])
        })
    })
  })
}
