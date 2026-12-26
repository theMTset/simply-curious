import { describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { PlayVideo } from "./PlayVideo.ts"
import { START_LABEL, VideoPage } from "./VideoPage.ts"

const start = HtmlLocator.role("button", { name: START_LABEL })
const take = Locator.className("video-take")

describe("VideoPage", () => {
  it.effect("waits on a dark screen with the canvas host, its two canvases and one Start button", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(VideoPage, {})
      s.expectMount(PlayVideo({ take: 0 }))
        .expect(take).toHaveAttribute("data-status", "Ready")
        .expect(start).toExist()
        .expect(Locator.className("video-stage")).toExist()
        .expect(Locator.tag("canvas")).toHaveCount(2)
        .expect(Locator.className("video-opening")).toExist()
        .expect(Locator.className("video-scenes")).toExist()
        // The title is there, for the end of the take; none of the script's words are.
        .expect(HtmlLocator.role("heading", { name: "Simply Curious", level: 1 })).toExist()
        .expect(Locator.text("Life is an Experiment. Let's test it.")).toBeAbsent()
    }))

  it.effect("plays a take on Start, with no control on screen, and holds at the end", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(VideoPage, {})
      s.expectMount(PlayVideo({ take: 0 }))
        .click(start)
        .expectMount(PlayVideo({ take: 1 }))
        .expect(take).toHaveAttribute("data-status", "Playing")
        .expect(start).toBeAbsent()
        .mounted(PlayVideo, { _tag: "Ended", take: 1 })
        .expect(take).toHaveAttribute("data-status", "Ended")
        .expect(start).toBeAbsent()
    }))

  it.effect("starts with Space, restarts with R or a press once it has ended", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(VideoPage, {})
      s.expectMount(PlayVideo({ take: 0 }))
        .fireDocument("keydown", { key: " " })
        .expectMount(PlayVideo({ take: 1 }))
        // Space mid-take does nothing; R plays it from the top.
        .fireDocument("keydown", { key: " " })
        .expect(take).toHaveAttribute("data-status", "Playing")
        .fireDocument("keydown", { key: "r" })
        .expectMount(PlayVideo({ take: 2 }))
        // The replaced take's end is ignored.
        .mounted(PlayVideo, { _tag: "Ended", take: 1 })
        .expect(take).toHaveAttribute("data-status", "Playing")
        .mounted(PlayVideo, { _tag: "Ended", take: 2 })
        .expect(take).toHaveAttribute("data-status", "Ended")
        .click(take)
        .expectMount(PlayVideo({ take: 3 }))
        .expect(take).toHaveAttribute("data-status", "Playing")
    }))

  it.effect("says so where the browser can't draw it", () =>
    Effect.gen(function*() {
      const s = yield* HtmlScene.make(VideoPage, {})
      s.expectMount(PlayVideo({ take: 0 }))
        .mounted(PlayVideo, { _tag: "Failed" })
        .expect(take).toHaveAttribute("data-status", "Failed")
        .expect(Locator.text("This browser can't draw the animation (it needs WebGL).")).toExist()
    }))
})
