import { Effect, Stream } from "effect"
import { Mount } from "effect/ui"
import { resizeCanvas, touchViewport } from "#domain/canvasSize"
import { segments, stages } from "#domain/equilibrium"

// The gestures card in full screen, as the star's (StarAnimation.ts): shown
// on entering until it's dismissed once in the session; Escape puts it away
// before it closes full screen. Only what the canvas does: a tap or click
// moves forward a stage, a drag turns the stars, two fingers pinch to zoom.
export const GESTURES_TOUCH = ["Tap to move forward", "Drag to turn", "Pinch to zoom", "Play, scrub and more below"]
export const GESTURES_MOUSE = ["Click to move forward", "Drag to turn", "Play, scrub and more below"]
export const HELP_SEEN_KEY = "sc-equilibrium-help-seen"

export const playLabel = (playing: boolean, time: number, last: number) =>
  playing ? "Pause" : time >= last ? "Replay" : "Play"
export const onEscape = (helpShown: boolean) => helpShown ? "DismissHelp" as const : "Close" as const

const storage = (): Storage | null => {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage
  } catch {
    return null
  }
}
const helpSeen = () => storage()?.getItem(HELP_SEEN_KEY) === "1"
const rememberHelpSeen = () => {
  try {
    storage()?.setItem(HELP_SEEN_KEY, "1")
  } catch {
    // Storage full or blocked: the card shows again next time.
  }
}

