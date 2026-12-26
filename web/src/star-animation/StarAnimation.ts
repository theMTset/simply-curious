// The opening animation: Qian's and Kun's lines fold into two tetrahedra
// that join as the star tetrahedron (domain/hexagramStar.ts), drawn in
// Three.js by starScene.ts, which the RenderStar mount loads in its own chunk.
//
// Two variants:
// - "opening", Home's first screen: the title, tagline and purpose line over
//   the animation, which already plays behind them. The whole screen is one
//   button, "Enter the animation": the camera moves forward through the
//   words, which blur and fade, and the animation fills the screen, with
//   small controls (play/pause, a timeline, reset view, solid faces, and
//   drag to turn it; a tap resets the view, a double tap toggles the solid
//   faces, and a gestures card says so) and a close button (Escape too),
//   which plays the move backwards. Focus goes to the controls, and back to
//   the opening on close.
// - "inline", the I Ching page: the same shape and controls in a frame,
//   held still on the two hexagrams.
//
// Until three.js has loaded (after the first paint), and wherever it can't
// draw, a still of the first frame stands in: an SVG drawn from the same
// pose and framing, so the swap doesn't show. With reduced motion nothing
// plays on its own and the move is a plain crossfade; play is one press away.
//
// The timeline runs from the two hexagrams to the Star of David; playing,
// it goes forward and then back again, over and over (the scrubber's thumb
// runs back with it).
import "./StarAnimation.css"
import { Effect, Schema, Stream } from "effect"
import { Command, Component, Mount, UiSchema } from "effect/ui"
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html"
import { hero } from "#domain/about"
import { stableViewportHeight } from "#domain/canvasSize"
import {
  describeTime,
  DURATION,
  FAR_DISTANCE,
  FRAME,
  NEAR_DISTANCE,
  poseAt,
  POSTER_TIME,
  project,
  type Segment
} from "#domain/hexagramStar"
import { RenderStar, StarStatus } from "./RenderStar.ts"
import type { StarState } from "./starScene.ts"
import { VisibleTop } from "#components/visibleTop"

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

export const DESCRIPTION =
  "The six solid lines of Qian, heaven, and the six broken lines of Kun, earth, fold into two tetrahedra, which turn, move together and join as a star tetrahedron, then settle into the Star of David and play back to the start."

const Variant = Schema.Literals(["opening", "inline"])
type Variant = typeof Variant.Type

// How far the opening has scrolled away, 0 to 1, as `--opening-scroll` on
// the stage, so the animation behind the words fades as they leave. Only
// the style changes: no message, no render.
export const scrolledAway = (scrollY: number, viewportHeight: number): number =>
  Math.min(1, Math.max(0, scrollY / Math.max(1, viewportHeight * 0.66)))

// "Tap here" (Matt, 2026-12-24): the stage stays put while the words scroll
// up over it, so once the bottom of the words has passed above the shape's
// centre, a "Tap here" like the Möbius rings' shows there; scrolled back
// until the words reach the centre again, it goes. It's only a cue: a tap
// there is a tap on the opening's button, so it also goes before the
// opening's foot (the Scroll link, the last of the button underneath it)
// reaches the label. All in viewport pixels, measured: `centre` is the
// shape's (the stage's media, which keeps the held height on phones),
// `textBottom` the words' bottom edge, `halfLabel` half the label's height,
// `scrollTop` the top of the Scroll link.
export interface TapHereGeometry {
  readonly centre: number
  readonly textBottom: number
  readonly halfLabel: number
  readonly scrollTop: number
}
export const showsTapHere = ({ centre, halfLabel, scrollTop, textBottom }: TapHereGeometry): boolean =>
  textBottom < centre && centre + halfLabel <= scrollTop

