// Keeps "Make one yourself" (MobiusStripAnimation.ts) from costing frames
// it doesn't show. Its 189 CSS animations share one 16s loop; left alone
// they all run all the time, offscreen and while their layer is invisible,
// and under a slow phone's CPU that took most of the main thread from the
// Möbius rings on the same page (Dec 23: about 95% busy at 4x throttling).
//
// 1. Paused: off screen (IntersectionObserver) or in a hidden tab
//    (visibilitychange), `data-paused` on the figure pauses every animation
//    in it at once (MobiusPage.css), so they all stop and resume on the same
//    frame and the shared loop stays in step. While the rings are full screen
//    the stylesheet pauses them too (`html:has(.mobius-full...)`): the page
//    behind is only `visibility: hidden`, which stops neither.
// 2. Resting: each costly layer whose every animation sits at opacity 0 for
//    part of the loop (the flat strip, the two pairs of scissors, whose
//    blades snip all the time) gets `data-resting` for that part, which
//    pauses its animations. Before it shows again it wakes: the attribute
//    goes and each of its animations is set to the sheet's start time.
//    Every animation in the figure starts together with no delay, so that
//    is exactly the time it would have had if it never stopped, the .35s
//    snips included. A layer's own fade is paused with it at opacity 0, so
//    a late wake only shows it late, never at the wrong moment.
// With no IntersectionObserver it never pauses; with reduced motion there
// are no animations, and nothing rests.
import { Effect, Stream } from "effect"
import { Mount } from "effect/ui"

export const PAUSED = "data-paused"
export const RESTING = "data-resting"
export const LOOP_MS = 16_000
// The animation every layer's time is set from: the sheet's, which never
// rests.
export const CLOCK = ".mobius-make-sheet"

// When a layer runs, as fractions of the loop: from `from` up to `to`,
// round the end of the loop when `from` is the larger. The CSS keyframes
// (MobiusPage.css) show each one only within these, with margin.
export interface Layer {
  readonly selector: string
  readonly from: number
  readonly to: number
}

export const LAYERS: ReadonlyArray<Layer> = [
  // Shown from 22.75% (fading in from 22.7%) to 57.5%.
  { selector: ".mobius-make-flat", from: 0.2, to: 0.58 },
  // The sheet's scissors: shown from 0% to 25.375%.
  { selector: ".mobius-make-scissors-sheet", from: 0.98, to: 0.26 },
  // The loop's scissors: shown from 71.25% to the loop's end.
  { selector: ".mobius-make-follow", from: 0.69, to: 1 }
]

// Where in the loop a time falls, 0 up to 1.
export const phaseOf = (ms: number): number => ((ms % LOOP_MS) + LOOP_MS) % LOOP_MS / LOOP_MS

export const isRunning = (layer: Layer, phase: number): boolean =>
  layer.from <= layer.to
    ? phase >= layer.from && phase < layer.to
    : phase >= layer.from || phase < layer.to

// How long, in ms, until some layer starts or stops after `phase`.
export const untilNextChange = (phase: number, layers: ReadonlyArray<Layer> = LAYERS): number => {
  const ahead = layers.flatMap((l) => [l.from, l.to]).map((b) => {
    const d = (b % 1) - phase
    return d > 0 ? d : d + 1
  })
  return Math.min(...ahead) * LOOP_MS
}

export interface AnimationLike {
  currentTime: CSSNumberish | null
  startTime: CSSNumberish | null
  readonly playState: AnimationPlayState
}

export interface LayerNode {
  toggleAttribute(name: string, force: boolean): boolean
  hasAttribute(name: string): boolean
  getAnimations(options: { subtree: boolean }): ReadonlyArray<AnimationLike>
}

export interface PlaybackNode extends LayerNode {
  querySelector(selector: string): LayerNode | null
}

