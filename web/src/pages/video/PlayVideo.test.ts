import { assert, describe, it } from "@effect/vitest"
import { Effect, Fiber, Queue, Stream } from "effect"
import { runVideo, type VideoModule, type VideoReport } from "./PlayVideo.ts"

// A stage with the two canvases and the title, enough for the mount.
const stage = (complete = true) => {
  const attributes: Record<string, string> = {}
  const node = {
    querySelector: (selector: string) => (complete || selector !== ".video-title" ? { selector } : null),
    setAttribute: (name: string, value: string) => {
      attributes[name] = value
    }
  }
  return { node: node as unknown as HTMLElement, attributes }
}

// A take that records what the mount asks of it; `end` ends the take.
const fakeVideo = (starts = true) => {
  const log: Array<string> = []
  let end = () => {}
  const module: VideoModule = {
    startVideo: (_, onEnd) => {
      if (!starts) throw new Error("Error creating WebGL context.")
      end = onEnd
      log.push("start")
      return { play: () => log.push("play"), dispose: () => log.push("dispose") }
    }
  }
  return { log, load: () => Promise.resolve(module), end: () => end() }
}

const run = (
  load: () => Promise<VideoModule>,
  node: HTMLElement,
  take: number,
  act: (changes: Queue.Queue<{ take: number }>) => Effect.Effect<void>,
  until: number
) =>
  Effect.gen(function*() {
    const changes = yield* Queue.unbounded<{ take: number }>()
    const reports = yield* Queue.unbounded<VideoReport>()
    const fiber = yield* runVideo(load)(node, { take }, Stream.fromQueue(changes)).pipe(
      Stream.runForEach((r) => Queue.offer(reports, r)),
      Effect.forkChild
    )
    yield* Effect.yieldNow
    yield* Effect.promise(() => new Promise((r) => setTimeout(r, 0)))
    yield* act(changes)
    const got: Array<VideoReport> = []
    for (let i = 0; i < until; i++) got.push(yield* Queue.take(reports))
    yield* Fiber.interrupt(fiber)
    return got
  })

describe("PlayVideo", () => {
  it.effect("waits at take 0, plays each new take from the top, reports its end, and lets everything go with the page", () =>
    Effect.gen(function*() {
      const video = fakeVideo()
      const { attributes, node } = stage()
      const reports = yield* run(video.load, node, 0, (changes) =>
        Effect.gen(function*() {
          yield* Queue.offer(changes, { take: 0 })
          yield* Queue.offer(changes, { take: 1 })
          yield* Effect.yieldNow
          yield* Effect.yieldNow
          video.end()
        }), 1)
      assert.deepStrictEqual(reports, [{ _tag: "Ended", take: 1 }])
      assert.deepStrictEqual(video.log, ["start", "play", "dispose"])
      assert.strictEqual(attributes["data-ready"], "")
    }))

  it.effect("reports a failure where WebGL is missing or the stage is incomplete", () =>
    Effect.gen(function*() {
      const noGl = yield* run(fakeVideo(false).load, stage().node, 0, () => Effect.void, 1)
      assert.deepStrictEqual(noGl, [{ _tag: "Failed" }])
      const missing = fakeVideo()
      const incomplete = yield* run(missing.load, stage(false).node, 0, () => Effect.void, 1)
      assert.deepStrictEqual(incomplete, [{ _tag: "Failed" }])
      assert.deepStrictEqual(missing.log, [])
    }))
})