// Reads the geometry from the opening, or null where a part is missing.
// The words' bottom is their layout box's (from the opening's top), not
// their drawn one: entered, they're scaled up as they dissolve, and the
// answer must hold for when the animation closes (a rotation while it's
// open changes it, and nothing scrolls on the way out).
type Box = Pick<Element, "getBoundingClientRect">
export interface TapHereParts {
  readonly media: Box
  readonly label: Box
  readonly words: Pick<HTMLElement, "offsetTop" | "offsetHeight"> & { readonly offsetParent: Box | null }
  readonly scroll: Box
}
export const measureTapHere = ({ label, media, scroll, words }: TapHereParts): TapHereGeometry | null => {
  if (!words.offsetParent) return null
  const m = media.getBoundingClientRect()
  return {
    centre: m.top + m.height / 2,
    textBottom: words.offsetParent.getBoundingClientRect().top + words.offsetTop + words.offsetHeight,
    halfLabel: label.getBoundingClientRect().height / 2,
    scrollTop: scroll.getBoundingClientRect().top
  }
}

const tapHereParts = (stage: HTMLElement): TapHereParts | null => {
  const opening = stage.parentElement
  const media = stage.querySelector(".star-media")
  const label = opening?.querySelector(".opening-tap span")
  const words = opening?.querySelector<HTMLElement>(".opening-words")
  const scroll = opening?.querySelector(".opening-scroll")
  return media && label && words && scroll ? { media, label, words, scroll } : null
}

export const FadeOnScroll = Mount.makeStream(
  "star/FadeOnScroll",
  {},
  (node: HTMLElement) =>
    typeof window === "undefined" ? Stream.never : Stream.callback<never>(() =>
      Effect.acquireRelease(
        Effect.sync(() => {
          let frame: number | null = null
          let tapShown = false
          const apply = () => {
            frame = null
            // Measured while entered too (the label is hidden then), so a
            // resize or rotation while it's open leaves it right for the
            // close, which doesn't scroll. Read before any write, so the
            // frame's layout is read as it is, never forced again.
            const parts = tapHereParts(node)
            const geometry = parts && measureTapHere(parts)
            const shown = geometry !== null && showsTapHere(geometry)
            node.style.setProperty("--opening-scroll", scrolledAway(window.scrollY, stableViewportHeight()).toFixed(3))
            if (shown !== tapShown) {
              tapShown = shown
              node.toggleAttribute("data-tap-here", shown)
            }
          }
          const onScroll = () => {
            if (frame === null) frame = requestAnimationFrame(apply)
          }
          apply()
          window.addEventListener("scroll", onScroll, { passive: true })
          window.addEventListener("resize", onScroll, { passive: true })
          return () => {
            if (frame !== null) cancelAnimationFrame(frame)
            window.removeEventListener("scroll", onScroll)
            window.removeEventListener("resize", onScroll)
          }
        }),
        (stop) => Effect.sync(stop)
      )
    )
)

export const StarAnimationMessage = UiSchema.TaggedEnum({
  ClickedEnter: {},
  ClickedClose: {},
  PressedEscape: {},
  ClickedPlay: {},
  ClickedResetView: {},
  ClickedSolid: {},
  // Full screen: a tap on the shape (reset the view), a double tap (solid
  // faces), as the scene reports them.
  TappedShape: {},
  DoubleTappedShape: {},
  ClickedHelp: {},
  DismissedHelp: {},
  // The card's X: put away, and focus goes to "?", not lost with the card.
  ClickedCloseHelp: {},
  CheckedHelpSeen: { seen: Schema.Boolean },
  MovedScrubber: { time: Schema.Number },
  ReportedTime: { time: Schema.Number },
  ReportedScene: { status: StarStatus },
  ChangedReducedMotion: { reduced: Schema.Boolean },
  CompletedFocus: {}
})
type Message = typeof StarAnimationMessage.Type

export const StarAnimationModel = Schema.Struct({
  // The opening only: whether the animation fills the screen.
  open: Schema.Boolean,
  playing: Schema.Boolean,
  // The tetrahedra's faces filled, or lines only (the default).
  solid: Schema.Boolean,
  // Counts "Reset view" presses (and taps): the scene eases the shape back
  // to its starting angle on each.
  resetView: Schema.Int,
  // Full screen: the gestures card, shown on entering until it's dismissed
  // once in the session (`helpSeen`, and sessionStorage).
  helpOpen: Schema.Boolean,
  helpSeen: Schema.Boolean,
  // Where the timeline is, as the scene last reported it (for the scrubber).
  time: Schema.Number,
  // The last scrub, which the scene jumps to when `seekId` changes.
  seekTime: Schema.Number,
  seekId: Schema.Int,
  reduced: Schema.Boolean,
  scene: Schema.Literals(["Loading", "Running", "NoWebGL", "LoadFailed"])
})
export type StarAnimationModel = typeof StarAnimationModel.Type