export interface PlaybackEnv {
  // Calls `onChange` with whether the node is on screen, now and on each
  // change; returns a stop function. Undefined without IntersectionObserver.
  readonly observe: ((node: PlaybackNode, onChange: (inView: boolean) => void) => () => void) | undefined
  readonly pageHidden: () => boolean
  // Calls `onChange` when the tab is hidden or shown; returns a stop function.
  readonly onPageVisibility: (onChange: () => void) => () => void
  // Calls `f` after `ms`; returns what cancels it.
  readonly after: (ms: number, f: () => void) => () => void
}

const nothing = () => {}

const timeOf = (animation: AnimationLike | undefined): number | null => {
  const t = animation?.currentTime
  return typeof t === "number" ? t : null
}

// Starts the pausing and resting for one figure, and returns what stops it.
export const startPlayback = (node: PlaybackNode, env: PlaybackEnv): () => void => {
  let inView = env.observe === undefined
  let stopped = false
  let cancelTimer: () => void = nothing

  // Rest or wake each layer for the clock's phase, then wait for the next
  // change. Read afresh each time, so a late timer still lands right.
  const reconcile = () => {
    cancelTimer()
    cancelTimer = nothing
    if (stopped || node.hasAttribute(PAUSED)) return
    const clock = node.querySelector(CLOCK)?.getAnimations({ subtree: false })[0]
    const now = timeOf(clock)
    if (now === null) return
    const phase = phaseOf(now)
    for (const layer of LAYERS) {
      const el = node.querySelector(layer.selector)
      if (el === null) continue
      const run = isRunning(layer, phase)
      if (run && el.hasAttribute(RESTING)) {
        el.toggleAttribute(RESTING, false)
        // The clock's start time, so they match exactly; just after a pause
        // it is still pending, and so are these, from the same current time.
        // Never the start time of an animation CSS still pauses (the rings
        // just went full screen, and the clock keeps its start time until
        // the next frame): that would play it, and take it from CSS for
        // good, past every later pause and rest.
        const start = clock?.startTime ?? null
        for (const a of el.getAnimations({ subtree: true })) {
          if (start === null || a.playState === "paused") a.currentTime = now
          else a.startTime = start
        }
      } else if (!run && !el.hasAttribute(RESTING)) {
        el.toggleAttribute(RESTING, true)
      }
    }
    cancelTimer = env.after(Math.max(16, untilNextChange(phase)), reconcile)
  }

  const apply = () => {
    const pause = !inView || env.pageHidden()
    if (pause === node.hasAttribute(PAUSED)) return
    node.toggleAttribute(PAUSED, pause)
    reconcile()
  }

  // Paused until the observer first says it's on screen.
  node.toggleAttribute(PAUSED, !inView || env.pageHidden())
  reconcile()
  const unobserve = env.observe?.(node, (v) => {
    inView = v
    apply()
  }) ?? nothing
  const unlisten = env.onPageVisibility(apply)
  return () => {
    stopped = true
    cancelTimer()
    unobserve()
    unlisten()
  }
}

const browserEnv = (): PlaybackEnv => ({
  observe: typeof IntersectionObserver === "undefined"
    ? undefined
    : (node, onChange) => {
      const observer = new IntersectionObserver((entries) => {
        const last = entries[entries.length - 1]
        if (last !== undefined) onChange(last.isIntersecting)
      })
      observer.observe(node as unknown as Element)
      return () => observer.disconnect()
    },
  pageHidden: () => document.visibilityState === "hidden",
  onPageVisibility: (onChange) => {
    document.addEventListener("visibilitychange", onChange)
    return () => document.removeEventListener("visibilitychange", onChange)
  },
  after: (ms, f) => {
    const id = setTimeout(f, ms)
    return () => clearTimeout(id)
  }
})

export const StripPlayback = Mount.makeStream(
  "mobius/StripPlayback",
  {},
  (node: HTMLElement) =>
    typeof window === "undefined" ? Stream.never : Stream.callback<never>(() =>
      Effect.acquireRelease(
        Effect.sync(() => startPlayback(node, browserEnv())),
        (stop) => Effect.sync(stop)
      )
    )
)
