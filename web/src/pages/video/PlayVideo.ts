// The PlayVideo mount: loads the take's Three.js (videoScene.ts, with
// three.js and the opening's scene, in their own chunk), starts it on the
// stage's two canvases, plays the take from the top each time `take` goes
// up, says when a take has ended, and disposes of everything when the page
// goes (the animation loop stops and every Three.js resource is let go).
import { Effect, Option, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type { VideoHandle, VideoParts } from "./videoScene.ts"

// What the mount reports: a take played to its end (the title holds), or
// that the browser can't draw it.
export type VideoReport =
  | { readonly _tag: "Ended"; readonly take: number }
  | { readonly _tag: "Failed" }

export interface VideoModule {
  readonly startVideo: (parts: VideoParts, onEnd: () => void) => VideoHandle
}

const partsOf = (stage: HTMLElement): VideoParts | null => {
  const opening = stage.querySelector<HTMLCanvasElement>("canvas.video-opening")
  const scenes = stage.querySelector<HTMLCanvasElement>("canvas.video-scenes")
  const title = stage.querySelector<HTMLElement>(".video-title")
  return opening && scenes && title ? { opening, scenes, title } : null
}

// The mount's body, apart from where the scene comes from, so a test can
// hand it a fake. Take 0 waits on the plain dark screen.
export const runVideo = (load: () => Promise<VideoModule>) =>
(
  stage: HTMLElement,
  args: { readonly take: number },
  changes: Stream.Stream<{ readonly take: number }>
): Stream.Stream<VideoReport> =>
  Stream.callback<VideoReport>(Effect.fnUntraced(function*(queue) {
    const parts = partsOf(stage)
    const loaded = yield* Effect.tryPromise(load).pipe(Effect.option)
    if (parts === null || Option.isNone(loaded)) {
      Queue.offerUnsafe(queue, { _tag: "Failed" })
      return
    }
    let take = args.take
    const video = yield* Effect.acquireRelease(
      Effect.sync(() => {
        try {
          return loaded.value.startVideo(parts, () => Queue.offerUnsafe(queue, { _tag: "Ended", take }))
        } catch {
          return null
        }
      }),
      (video) => Effect.sync(() => video?.dispose())
    )
    if (video === null) {
      Queue.offerUnsafe(queue, { _tag: "Failed" })
      return
    }
    // For checking the page by hand: the scene is drawing.
    stage.setAttribute("data-ready", "")
    if (take > 0) video.play()
    yield* Stream.runForEach(changes, (next) =>
      Effect.sync(() => {
        if (next.take === take) return
        take = next.take
        if (take > 0) video.play()
      })).pipe(Effect.forkScoped)
  }))

export const PlayVideo = Mount.makeStream(
  "video/PlayVideo",
  { args: { take: Schema.Int } },
  runVideo(() => import("./videoScene.ts"))
)