// Focus: into the controls on entering, back to the opening on close.
const EnterButton = Html.ref("StarAnimation.enter", "button")
const PlayButton = Html.ref("StarAnimation.play", "button")
const CloseButton = Html.ref("StarAnimation.close", "button")
const HelpButton = Html.ref("StarAnimation.help", "button")
const focused = () => StarAnimationMessage.CompletedFocus()

// The gestures card shows each time the animation is entered, until it's
// dismissed once in the session (as the Möbius rings' card does).
export const HELP_SEEN_KEY = "sc-star-help-seen"
const storage = (): Storage | null => {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage
  } catch {
    return null
  }
}
export const CheckHelpSeen = Command.make(
  "star/CheckHelpSeen",
  {},
  () => Effect.sync(() => StarAnimationMessage.CheckedHelpSeen({ seen: storage()?.getItem(HELP_SEEN_KEY) === "1" }))
)
export const RememberHelpSeen = Command.make(
  "star/RememberHelpSeen",
  {},
  () =>
    Effect.sync(() => {
      try {
        storage()?.setItem(HELP_SEEN_KEY, "1")
      } catch {
        // Storage full or blocked: the card shows again next time.
      }
      return Component.noop
    })
)

// The finger (or mouse) commands, full screen.
export const GESTURES_TOUCH = ["Drag to turn", "Tap to reset the view", "Double-tap for solid faces", "Play, scrub and more below"]
export const GESTURES_MOUSE = ["Drag to turn", "Click to reset the view", "Double-click for solid faces", "Play, scrub and more below"]
// For screen readers, on the full-screen canvas.
export const GESTURES_SPOKEN =
  "Drag to turn the shape; tap or click it to reset the view; double-tap or double-click it to show or hide the solid faces. With the shape focused, arrow keys turn it."

export const argsOf = (variant: Variant, model: StarAnimationModel): StarState => ({
  mode: variant === "inline" ? "inline" : model.open ? "open" : "opening",
  playing: model.playing,
  solid: model.solid,
  resetView: model.resetView,
  helpOpen: model.helpOpen,
  seekTime: model.seekTime,
  seekId: model.seekId,
  reduced: model.reduced
})

// The still: the pose at POSTER_TIME, projected as the camera sees it, in
// the frame's units (see `project`). Decorative: the canvas carries the
// description.
export const StarStill = <M>(h: Html.H<M>, distance: number) => {
  const pose = poseAt(POSTER_TIME)
  // Round caps, with the ends set in by the radius, as the scene's rods.
  const line = (cls: string) => (s: Segment, i: number) => {
    const [ax, ay] = project(s.a, distance, pose.zoom)
    const [bx, by] = project(s.b, distance, pose.zoom)
    const k = (pose.zoom * NEAR_DISTANCE) / (distance - (s.a[2] + s.b[2]) / 2)
    const l = Math.hypot(bx - ax, by - ay)
    const inset = l > 0 ? Math.min(pose.radius * k, l / 2) / l : 0
    const [x1, y1] = [ax + (bx - ax) * inset, ay + (by - ay) * inset]
    const [x2, y2] = [bx - (bx - ax) * inset, by - (by - ay) * inset]
    return h.line.key(`${cls}${i}`).class(cls).attrs({
      x1: x1.toFixed(4),
      y1: y1.toFixed(4),
      x2: x2.toFixed(4),
      y2: y2.toFixed(4),
      "stroke-width": (pose.radius * 2 * k).toFixed(4)
    })
  }
  return h.svg.class("star-still").attrs({
    viewBox: `${-FRAME.halfWidth} ${-FRAME.halfHeight} ${2 * FRAME.halfWidth} ${2 * FRAME.halfHeight}`,
    preserveAspectRatio: "xMidYMid meet",
    "aria-hidden": "true"
  }).children(pose.qian.map(line("qian")), pose.kun.map(line("kun")))
}

