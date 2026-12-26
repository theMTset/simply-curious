import { readFileSync } from "node:fs"
import { assert, describe, it } from "vitest"
import {
  CLOCK,
  isRunning,
  LAYERS,
  LOOP_MS,
  PAUSED,
  phaseOf,
  type PlaybackEnv,
  RESTING,
  startPlayback,
  untilNextChange
} from "./stripPlayback.ts"

// An element recording its attributes, with animations of its own.
type FakeAnimation = { currentTime: number | null; startTime: number | null; playState: AnimationPlayState }

const element = (animations: Array<FakeAnimation> = []) => {
  const attrs = new Set<string>()
  return {
    attrs,
    animations,
    toggleAttribute: (name: string, force: boolean) => {
      if (force) attrs.add(name)
      else attrs.delete(name)
      return force
    },
    hasAttribute: (name: string) => attrs.has(name),
    getAnimations: () => animations
  }
}

// The figure: the sheet's clock and the resting layers, at `ms` into the loop.
// A layer's animations are paused as MobiusPage.css pauses them: resting, the
// figure paused, or the rings full screen (`fullScreen`).
const figure = (ms: number, startTime: number | null = 1000) => {
  const clock: FakeAnimation = { currentTime: ms, startTime, playState: "running" }
  const css = { fullScreen: false }
  const node = { ...element(), querySelector: (s: string) => parts.get(s) ?? null }
  const layer = () => {
    const el = element()
    el.animations.push({
      currentTime: 0,
      startTime: null,
      get playState(): AnimationPlayState {
        return el.attrs.has(RESTING) || node.attrs.has(PAUSED) || css.fullScreen ? "paused" : "running"
      }
    })
    return el
  }
  const parts = new Map([CLOCK, ...LAYERS.map((l) => l.selector)].map((s) => [s, s === CLOCK ? element([clock]) : layer()]))
  return { node, clock, css, part: (s: string) => parts.get(s)! }
}

// IntersectionObserver, visibility and timer stand-ins.
const fakeEnv = () => {
  let onView: ((inView: boolean) => void) | undefined
  let onVisibility: (() => void) | undefined
  let hidden = false
  let timer: { ms: number; f: () => void } | undefined
  const counts = { observing: 0, unobserved: 0, unlistened: 0 }
  const env: PlaybackEnv = {
    observe: (_node, f) => {
      onView = f
      counts.observing++
      return () => void counts.unobserved++
    },
    pageHidden: () => hidden,
    onPageVisibility: (f) => {
      onVisibility = f
      return () => void counts.unlistened++
    },
    after: (ms, f) => {
      const t = { ms, f }
      timer = t
      return () => {
        if (timer === t) timer = undefined
      }
    }
  }
  return {
    env,
    counts,
    view: (v: boolean) => onView?.(v),
    hide: (h: boolean) => {
      hidden = h
      onVisibility?.()
    },
    timer: () => timer,
    fire: () => timer?.f()
  }
}

const flat = LAYERS[0]!.selector
const sheetScissors = LAYERS[1]!.selector
const loopScissors = LAYERS[2]!.selector

describe("the strip animation's pause", () => {
  it("is paused until the observer says it's on screen, then pauses and resumes with the screen", () => {
    const { node } = figure(0)
    const io = fakeEnv()
    const stop = startPlayback(node, io.env)
    assert.isTrue(node.attrs.has(PAUSED))
    io.view(true)
    assert.isFalse(node.attrs.has(PAUSED))
    io.view(false)
    assert.isTrue(node.attrs.has(PAUSED))
    io.view(true)
    assert.isFalse(node.attrs.has(PAUSED))
    stop()
  })

  it("pauses in a hidden tab, on screen or not, and resumes only when shown and on screen", () => {
    const { node } = figure(0)
    const io = fakeEnv()
    startPlayback(node, io.env)
    io.view(true)
    io.hide(true)
    assert.isTrue(node.attrs.has(PAUSED))
    io.view(false)
    io.hide(false)
    assert.isTrue(node.attrs.has(PAUSED))
    io.view(true)
    assert.isFalse(node.attrs.has(PAUSED))
  })

  it("never pauses where IntersectionObserver is missing, unless the tab is hidden", () => {
    const { node } = figure(0)
    const io = fakeEnv()
    startPlayback(node, { ...io.env, observe: undefined })
    assert.isFalse(node.attrs.has(PAUSED))
    io.hide(true)
    assert.isTrue(node.attrs.has(PAUSED))
  })

  it("stops observing, listening and waiting when it stops", () => {
    const { node } = figure(0)
    const io = fakeEnv()
    const stop = startPlayback(node, io.env)
    io.view(true)
    assert.isDefined(io.timer())
    stop()
    assert.deepStrictEqual(io.counts, { observing: 1, unobserved: 1, unlistened: 1 })
    assert.isUndefined(io.timer())
  })
})

