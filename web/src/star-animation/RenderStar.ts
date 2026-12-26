// The RenderStar mount: loads the Three.js scene (starScene.ts) in its own
// chunk once the page has painted (or, inline, once the canvas nears the
// screen), starts it on the canvas, passes on each change of the Model's
// choices, reports how it's doing and where the timeline is, and disposes of
// it when the canvas goes.
import { Effect, Option, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type { StarGesture, StarHandle, StarHost, StarState } from "./starScene.ts"

// What the scene follows: the Model's choices.
export const StarArgs = Schema.Struct({
  mode: Schema.Literals(["opening", "open", "inline"]),
  playing: Schema.Boolean,
  solid: Schema.Boolean,
  resetView: Schema.Int,
  helpOpen: Schema.Boolean,
  seekTime: Schema.Number,
  seekId: Schema.Int,
  reduced: Schema.Boolean
})

export const StarStatus = Schema.Literals(["Running", "NoWebGL", "LoadFailed"])
export type StarStatus = typeof StarStatus.Type

// What the mount reports: how the scene is doing, where the timeline is, or
// a tap or double tap on the full-screen shape.
export type StarReport =
  | { readonly _tag: "Status"; readonly status: StarStatus }
  | { readonly _tag: "Time"; readonly time: number }
  | { readonly _tag: StarGesture }

export interface StarModule {
  readonly startStar: (
    canvas: HTMLCanvasElement,
    state: StarState,
    host: StarHost,
    report: (time: number) => void,
    gesture: (g: StarGesture) => void
  ) => StarHandle
  readonly browserHost: StarHost
}

// Waits until the page has painted and gone quiet (its load event, then an
// idle moment), so the words and the still paint first and three.js doesn't
// hold them up.
export const afterFirstPaint: Effect.Effect<void> = typeof window === "undefined"
  ? Effect.void
  : Effect.callback<void>((resume) => {
    let cancelled = false
    let idle: number | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const go = () => {
      if (cancelled) return
      if (typeof requestIdleCallback === "function") idle = requestIdleCallback(() => resume(Effect.void), { timeout: 1500 })
      else timer = setTimeout(() => resume(Effect.void), 200)
    }
    const onLoad = () => requestAnimationFrame(() => requestAnimationFrame(go))
    if (document.readyState === "complete") onLoad()
    else window.addEventListener("load", onLoad, { once: true })
    return Effect.sync(() => {
      cancelled = true
      window.removeEventListener("load", onLoad)
      if (idle !== undefined && typeof cancelIdleCallback === "function") cancelIdleCallback(idle)
      if (timer !== undefined) clearTimeout(timer)
    })
  })

// Waits until the node is within about a screen of the viewport (the
// inline frame, further down a page).
export const whenNear = (node: Element): Effect.Effect<void> =>
  typeof IntersectionObserver === "undefined"
    ? Effect.void
    : Effect.callback<void>((resume) => {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect()
          resume(Effect.void)
        }
      }, { rootMargin: "100% 0px" })
      observer.observe(node)
      return Effect.sync(() => observer.disconnect())
    })

// The mount's body, apart from where the scene comes from and when it may
// load, so a test can hand it fakes. It loads the scene, starts it on the
// canvas, passes on each change of args, reports the timeline's time and
// taps, and disposes of it when the canvas goes.
export const runStar = (
  load: () => Promise<StarModule>,
  wait: (canvas: HTMLCanvasElement, args: StarState) => Effect.Effect<void>
) =>
(
  canvas: HTMLCanvasElement,
  args: StarState,
  changes: Stream.Stream<StarState>
): Stream.Stream<StarReport> =>
  Stream.callback<StarReport>(Effect.fnUntraced(function*(queue) {
    yield* wait(canvas, args)
    const loaded = yield* Effect.tryPromise(load).pipe(Effect.option)
    if (Option.isNone(loaded)) {
      Queue.offerUnsafe(queue, { _tag: "Status", status: "LoadFailed" })
      return
    }
    const { browserHost, startStar } = loaded.value
    const star = yield* Effect.acquireRelease(
      Effect.sync(() => {
        try {
          return startStar(
            canvas,
            args,
            browserHost,
            (time) => Queue.offerUnsafe(queue, { _tag: "Time", time }),
            (g) => Queue.offerUnsafe(queue, { _tag: g })
          )
        } catch {
          return null
        }
      }),
      (star) => Effect.sync(() => star?.dispose())
    )
    if (star === null) {
      Queue.offerUnsafe(queue, { _tag: "Status", status: "NoWebGL" })
      return
    }
    // A context lost later leaves a blank canvas: show the still instead.
    // Released before the scene, whose dispose loses the context on purpose.
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const onLost = () => Queue.offerUnsafe(queue, { _tag: "Status", status: "NoWebGL" })
        canvas.addEventListener("webglcontextlost", onLost)
        return onLost
      }),
      (onLost) => Effect.sync(() => canvas.removeEventListener("webglcontextlost", onLost))
    )
    yield* Stream.runForEach(changes, (state) => Effect.sync(() => star.update(state))).pipe(Effect.forkScoped)
    Queue.offerUnsafe(queue, { _tag: "Status", status: "Running" })
  }))

export const RenderStar = Mount.makeStream(
  "star/RenderStar",
  { args: StarArgs },
  runStar(
    () => import("./starScene.ts"),
    (canvas, args) => (args.mode === "inline" ? whenNear(canvas) : afterFirstPaint)
  )
)