// ---- Icons: one stroked set, 24px grid, as the header's (the 64-hexagram
// animation on the I Ching page uses them too) ----
export const Icon = <M>(h: Html.H<M>, ...paths: ReadonlyArray<string>) =>
  h.svg.class("star-icon").attrs({
    viewBox: "0 0 24 24",
    width: "20",
    height: "20",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.5",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true"
  }).children(paths.map((d, i) => h.path.key(String(i)).attr("d", d)))
export const PLAY = "M8 5.5v13l10.5-6.5z"
export const PAUSE = ["M8.5 5.5v13", "M15.5 5.5v13"] as const
// The Möbius rings' Reset view and "?" icons.
export const RESET = ["M4 12a8 8 0 1 0 2.34-5.66", "M4 4.5v4h4", "M12 10v4", "M10 12h4"] as const
export const HELP = ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9.6 9.3a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.5", "M12 16.8v.2"] as const
export const CLOSE = ["M6 6l12 12", "M18 6L6 18"] as const
// A tetrahedron: its outline, then the near edge; pressed, its faces fill.
const SOLID = ["M12 3.5L3.5 17.5 12 20.5l8.5-3z", "M12 3.5v17"] as const

const Controls = (h: Html.H<Message>, id: string, model: StarAnimationModel) =>
  h.div.class("star-controls").attrs({ role: "group", "aria-label": "Animation controls" }).children(
    h.button.class("star-button").ref(PlayButton).attrs({ type: "button", "aria-label": model.playing ? "Pause" : "Play" })
      .on("click", StarAnimationMessage.ClickedPlay())
      .children(model.playing ? Icon(h, ...PAUSE) : Icon(h, PLAY)),
    h.input.class("star-scrub").attrs({
      type: "range",
      id: `${id}-timeline`,
      min: "0",
      max: String(DURATION),
      step: "0.1",
      "aria-label": "Timeline",
      "aria-valuetext": describeTime(model.time)
    }).value(model.time.toFixed(1)).on("input", ({ value }) => StarAnimationMessage.MovedScrubber({ time: Number(value) })),
    h.button.class("star-button").attrs({ type: "button", "aria-label": "Reset view", title: "Reset view" })
      .on("click", StarAnimationMessage.ClickedResetView()).children(Icon(h, ...RESET)),
    h.button.class("star-button star-solid").attrs({
      type: "button",
      "aria-label": "Solid faces",
      title: "Solid faces",
      "aria-pressed": model.solid ? "true" : "false"
    }).on("click", StarAnimationMessage.ClickedSolid()).children(Icon(h, ...SOLID))
  )

const fallbackNote = (scene: StarAnimationModel["scene"]) =>
  scene === "NoWebGL"
    ? "This device can't draw the 3D animation smoothly, so its first frame is shown."
    : scene === "LoadFailed"
    ? "The 3D animation couldn't be loaded. Check your connection, then reload the page."
    : null

