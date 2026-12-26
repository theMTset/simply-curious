import { assert, describe, it } from "@effect/vitest"
import { Deferred, Effect, Fiber, Queue, Stream } from "effect"
import { type RingsModule, type RingsReport, type RingsStatus, runRings } from "./MobiusRings.ts"
import type { RingsHost, RingsState } from "./ringsScene.ts"

const state: RingsState = {
  n: 3,
  k: 1,
  circle: false,
  deg: 120,
  golden: 0,
  cut: false,
  autoRotate: true,
  reduceMotion: false,
  resetView: 0,
  interactive: false,
  paused: false
}
const canvas = new EventTarget() as unknown as HTMLCanvasElement

const tagOf = (r: RingsReport): RingsStatus | "DoubleTap" => r._tag === "Status" ? r.status : "DoubleTap"

// A scene that records what the mount asks of it, and keeps its report
// callback so a test can double-tap.
const fakeScene = (start: "starts" | "throws") => {
  const log: Array<string> = []
  const taps: { report: () => void } = { report: () => {} }
  const module: RingsModule = {
    browserHost: {} as RingsHost,
    startRings: (_, initial, _host, report) => {
      if (start === "throws") throw new Error("Error creating WebGL context.")
      taps.report = () => report("DoubleTap")
      log.push(`start n=${initial.n}`)
      return {
        update: (next) => log.push(`update n=${next.n}`),
        dispose: () => log.push("dispose")
      }
    }
  }
  return { log, taps, load: () => Promise.resolve(module) }
}

// Runs the mount body until it reports, then lets `after` act while it
// keeps running, then removes the element (interrupts it).
const run = (load: () => Promise<RingsModule>, after: (changes: Queue.Queue<RingsState>) => Effect.Effect<void> = () => Effect.void) =>
  Effect.gen(function*() {
    const changes = yield* Queue.unbounded<RingsState>()
    const reports = yield* Queue.unbounded<RingsStatus | "DoubleTap">()
    const fiber = yield* runRings(load)(canvas, state, Stream.fromQueue(changes)).pipe(
      Stream.runForEach((r) => Queue.offer(reports, tagOf(r))),
      Effect.forkChild
    )
    const first = yield* Queue.take(reports)
    yield* after(changes)
    yield* Fiber.interrupt(fiber)
    return first
  })

describe("RenderRings", () => {
  it.effect("starts the scene, passes on each change, and disposes of it when the canvas goes", () =>
    Effect.gen(function*() {
      const scene = fakeScene("starts")
      const status = yield* run(scene.load, (changes) =>
        Effect.gen(function*() {
          yield* Queue.offer(changes, { ...state, n: 5 })
          yield* Effect.yieldNow
          yield* Effect.yieldNow
        }))
      assert.strictEqual(status, "Running")
      assert.deepStrictEqual(scene.log, ["start n=3", "update n=5", "dispose"])
    }))

  it.effect("loads the scene only once the canvas nears the screen", () =>
    Effect.gen(function*() {
      const scene = fakeScene("starts")
      let loads = 0
      const load = () => {
        loads++
        return scene.load()
      }
      const near = yield* Deferred.make<void>()
      const reports = yield* Queue.unbounded<RingsStatus | "DoubleTap">()
      const fiber = yield* runRings(load, () => Deferred.await(near))(canvas, state, Stream.make({ ...state, n: 7 })).pipe(
        Stream.runForEach((r) => Queue.offer(reports, tagOf(r))),
        Effect.forkChild
      )
      yield* Effect.yieldNow
      assert.strictEqual(loads, 0)
      yield* Deferred.succeed(near, undefined)
      assert.strictEqual(yield* Queue.take(reports), "Running")
      assert.strictEqual(loads, 1)
      yield* Effect.yieldNow
      yield* Fiber.interrupt(fiber)
      assert.deepStrictEqual(scene.log, ["start n=3", "update n=7", "dispose"])
    }))

  it.effect("reports a WebGL context lost while drawing, but not the one it lets go", () =>
    Effect.gen(function*() {
      const scene = fakeScene("starts")
      const reports: Array<RingsStatus | "DoubleTap"> = []
      const fiber = yield* runRings(scene.load)(canvas, state, Stream.never).pipe(
        Stream.runForEach((r) => Effect.sync(() => reports.push(tagOf(r)))),
        Effect.forkChild
      )
      yield* Effect.yieldNow
      yield* Effect.promise(() => Promise.resolve())
      yield* Effect.yieldNow
      canvas.dispatchEvent(new Event("webglcontextlost"))
      yield* Effect.yieldNow
      assert.deepStrictEqual(reports, ["Running", "NoWebGL"])
      // A double tap on the ring comes through too.
      scene.taps.report()
      yield* Effect.yieldNow
      assert.deepStrictEqual(reports, ["Running", "NoWebGL", "DoubleTap"])
      yield* Fiber.interrupt(fiber)
      canvas.dispatchEvent(new Event("webglcontextlost"))
      assert.deepStrictEqual(reports, ["Running", "NoWebGL", "DoubleTap"])
    }))

  it.effect("reports a browser without WebGL", () =>
    Effect.gen(function*() {
      const scene = fakeScene("throws")
      assert.strictEqual(yield* run(scene.load), "NoWebGL")
      assert.deepStrictEqual(scene.log, [])
    }))

  it.effect("reports a scene that can't be loaded", () =>
    Effect.gen(function*() {
      assert.strictEqual(yield* run(() => Promise.reject(new Error("offline"))), "LoadFailed")
    }))
})
