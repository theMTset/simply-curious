import { assert, describe, it } from "@effect/vitest"
import { Deferred, Effect, Fiber, Queue, Stream } from "effect"
import { POSTER_TIME } from "#domain/hexagramStar"
import { runStar, type StarModule, type StarReport } from "./RenderStar.ts"
import type { StarHost, StarState } from "./starScene.ts"

const state: StarState = { mode: "opening", playing: true, solid: false, resetView: 0, helpOpen: false, seekTime: POSTER_TIME, seekId: 0, reduced: false }
const canvas = new EventTarget() as unknown as HTMLCanvasElement
const now = () => Effect.void

// A scene that records what the mount asks of it, and reports a time when
// it starts.
const fakeScene = (start: "starts" | "throws") => {
  const log: Array<string> = []
  const module: StarModule = {
    browserHost: {} as StarHost,
    startStar: (_, initial, __, report, gesture) => {
      if (start === "throws") throw new Error("Error creating WebGL context.")
      log.push(`start ${initial.mode}`)
      report(12.5)
      gesture("DoubleTap")
      return {
        update: (next) => log.push(`update ${next.mode}`),
        dispose: () => log.push("dispose")
      }
    }
  }
  return { log, load: () => Promise.resolve(module) }
}

// Runs the mount body, collecting its reports, until `until` of them have
// come; then `after` acts while it keeps running; then the element goes.
const run = (
  load: () => Promise<StarModule>,
  until: number,
  after: (changes: Queue.Queue<StarState>) => Effect.Effect<void> = () => Effect.void,
  wait: (canvas: HTMLCanvasElement, args: StarState) => Effect.Effect<void> = now
) =>
  Effect.gen(function*() {
    const changes = yield* Queue.unbounded<StarState>()
    const reports = yield* Queue.unbounded<StarReport>()
    const fiber = yield* runStar(load, wait)(canvas, state, Stream.fromQueue(changes)).pipe(
      Stream.runForEach((r) => Queue.offer(reports, r)),
      Effect.forkChild
    )
    const got: Array<StarReport> = []
    for (let i = 0; i < until; i++) got.push(yield* Queue.take(reports))
    yield* after(changes)
    yield* Fiber.interrupt(fiber)
    return got
  })

describe("RenderStar", () => {
  it.effect("starts the scene, reports its time and taps, passes on each change, and disposes of it when the canvas goes", () =>
    Effect.gen(function*() {
      const scene = fakeScene("starts")
      const reports = yield* run(scene.load, 3, (changes) =>
        Effect.gen(function*() {
          yield* Queue.offer(changes, { ...state, mode: "open" })
          yield* Effect.yieldNow
          yield* Effect.yieldNow
        }))
      assert.deepStrictEqual(reports, [{ _tag: "Time", time: 12.5 }, { _tag: "DoubleTap" }, { _tag: "Status", status: "Running" }])
      assert.deepStrictEqual(scene.log, ["start opening", "update open", "dispose"])
    }))

  it.effect("waits before loading three.js", () =>
    Effect.gen(function*() {
      const scene = fakeScene("starts")
      let loads = 0
      const load = () => {
        loads++
        return scene.load()
      }
      const ready = yield* Deferred.make<void>()
      const reports = yield* Queue.unbounded<StarReport>()
      const fiber = yield* runStar(load, () => Deferred.await(ready))(canvas, state, Stream.never).pipe(
        Stream.runForEach((r) => Queue.offer(reports, r)),
        Effect.forkChild
      )
      yield* Effect.yieldNow
      assert.strictEqual(loads, 0)
      yield* Deferred.succeed(ready, undefined)
      yield* Queue.take(reports)
      assert.strictEqual(loads, 1)
      yield* Fiber.interrupt(fiber)
    }))

  it.effect("reports a browser without WebGL", () =>
    Effect.gen(function*() {
      const scene = fakeScene("throws")
      assert.deepStrictEqual(yield* run(scene.load, 1), [{ _tag: "Status", status: "NoWebGL" }])
      assert.deepStrictEqual(scene.log, [])
    }))

  it.effect("reports a scene that can't be loaded", () =>
    Effect.gen(function*() {
      assert.deepStrictEqual(yield* run(() => Promise.reject(new Error("offline")), 1), [{ _tag: "Status", status: "LoadFailed" }])
    }))

  it.effect("reports a WebGL context lost while drawing, but not the one it lets go", () =>
    Effect.gen(function*() {
      const scene = fakeScene("starts")
      const reports: Array<StarReport> = []
      const fiber = yield* runStar(scene.load, now)(canvas, state, Stream.never).pipe(
        Stream.runForEach((r) => Effect.sync(() => reports.push(r))),
        Effect.forkChild
      )
      yield* Effect.yieldNow
      yield* Effect.promise(() => Promise.resolve())
      yield* Effect.yieldNow
      canvas.dispatchEvent(new Event("webglcontextlost"))
      yield* Effect.yieldNow
      assert.deepStrictEqual(reports.map((r) => r._tag === "Status" ? r.status : r._tag === "Time" ? r.time : r._tag), [12.5, "DoubleTap", "Running", "NoWebGL"])
      yield* Fiber.interrupt(fiber)
      canvas.dispatchEvent(new Event("webglcontextlost"))
      assert.strictEqual(reports.length, 4)
    }))
})