export const StarAnimation = Html.component({
  name: "StarAnimation",
  // `id` prefixes the element ids, so two instances never share one.
  props: Schema.Struct({ variant: Variant, id: Schema.String }),
  model: StarAnimationModel,
  message: StarAnimationMessage
}).make({
  init: ($) => ({
    open: false,
    // Behind the opening it plays; on a page it holds still on the hexagrams.
    playing: $.props.variant === "opening",
    // Solid faces start on (Matt, 2026-12-24); the button turns them off.
    solid: true,
    resetView: 0,
    helpOpen: false,
    helpSeen: false,
    time: POSTER_TIME,
    seekTime: POSTER_TIME,
    seekId: 0,
    reduced: false,
    scene: "Loading"
  }),
  update: ($, message: Message) => {
    const opening = $.props.variant === "opening"
    // Leaving full screen also turns the shape back to its starting angle
    // (Matt's punch list), so the opening never stays the way it was left.
    const close = () =>
      $.model.open
        ? $.evolve({ open: false, playing: !$.model.reduced, helpOpen: false, resetView: $.model.resetView + 1 })
          .run(HtmlCommand.focus(EnterButton, focused))
        : $.model
    const dismissHelp = () =>
      $.model.helpOpen ? $.evolve({ helpOpen: false, helpSeen: true }).run(RememberHelpSeen.make()) : $.model
    const resetView = () => $.evolve({ resetView: $.model.resetView + 1 })
    const toggleSolid = () => $.evolve({ solid: !$.model.solid })
    return StarAnimationMessage.match(message, {
      // Focus goes to the controls, or to Close where the scene can't draw.
      // The gestures card comes up with it, unless dismissed this session
      // (or the scene can't draw, so there's nothing to touch).
      ClickedEnter: () => {
        if (!opening || $.model.open) return $.model
        const fallback = $.model.scene === "NoWebGL" || $.model.scene === "LoadFailed"
        const help = !fallback && !$.model.helpSeen
        return $.evolve({ open: true, helpOpen: help }).run(
          ...(help ? [CheckHelpSeen.make()] : []),
          HtmlCommand.focus(fallback ? CloseButton : PlayButton, focused)
        )
      },
      ClickedClose: close,
      // Escape puts the gestures card away first, then closes.
      PressedEscape: () => $.model.helpOpen ? dismissHelp() : close(),
      ClickedPlay: () => $.evolve({ playing: !$.model.playing }),
      ClickedResetView: resetView,
      ClickedSolid: toggleSolid,
      TappedShape: () => $.model.open ? resetView() : $.model,
      DoubleTappedShape: () => $.model.open ? toggleSolid() : $.model,
      ClickedHelp: () => $.evolve({ helpOpen: true }),
      DismissedHelp: dismissHelp,
      ClickedCloseHelp: () =>
        $.model.open
          ? $.evolve({ helpOpen: false, helpSeen: true }).run(
            ...($.model.helpOpen ? [RememberHelpSeen.make()] : []),
            HtmlCommand.focus(HelpButton, focused)
          )
          : $.model,
      CheckedHelpSeen: ({ seen }) => seen ? $.evolve({ helpOpen: false, helpSeen: true }) : $.model,
      // Scrubbing pauses, and the scene jumps to the new time.
      MovedScrubber: ({ time }) =>
        $.evolve({ playing: false, time, seekTime: time, seekId: $.model.seekId + 1 }),
      ReportedTime: ({ time }) => $.evolve({ time }),
      ReportedScene: ({ status }) => $.evolve({ scene: status }),
      // Reduced motion: nothing plays on its own.
      ChangedReducedMotion: ({ reduced }) =>
        $.evolve({
          reduced,
          playing: reduced ? false : $.model.playing || (opening && !$.model.open)
        }),
      CompletedFocus: () => $.model
    })
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.onMediaQuery(REDUCED_MOTION, (reduced) => StarAnimationMessage.ChangedReducedMotion({ reduced })),
    HtmlSubscription.keySequences(
      model.open ? [{ key: "Escape", message: StarAnimationMessage.PressedEscape(), whileTyping: true }] : []
    )
  ],
  view: (h, model) => {
    const id = h.props.id
    const opening = h.props.variant === "opening"
    const drawn = model.scene === "Loading" || model.scene === "Running"
    const interactive = !opening || model.open
    const note = fallbackNote(model.scene)
    const media = h.div.class("star-media").attr("data-scene", model.scene).children(
      StarStill(h, opening ? FAR_DISTANCE : NEAR_DISTANCE),
      drawn &&
        h.canvas.key("canvas").class("star-canvas").attrs({
          role: "img",
          "aria-label": DESCRIPTION,
          tabindex: interactive ? "0" : undefined,
          "aria-describedby": opening && model.open ? `${id}-gestures` : undefined
        }).onMount(
          RenderStar(argsOf(h.props.variant, model)).pipe(
            Mount.map((r) =>
              r._tag === "Status"
                ? StarAnimationMessage.ReportedScene({ status: r.status })
                : r._tag === "Time"
                ? StarAnimationMessage.ReportedTime({ time: r.time })
                : r._tag === "Tap"
                ? StarAnimationMessage.TappedShape()
                : StarAnimationMessage.DoubleTappedShape()
            )
          )
        )
    )

    if (!opening) {
      return h.figure.class("star-inline").attrs({ id, "data-star-anchor": "" }).children(
        h.div.class("star-frame").children(media),
        drawn ? Controls(h, id, model) : h.p.class("star-note").attr("role", "status").children(note ?? ""),
        h.figcaption.class("star-caption").children(
          "From the hexagrams Qian and Kun to the star tetrahedron and the Star of David. Press play, scrub the timeline, or drag the shape to turn it."
        )
      )
    }

    // The gestures card, as the Möbius rings' (same look and behaviour).
    const helpCard = h.div.key("help").class("star-help").attrs({ role: "note", "aria-label": "Gestures" }).children(
      h.ul.class("star-help-touch").children(GESTURES_TOUCH.map((g) => h.li.key(g).children(g))),
      h.ul.class("star-help-mouse").children(GESTURES_MOUSE.map((g) => h.li.key(g).children(g))),
      h.button.class("star-button star-help-close").attrs({ type: "button", "aria-label": "Close the tips" })
        // A press on the X isn't the press anywhere that would take the card
        // (and the X, with focus in it) away first: its click does, and
        // sends focus to "?".
        .on("pointerdown", StarAnimationMessage.CompletedFocus())
        .on("click", StarAnimationMessage.ClickedCloseHelp()).children(Icon(h, ...CLOSE))
    )

    return h.section.class("opening").attrs({
      id,
      "aria-labelledby": `${id}-title`,
      "data-star-anchor": "",
      "data-open": model.open ? "" : undefined
    }).children(
      // The stage: behind the words until entered, then over the page.
      // A press anywhere puts the gestures card away (the first gesture
      // too).
      h.div.class("opening-stage").attrs(
        model.open
          ? { role: "dialog", "aria-modal": "true", "aria-label": "The animation" }
          : { "aria-hidden": "true" }
      ).on("pointerdown", () => model.helpOpen ? StarAnimationMessage.DismissedHelp() : StarAnimationMessage.CompletedFocus())
        .onMount(FadeOnScroll()).children(
          media,
          model.open && drawn && h.p.key("gestures").class("visually-hidden").attr("id", `${id}-gestures`).children(GESTURES_SPOKEN),
          model.open && h.div.key("corner").class("star-corner").onMount(VisibleTop()).children(
            drawn && h.button.key("help").class("star-button").ref(HelpButton).attrs({ type: "button", "aria-label": "Show the gestures", title: "Gestures" })
              .on("click", StarAnimationMessage.ClickedHelp()).children(Icon(h, ...HELP)),
            h.button.key("close").class("star-button star-close").ref(CloseButton).attrs({ type: "button", "aria-label": "Close the animation" })
              .on("click", StarAnimationMessage.ClickedClose()).children(Icon(h, ...CLOSE))
          ),
          model.open && (drawn ? Controls(h, id, model) : h.p.key("note").class("star-note").attr("role", "status").children(note ?? "")),
          model.open && drawn && model.helpOpen && helpCard
        ),
      // "Tap here" on the shape's centre, once the words have scrolled
      // above it (FadeOnScroll sets `data-tap-here` on the stage). Fixed
      // over the stage, not in it, so it doesn't fade with the animation.
      // Decorative: the opening's button underneath is the control.
      h.p.class("opening-tap").attr("aria-hidden", "true").children(h.span.children("Tap here")),
      h.div.class("opening-words").children(
        h.h1.class("opening-title").id(`${id}-title`).children("Simply Curious"),
        h.p.class("opening-tagline").children(hero.tagline),
        // The one line that says what the site is (Matt, 2026-12-16).
        h.p.class("opening-purpose").children(hero.purpose)
      ),
      // The whole screen is the control.
      h.button.class("opening-enter").ref(EnterButton).attrs({ type: "button", "aria-label": "Enter the animation" })
        .on("click", StarAnimationMessage.ClickedEnter()),
      h.a.class("opening-scroll").attr("href", "#message").children(
        h.span.children("Scroll"),
        h.svg.attrs({ viewBox: "0 0 10 6", width: "10", height: "6", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })
          .children(h.path.attr("d", "M1 1l4 4 4-4"))
      )
    )
  }
})

