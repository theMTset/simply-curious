// Compare with the last rendered size, so a sequence of small changes
// still catches a real resize. Rotation always changes the width.
export const resizeCanvas = (width: number, height: number, w: number, h: number, touch: boolean) =>
  w > 0 && h > 0 && (width !== w || Math.abs(height - h) > (touch ? Math.min(110, height * 0.2) : 0))

export const touchViewport = () =>
  typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches

// The CSS variable every animation sizes its canvas by on touch devices
// (`var(--stable-lvh, 100lvh)`): 100lvh, measured, and measured again only
// when `resizeCanvas` would resize (a rotation, or a big change). On
// browsers where lvh already stays put it changes nothing; where it doesn't
// (older ones, embedded views) the toolbar now slides over the animation
// instead of resizing it. Unset elsewhere, so desktop resizes are real.
export const STABLE_LVH = "--stable-lvh"
let held = 0
export const stableViewportHeight = () => held || (typeof window === "undefined" ? 0 : window.innerHeight)

export const holdViewportHeight = (): (() => void) => {
  if (typeof document === "undefined" || !touchViewport()) return () => {}
  const probe = document.createElement("div")
  probe.setAttribute("aria-hidden", "true")
  probe.style.cssText =
    "position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:100vh;height:100lvh"
  document.body.appendChild(probe)
  let width = 0
  const measure = () => {
    const w = window.innerWidth, h = probe.offsetHeight
    if (!resizeCanvas(width, held, w, h, true)) return
    width = w
    held = h
    document.documentElement.style.setProperty(STABLE_LVH, `${held}px`)
  }
  measure()
  window.addEventListener("resize", measure, { passive: true })
  return () => {
    window.removeEventListener("resize", measure)
    probe.remove()
    document.documentElement.style.removeProperty(STABLE_LVH)
    held = 0
  }
}