const attach = (panel: HTMLElement) => {
  const root = panel.querySelector("dialog")!
  const canvas = root.querySelector("canvas")!
  const ctx = canvas.getContext("2d")
  if (!ctx) return () => {}
  const slider = root.querySelector("input")!
  const caption = root.querySelector("output")!
  const help = root.querySelector("aside")!
  const button = (name: string) => root.querySelector<HTMLButtonElement>(".eq-" + name)!
  const play = button("play"), full = button("full"), helpButton = button("help")
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  const events = new AbortController()
  const opts = { signal: events.signal }
  const last = stages.length - 1
  let time = 0, end = 0, frame = 0, previous = 0
  let spin = 0, pitch = 0, zoom = 1, width = 0, height = 0
  const draw = () => {
    if (!width || !height) return
    const lines = segments(time, spin, pitch, width / height > 1.55)
    let x = 0, y = 0, depth = 0
    for (const { a, b } of lines) {
      x = Math.max(x, Math.abs(a[0]), Math.abs(b[0]))
      y = Math.max(y, Math.abs(a[1]), Math.abs(b[1]))
      depth = Math.max(depth, Math.abs(a[2]), Math.abs(b[2]))
    }
    const size = .45 * zoom * Math.min(width / x, height / y)
    const style = getComputedStyle(panel)
    const colors = ["--strong", "--gold-text"].map((v) => style.getPropertyValue(v).trim())
    ctx.clearRect(0, 0, width, height)
    ctx.lineCap = "round"
    ctx.lineWidth = Math.min(2.5, Math.max(1, size * .09))
    for (const { a, b, side } of lines) {
      const z = (a[2] + b[2]) / (2 * (depth || 1))
      ctx.globalAlpha = depth ? .58 + .38 * z : 1
      ctx.strokeStyle = colors[side]!
      ctx.beginPath()
      ctx.moveTo(width / 2 + a[0] * size, height / 2 - a[1] * size)
      ctx.lineTo(width / 2 + b[0] * size, height / 2 - b[1] * size)
      ctx.stroke()
    }
    slider.value = String(time)
    const label = stages[Math.round(time)]!
    if (caption.textContent !== label) caption.textContent = label
  }
  const size = (force = false) => {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h || (!force && !resizeCanvas(width, height, w, h, touchViewport()))) return
    width = w
    height = h
    const ratio = Math.min(2, devicePixelRatio || 1)
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    draw()
  }
  const label = (playing: boolean) => {
    const text = playLabel(playing, time, last)
    play.setAttribute("aria-label", text)
    play.title = text
    play.toggleAttribute("data-playing", playing)
  }
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = previous = 0
    label(false)
  }
  const tick = (now: number) => {
    time = Math.min(end, time + (previous ? Math.min(80, now - previous) / 2400 : 0))
    previous = now
    draw()
    if (time >= end) stop()
    else frame = requestAnimationFrame(tick)
  }
  const go = (target: number) => {
    stop()
    if (time >= last) time = 0
    end = target
    if (reduced.matches) {
      time = Math.min(end, Math.floor(time) + 1)
      draw()
      stop()
    } else {
      label(true)
      frame = requestAnimationFrame(tick)
    }
  }
  const next = () => time === last ? go(0) : go(Math.floor(time) + 1)
  play.addEventListener("click", () => frame ? stop() : go(last), opts)
  slider.addEventListener("input", () => { time = slider.valueAsNumber; stop(); draw() }, opts)
  button("reset").addEventListener("click", () => { spin = pitch = 0; zoom = 1; draw() }, opts)
  button("next").addEventListener("click", next, opts)
  const dismissHelp = () => {
    if (help.hidden) return
    help.hidden = true
    rememberHelpSeen()
  }
  // Focus goes to the controls on entering, back to "Full screen" on close.
  const toggle = () => {
    const enter = !root.matches(":modal")
    root.close()
    if (enter) root.showModal()
    else root.show()
    help.hidden = !enter || helpSeen()
    const target = enter ? (play.getClientRects().length ? play : canvas) : full
    target.focus({ preventScroll: true })
    size(true)
  }
  full.addEventListener("click", toggle, opts)
  button("close").addEventListener("click", toggle, opts)
  root.addEventListener("cancel", (e) => {
    e.preventDefault()
    if (onEscape(!help.hidden) === "DismissHelp") dismissHelp()
    else toggle()
  }, opts)
  helpButton.addEventListener("click", () => { help.hidden = false }, opts)
  // The card's X: put away, and focus goes to "?", not lost with the card.
  button("dismiss").addEventListener("click", () => { dismissHelp(); helpButton.focus() }, opts)
  // A press anywhere else puts the card away (the first gesture too).
  root.addEventListener("pointerdown", (e) => {
    if (root.matches(":modal") && !help.contains(e.target as Node) && !helpButton.contains(e.target as Node)) dismissHelp()
  }, opts)
  canvas.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); next() }
  }, opts)
  const points = new Map<number, PointerEvent>()
  let moved = false
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId, e)
    moved = points.size > 1
    // The press that puts the gestures card away doesn't also move forward.
    if (!help.hidden) moved = true
  }, opts)
  canvas.addEventListener("pointermove", (e) => {
    const old = points.get(e.pointerId)
    if (!old) return
    const dx = e.clientX - old.clientX, dy = e.clientY - old.clientY
    if (!moved && Math.hypot(dx, dy) < 5) return
    moved = true
    const other = Array.from(points.values()).find((p) => p.pointerId !== e.pointerId)
    if (other) {
      const distance = (p: PointerEvent) => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY)
      zoom = Math.max(.5, Math.min(4, zoom * distance(e) / Math.max(distance(old), 1)))
    } else {
      spin += dx * .01
      pitch += dy * .01
    }
    points.set(e.pointerId, e)
    draw()
  }, opts)
  canvas.addEventListener("pointerup", (e) => { if (points.delete(e.pointerId) && !moved) next() }, opts)
  canvas.addEventListener("lostpointercapture", (e) => points.delete(e.pointerId), opts)
  const observer = new ResizeObserver(() => size())
  observer.observe(canvas)
  const theme = new MutationObserver(draw)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
  size()
  return () => { stop(); observer.disconnect(); theme.disconnect(); events.abort() }
}

export const Equilibrium = Mount.makeStream("geometry/Equilibrium", {}, (panel: HTMLElement) =>
  typeof window === "undefined" ? Stream.never : Stream.callback<never>(() =>
    Effect.acquireRelease(Effect.sync(() => attach(panel)), (clear) => Effect.sync(clear))))
