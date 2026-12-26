// Home's sections fade and rise in gently the first time they scroll into
// view. Content is visible by default: the effect only adds a class, and only
// to a section that starts below the fold, when the browser has
// IntersectionObserver and the reader hasn't asked for reduced motion. So
// nothing is hidden if script fails, for crawlers, or for anyone who asked
// for less motion. Once in view a section stays shown (observed once). The
// transition is opacity and transform only (Home.css), so nothing shifts.
import { Effect, Stream } from "effect"
import { Mount } from "effect/ui"

export const REVEAL_CLASS = "reveal"
export const REVEALED_CLASS = "is-revealed"
// How far up the screen a section's top must be when the page loads to
// count as already in view (and never hidden).
export const IN_VIEW_SHARE = 0.9

export interface RevealNode {
  readonly classList: { add(name: string): void }
  getBoundingClientRect(): { readonly top: number }
}

export interface RevealEnv {
  readonly reducedMotion: boolean
  readonly viewportHeight: number
  // Calls `onEnter` once the node enters the screen; returns a stop
  // function. Undefined where IntersectionObserver is missing.
  readonly observe: ((node: RevealNode, onEnter: () => void) => () => void) | undefined
}

const nothing = () => {}

// Starts the reveal for one section, and returns what stops it.
export const startReveal = (node: RevealNode, env: RevealEnv): () => void => {
  if (env.reducedMotion || env.observe === undefined) return nothing
  if (node.getBoundingClientRect().top < env.viewportHeight * IN_VIEW_SHARE) return nothing
  node.classList.add(REVEAL_CLASS)
  let stop: () => void = nothing
  let done = false
  stop = env.observe(node, () => {
    if (done) return
    done = true
    node.classList.add(REVEALED_CLASS)
    stop()
  })
  return () => {
    done = true
    stop()
  }
}

const browserEnv = (): RevealEnv => ({
  reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  viewportHeight: window.innerHeight,
  observe: typeof IntersectionObserver === "undefined"
    ? undefined
    : (node, onEnter) => {
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) onEnter()
        },
        // A little before the section's top reaches the bottom edge.
        { rootMargin: "0px 0px -8% 0px" }
      )
      observer.observe(node as unknown as Element)
      return () => observer.disconnect()
    }
})

export const Reveal = Mount.makeStream(
  "home/Reveal",
  {},
  (node: HTMLElement) =>
    typeof window === "undefined" ? Stream.never : Stream.callback<never>(() =>
      Effect.acquireRelease(
        Effect.sync(() => startReveal(node, browserEnv())),
        (stop) => Effect.sync(stop)
      )
    )
)