describe("the strip animation's resting layers", () => {
  it("rests each layer outside its part of the loop", () => {
    // 10%: only the sheet's scissors are out.
    const { node, part } = figure(0.1 * LOOP_MS)
    const io = fakeEnv()
    startPlayback(node, io.env)
    io.view(true)
    assert.isTrue(part(flat).attrs.has(RESTING))
    assert.isFalse(part(sheetScissors).attrs.has(RESTING))
    assert.isTrue(part(loopScissors).attrs.has(RESTING))
    assert.isFalse(part(CLOCK).attrs.has(RESTING))
  })

  it("wakes a layer on the clock's start time, and waits for the next change", () => {
    const { node, clock, part } = figure(0.1 * LOOP_MS, 1234)
    const io = fakeEnv()
    startPlayback(node, io.env)
    io.view(true)
    // Next change: the flat strip, at 20%.
    assert.closeTo(io.timer()!.ms, 0.1 * LOOP_MS, 1e-6)
    clock.currentTime = LOOP_MS + 0.25 * LOOP_MS
    io.fire()
    assert.isFalse(part(flat).attrs.has(RESTING))
    assert.strictEqual(part(flat).animations[0]!.startTime, 1234)
    // and the sheet's scissors rest from 26%
    assert.closeTo(io.timer()!.ms, 0.01 * LOOP_MS, 1e-6)
  })

  it("wakes a layer from the clock's current time while the clock's start is pending, just after a pause", () => {
    const { node, clock, part } = figure(0.1 * LOOP_MS, null)
    const io = fakeEnv()
    startPlayback(node, io.env)
    io.view(true)
    io.view(false)
    clock.currentTime = 0.3 * LOOP_MS
    io.view(true)
    assert.isFalse(part(flat).attrs.has(RESTING))
    assert.strictEqual(part(flat).animations[0]!.currentTime, 0.3 * LOOP_MS)
  })

  it("never sets the start time of a layer CSS still pauses: the rings just went full screen", () => {
    // The clock is pausing, but keeps its start time until the next frame.
    // Its start time set, the layer would play, past every later pause.
    const { node, clock, css, part } = figure(0.1 * LOOP_MS, 1234)
    const io = fakeEnv()
    startPlayback(node, io.env)
    io.view(true)
    css.fullScreen = true
    clock.currentTime = 0.25 * LOOP_MS
    clock.playState = "paused"
    io.fire()
    assert.isFalse(part(flat).attrs.has(RESTING))
    assert.strictEqual(part(flat).animations[0]!.currentTime, 0.25 * LOOP_MS)
    assert.isNull(part(flat).animations[0]!.startTime)
  })

  it("waits for nothing while paused, and with no clock (reduced motion) rests nothing", () => {
    const { node, part } = figure(0.1 * LOOP_MS)
    const io = fakeEnv()
    startPlayback(node, io.env)
    assert.isUndefined(io.timer())
    io.view(true)
    io.view(false)
    assert.isUndefined(io.timer())

    const still = figure(0)
    still.clock.currentTime = null
    const io2 = fakeEnv()
    startPlayback(still.node, io2.env)
    io2.view(true)
    assert.isFalse(still.part(flat).attrs.has(RESTING))
    assert.isUndefined(io2.timer())
    assert.isTrue(part(flat).attrs.has(RESTING))
  })

  it("runs each layer through the part of the loop where it shows, with margin", () => {
    const byName = (s: string) => LAYERS.find((l) => l.selector === s)!
    // The flat strip shows from 22.7% to 57.5%.
    assert.isTrue([0.227, 0.4, 0.575].every((p) => isRunning(byName(flat), p)))
    assert.isFalse([0, 0.19, 0.59, 0.99].some((p) => isRunning(byName(flat), p)))
    // The sheet's scissors from 0% to 25.375%, round the loop's end.
    assert.isTrue([0.99, 0, 0.1, 0.254].every((p) => isRunning(byName(sheetScissors), p)))
    assert.isFalse([0.27, 0.5, 0.97].some((p) => isRunning(byName(sheetScissors), p)))
    // The loop's scissors from 71.25% to the end.
    assert.isTrue([0.7125, 0.9, 0.999].every((p) => isRunning(byName(loopScissors), p)))
    assert.isFalse([0, 0.5, 0.68].some((p) => isRunning(byName(loopScissors), p)))
  })

  it("reads the loop's phase from any time, and the time to the next change round the loop", () => {
    assert.strictEqual(phaseOf(0), 0)
    assert.strictEqual(phaseOf(LOOP_MS * 2.5), 0.5)
    assert.closeTo(untilNextChange(0.6), 0.09 * LOOP_MS, 1e-6)
    assert.closeTo(untilNextChange(0.99), 0.01 * LOOP_MS, 1e-6)
  })
})

describe("MobiusPage.css", () => {
  const css = readFileSync(new URL("./MobiusPage.css", import.meta.url), "utf8")
  it("pauses every animation in the figure while paused, resting, or behind the full-screen rings", () => {
    const rule = css.split("\n").find((line) => line.includes(`.mobius-make[${PAUSED}] *`))
    assert.isDefined(rule)
    assert.include(rule, `.mobius-make [${RESTING}], .mobius-make [${RESTING}] *`)
    assert.include(rule, "html:has(.mobius-full:not([data-closing])) .mobius-make *")
    assert.include(rule, "animation-play-state: paused !important")
  })

  it("keeps every animation of the loop on one 16s timeline, so the clock tells each layer's time", () => {
    const loops = css.match(/mobius-make-[a-z-]+ \d+s/g) ?? []
    assert.isAbove(loops.length, 10)
    assert.isTrue(loops.every((l) => l.endsWith(` ${LOOP_MS / 1000}s`)), loops.join())
    assert.notInclude(css, "animation-delay")
  })
})
