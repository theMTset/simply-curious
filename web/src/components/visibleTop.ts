// Keeps a full screen view's top buttons (Close, and the star's "?" or the
// Möbius rings' Full screen) inside the part of the page that can be seen
// (Matt, 2026-12-24: on his Android phone, with the browser's bar showing,
// the X and ? were partly under the bar at the top).
//
// A fixed view is laid out against the layout viewport. Where the visible
// part (the visual viewport) starts lower down, because the page is pinched
// in, or a browser's bar is drawn over the top of the page rather than
// pushing it down, the buttons sit under that. This sets `--visible-top`
// on the view's node, how far down the visible part starts, and the CSS
// adds it to the buttons' top. Zero, the usual case, changes nothing.
import { Effect, Stream } from "effect"
import { Mount } from "effect/ui"

export interface VisualViewportLike {
  readonly offsetTop: number
  addEventListener(type: "resize" | "scroll", listener: () => void): void
  removeEventListener(type: "resize" | "scroll", listener: () => void): void
}

export interface StyleNode {
  readonly style: { setProperty(name: string, value: string): void; removeProperty(name: string): void }
}

export const VISIBLE_TOP = "--visible-top"

// How far down the visible part starts, in whole CSS pixels, never negative.
export const visibleTop = (offsetTop: number): number =>
  Number.isFinite(offsetTop) && offsetTop > 0 ? Math.round(offsetTop) : 0

// Follows the visual viewport until stopped; does nothing without one.
export const startVisibleTop = (node: StyleNode, viewport: VisualViewportLike | undefined): () => void => {
  if (viewport === undefined) return () => {}
  const apply = () => node.style.setProperty(VISIBLE_TOP, `${visibleTop(viewport.offsetTop)}px`)
  apply()
  viewport.addEventListener("resize", apply)
  viewport.addEventListener("scroll", apply)
  return () => {
    viewport.removeEventListener("resize", apply)
    viewport.removeEventListener("scroll", apply)
    node.style.removeProperty(VISIBLE_TOP)
  }
}

export const VisibleTop = Mount.makeStream(
  "components/VisibleTop",
  {},
  (node: HTMLElement) =>
    typeof window === "undefined" ? Stream.never : Stream.callback<never>(() =>
      Effect.acquireRelease(
        Effect.sync(() => startVisibleTop(node, window.visualViewport ?? undefined)),
        (stop) => Effect.sync(stop)
      )
    )
)
