// A page used only for recording a video, about 54 seconds, on the I Ching
// and the star tetrahedron (Matt's "Opening animation video script", rev 14,
// "Animation brief for the site build"; test site only, going live not
// approved). At /video/i-ching-star, linked from nowhere: no menu, footer,
// featured list or page points to it, and search engines are asked not to
// index it.
//
// It fills the viewport with no site chrome and waits on a plain dark screen
// with one small Start button (or Space). Start plays the ten scenes of
// videoTimeline.ts as one take: the 64 hexagrams, one solid and one broken
// line close up, Qian and Kun, a tetrahedron's six edges, then the site's
// opening animation itself (the fold, the join, arrows for the balance, the
// Star of David, back and forth) and the Simply Curious title, which holds
// at the end. Pressing again (a click, Space) or R plays it from the top.
// The script's words are never drawn: voice or on-screen text isn't decided.
//
// With reduced motion it still plays: this page exists only to be filmed,
// and nothing starts until Start is pressed.
import "./VideoPage.css"
import { Schema } from "effect"
import { Head, Mount, UiSchema } from "effect/ui"
import { Html, HtmlHead, HtmlSubscription } from "effect/ui/html"
import { PlayVideo } from "./PlayVideo.ts"
import { VIDEO_LOOK } from "./videoLook.ts"

export const VIDEO_PATH = "/video/i-ching-star"
export const VIDEO_TITLE = "I Ching and the star tetrahedron (video)"
export const START_LABEL = "Start"

export const VideoStatus = Schema.Literals(["Ready", "Playing", "Ended", "Failed"])
export type VideoStatus = typeof VideoStatus.Type

export const VideoMessage = UiSchema.TaggedEnum({
  ClickedStart: {},
  ClickedStage: {},
  PressedSpace: {},
  PressedRestart: {},
  CompletedTake: { take: Schema.Int },
  FailedToDraw: {}
})

export const VideoPage = Html.component({
  name: "VideoPage",
  model: Schema.Struct({ status: VideoStatus, take: Schema.Int }),
  message: VideoMessage
}).make({
  init: () => ({ status: "Ready" as const, take: 0 }),
  update: ($, message) => {
    const start = () => $.evolve({ status: "Playing", take: (n) => n + 1 })
    const waiting = $.model.status === "Ready" || $.model.status === "Ended"
    return VideoMessage.match(message, {
      ClickedStart: () => (waiting ? start() : $.model),
      // A click anywhere once the title holds plays it again.
      ClickedStage: () => ($.model.status === "Ended" ? start() : $.model),
      PressedSpace: () => (waiting ? start() : $.model),
      PressedRestart: () => ($.model.status === "Failed" ? $.model : start()),
      // Only the take now playing ends it (not one replaced by a restart).
      CompletedTake: ({ take }) => (take === $.model.take && $.model.status === "Playing" ? $.evolve({ status: "Ended" }) : $.model),
      FailedToDraw: () => $.evolve({ status: "Failed" })
    })
  },
  subscriptions: () => [
    HtmlSubscription.keySequences([
      { key: " ", message: VideoMessage.PressedSpace() },
      { key: "r", message: VideoMessage.PressedRestart() },
      { key: "R", message: VideoMessage.PressedRestart() }
    ])
  ],
  head: () => [Head.title(VIDEO_TITLE), HtmlHead.meta({ name: "robots", content: "noindex, nofollow" })],
  view: (h, model) =>
    h.div.class("video-take").attr("data-status", model.status)
      .style({ "--video-bg": VIDEO_LOOK.background, "--video-title": VIDEO_LOOK.title }).on("click", VideoMessage.ClickedStage()).children(
      h.div.class("video-stage").onMount(
        PlayVideo({ take: model.take }).pipe(
          Mount.map((r) => r._tag === "Ended" ? VideoMessage.CompletedTake({ take: r.take }) : VideoMessage.FailedToDraw())
        )
      ).children(
        h.canvas.class("video-opening").attr("aria-hidden", "true"),
        h.canvas.class("video-scenes").attr("aria-hidden", "true"),
        h.h1.class("video-title").children("Simply Curious")
      ),
      model.status === "Ready" &&
        h.button.key("start").class("video-start").attrs({ type: "button", "aria-keyshortcuts": "Space" }).on(
          "click",
          VideoMessage.ClickedStart()
        ).children(START_LABEL),
      model.status === "Failed" &&
        h.p.key("failed").class("video-note").attr("role", "status").children(
          "This browser can't draw the animation (it needs WebGL)."
        )
    )
})
