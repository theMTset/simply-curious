// Shows that the Sides row scrolls (Matt's punch list: "more obvious you can
// scroll to up to 12 sides"). While the numbers don't all fit, an arrow
// stands at each end and the numbers fade out under the end that has more;
// an arrow moves the row along. It only sets attributes on the row's frame
// and scrolls: no message, no render.
import { Effect, Stream } from "effect"
import { Mount } from "effect/ui"

export interface SidesOverflow {
  // Whether the numbers don't all fit, and which ends have more.
  readonly scrolls: boolean
  readonly back: boolean
  readonly on: boolean
}

// `room` is the whole frame's width (arrows included), so showing the arrows
// can't change the answer to whether they're needed. A pixel of slack for
// fractional widths.
export const sidesOverflow = (
  { clientWidth, scrollLeft, scrollWidth }: Pick<Element, "clientWidth" | "scrollLeft" | "scrollWidth">,
  room: number
): SidesOverflow => {
  const scrolls = scrollWidth > room + 1
  return { scrolls, back: scrolls && scrollLeft > 1, on: scrolls && scrollLeft + clientWidth < scrollWidth - 1 }
}

export const SidesScroll = Mount.makeStream(
  "mobius/SidesScroll",
  {},
  (frame: HTMLElement) =>
    typeof window === "undefined" ? Stream.never : Stream.callback<never>(() =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const row = frame.querySelector<HTMLElement>(".mobius-sides")
          if (row === null) return () => {}
          const apply = () => {
            const { back, on, scrolls } = sidesOverflow(row, frame.clientWidth)
            frame.toggleAttribute("data-scrolls", scrolls)
            frame.toggleAttribute("data-more-back", back)
            frame.toggleAttribute("data-more-on", on)
          }
          const onClick = (event: MouseEvent) => {
            const step = (event.target as Element).closest<HTMLElement>("[data-step]")?.dataset.step
            if (step === undefined) return
            const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
            row.scrollBy({ left: Number(step) * row.clientWidth * 0.75, behavior: still ? "auto" : "smooth" })
          }
          const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(apply)
          // Opens with the chosen number in the middle of the row.
          const chosen = row.querySelector<HTMLElement>('[aria-pressed="true"]')
          if (chosen !== null) {
            const at = chosen.getBoundingClientRect()
            const box = row.getBoundingClientRect()
            row.scrollLeft += at.left + at.width / 2 - (box.left + box.width / 2)
          }
          resized?.observe(frame)
          resized?.observe(row)
          row.addEventListener("scroll", apply, { passive: true })
          frame.addEventListener("click", onClick)
          apply()
          return () => {
            resized?.disconnect()
            row.removeEventListener("scroll", apply)
            frame.removeEventListener("click", onClick)
          }
        }),
        (stop) => Effect.sync(stop)
      )
    )
)
