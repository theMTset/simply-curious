// The Twisted Polygon Rings, from
// reference/blind-test-landing/public/mobius.html (deleted in phase 6; see git
// history): a ring whose faces join into one as it twists.
//
// On a page (Home, the Möbius featured page) the ring is display only: it
// spins slowly, takes no drag, pinch or wheel, so the page scrolls past it,
// and says "Tap here" in its middle. The whole ring is one button. Pressed,
// the ring fills the screen (the opening animation's transition language:
// one curve, the camera moving in, a plain crossfade with reduced motion),
// where it can be turned by hand, split with a double tap, and changed with
// a bar of controls; the number of faces sits in its middle. Matt,
// 2026-12-18 (briefs/mobius-home-brief.md).
//
// The Model holds every choice; the RenderRings mount hands them to the
// Three.js scene, which loads in its own chunk. Without WebGL the canvas
// gives way to a note, and the controls and the count still work.
import "./MobiusRings.css"
import { Effect, Option, Queue, Schema, Stream } from "effect"
import { Command, Component, Mount, UiSchema } from "effect/ui"
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html"
import {
  choosePreset,
  chooseSides,
  describeRings,
  faceCount,
  faceCountText,
  initialRings,
  irrationalDegrees,
  isPresetChosen,
  isSideChosen,
  presets,
  readout,
  Rings,
  setTwist,
  sideChoices,
  twistRange
} from "#domain/mobius"
import {
  browserDocument,
  enterFullscreen,
  type FullscreenTarget,
  fullscreenSupported,
  isFullscreen,
  leaveFullscreen
} from "./fullscreen.ts"
import type { RingsEvent, RingsHandle, RingsHost, RingsState } from "./ringsScene.ts"
import { SidesScroll } from "./sidesScroll.ts"
import { VisibleTop } from "#components/visibleTop"

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

// What the scene draws: the Model's choices in the old page's terms.
export const RingsArgs = Schema.Struct({
  n: Schema.Int,
  k: Schema.Int,
  circle: Schema.Boolean,
  deg: Schema.Number,
  golden: Schema.Number,
  cut: Schema.Boolean,
  autoRotate: Schema.Boolean,
  reduceMotion: Schema.Boolean,
  resetView: Schema.Int,
  interactive: Schema.Boolean,
  paused: Schema.Boolean
})

// How the scene is doing: drawing, or why it can't.
export const RingsStatus = Schema.Literals(["Running", "NoWebGL", "LoadFailed"])
export type RingsStatus = typeof RingsStatus.Type

// What the mount reports: how the scene is doing, or a double tap on the ring.
export type RingsReport =
  | { readonly _tag: "Status"; readonly status: RingsStatus }
  | { readonly _tag: "DoubleTap" }

export interface RingsModule {
  readonly startRings: (
    canvas: HTMLCanvasElement,
    state: RingsState,
    host: RingsHost,
    report: (event: RingsEvent) => void
  ) => RingsHandle
  readonly browserHost: RingsHost
}

// Waits until the node is within about a screen of the viewport, so a ring
// far down a page (Home's) loads three.js only when the reader nears it.
export const whenNear = (node: Element): Effect.Effect<void> =>
  typeof IntersectionObserver === "undefined"
    ? Effect.void
    : Effect.callback<void>((resume) => {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect()
          resume(Effect.void)
        }
      }, { rootMargin: "100% 0px" })
      observer.observe(node)
      return Effect.sync(() => observer.disconnect())
    })

const statusReport = (status: RingsStatus): RingsReport => ({ _tag: "Status", status })

// The mount's body, apart from where the scene comes from and when it may
// load, so a test can hand it fakes. Once the canvas is near the screen it
// loads the scene, starts it on the canvas, passes on each change of args,
// and disposes of it when the canvas goes.
export const runRings = (
  load: () => Promise<RingsModule>,
  near: (canvas: HTMLCanvasElement) => Effect.Effect<void> = () => Effect.void
) =>
(
  canvas: HTMLCanvasElement,
  args: RingsState,
  changes: Stream.Stream<RingsState>
): Stream.Stream<RingsReport> =>
  Stream.callback<RingsReport>(Effect.fnUntraced(function*(queue) {
    // A mount's changes start with its newest args, so a scene that starts
    // late still catches up with what changed meanwhile.
    yield* near(canvas)
    const loaded = yield* Effect.tryPromise(load).pipe(Effect.option)
    if (Option.isNone(loaded)) {
      Queue.offerUnsafe(queue, statusReport("LoadFailed"))
      return
    }
    const { browserHost, startRings } = loaded.value
    const rings = yield* Effect.acquireRelease(
      Effect.sync(() => {
        try {
          return startRings(canvas, args, browserHost, () => Queue.offerUnsafe(queue, { _tag: "DoubleTap" }))
        } catch {
          return null
        }
      }),
      (rings) => Effect.sync(() => rings?.dispose())
    )
    if (rings === null) {
      Queue.offerUnsafe(queue, statusReport("NoWebGL"))
      return
    }
    // A context lost later (a GPU reset, the browser reclaiming it) leaves a
    // blank canvas: show the note instead. Released before the scene, whose
    // dispose loses the context on purpose.
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const onLost = () => Queue.offerUnsafe(queue, statusReport("NoWebGL"))
        canvas.addEventListener("webglcontextlost", onLost)
        return onLost
      }),
      (onLost) => Effect.sync(() => canvas.removeEventListener("webglcontextlost", onLost))
    )
    yield* Stream.runForEach(changes, (state) => Effect.sync(() => rings.update(state))).pipe(Effect.forkScoped)
    Queue.offerUnsafe(queue, statusReport("Running"))
  }))

export const RenderRings = Mount.makeStream(
  "mobius/RenderRings",
  { args: RingsArgs },
  runRings(() => import("./ringsScene.ts"), whenNear)
)

const SceneStatus = Schema.Literals(["Loading", "Running", "NoWebGL", "LoadFailed"])
type SceneStatus = typeof SceneStatus.Type

// Inline (on the page), Open (full screen), or Closing (full screen, fading
// back to the page).
const View = Schema.Literals(["Inline", "Open", "Closing"])

export const MobiusRingsModel = Schema.Struct({
  rings: Rings,
  autoRotate: Schema.Boolean,
  reduceMotion: Schema.Boolean,
  resetView: Schema.Int,
  view: View,
  // Tells a stale close's wait apart, after a quick reopen.
  closeRun: Schema.Int,
  // The gestures card, shown each time the view opens until it's dismissed
  // (for the session: `helpSeen`, and sessionStorage).
  helpOpen: Schema.Boolean,
  helpSeen: Schema.Boolean,
  // The inline scene, and the full-screen one.
  scene: SceneStatus,
  fullScene: SceneStatus,
  // The browser's own full screen (the Fullscreen API) holds the view, and
  // whether the browser offers it at all (for the "Full screen" button).
  fullscreen: Schema.Boolean,
  canFullscreen: Schema.Boolean
})
type Model = typeof MobiusRingsModel.Type

export const argsOf = (model: Model, where: "Inline" | "Full"): RingsState => ({
  n: model.rings.sides,
  k: model.rings.steps,
  circle: model.rings.circle,
  deg: model.rings.degrees,
  golden: irrationalDegrees(model.rings.irrational),
  cut: model.rings.cut,
  autoRotate: model.autoRotate,
  reduceMotion: model.reduceMotion,
  resetView: model.resetView,
  interactive: where === "Full" && model.view === "Open",
  // The inline ring rests while the full-screen one covers it.
  paused: where === "Inline" && model.view === "Open"
})

const Side = Schema.Union([Schema.Int, Schema.Literal("∞")])

const sideChip = (h: Html.H<Message>, rings: typeof Rings.Type, side: number | "∞") =>
  h.button.key(String(side)).class("mobius-chip").attrs({
    type: "button",
    "aria-pressed": isSideChosen(rings, side) ? "true" : "false",
    ...(side === "∞" ? { "aria-label": "Infinite: a circle" } : {})
  }).on("click", MobiusRingsMessage.ClickedSides({ side })).children(String(side))

// A pointer's way along the Sides row (SidesScroll). Keyboard and screen
// readers already reach every number, so it's hidden from them.
const moreArrow = (h: Html.H<Message>, step: -1 | 1) =>
  h.button.key(step < 0 ? "back" : "on").class(`mobius-more is-${step < 0 ? "back" : "on"}`).attrs({
    type: "button",
    tabindex: "-1",
    "aria-hidden": "true",
    "data-step": String(step),
    title: step < 0 ? "Fewer sides" : "More sides"
  }).children(Icon(h, step < 0 ? "M14.5 6l-6 6 6 6" : "M9.5 6l6 6-6 6"))
const PresetSchema = Schema.Union([Schema.Literals(["Tiny", "Golden"]), Schema.Literals([0, 90, 120, 180])])

export const MobiusRingsMessage = UiSchema.TaggedEnum({
  ClickedOpen: {},
  ClickedClose: {},
  PressedEscape: {},
  CompletedClose: { run: Schema.Int },
  ClickedSides: { side: Side },
  ClickedPreset: { preset: PresetSchema },
  MovedTwist: { value: Schema.Int },
  ClickedSplit: {},
  DoubleTappedRing: {},
  ClickedAutoRotate: {},
  ClickedResetView: {},
  ClickedHelp: {},
  DismissedHelp: {},
  CheckedHelpSeen: { seen: Schema.Boolean },
  ChangedReducedMotion: { reduced: Schema.Boolean },
  ReportedRings: { status: RingsStatus },
  ReportedFullRings: { status: RingsStatus },
  CompletedFocus: {},
  // Opened by a tap: focus is in, so the view is drawn; now ask the browser.
  CompletedOpenFocus: {},
  ClickedFullscreen: {},
  CompletedFullscreen: { entered: Schema.Boolean, supported: Schema.Boolean },
  ChangedFullscreen: {},
  CheckedFullscreen: { active: Schema.Boolean, supported: Schema.Boolean },
  CompletedExitFullscreen: {}
})
type Message = typeof MobiusRingsMessage.Type

// What the parent hears: the view started closing (the /mobius-animation
// link then lands on the featured page).
export const MobiusRingsEvents = UiSchema.TaggedEnum({ Closed: {} })

// How long the full screen takes to fade back to the page: --dur-fade, or
// --dur-crossfade with reduced motion (styles.css).
export const CLOSE_MS = 600
export const CLOSE_REDUCED_MS = 400

export const WaitForClose = Command.make(
  "mobius/WaitForClose",
  { args: { run: Schema.Int, ms: Schema.Int } },
  ({ ms, run }) => Effect.sleep(ms).pipe(Effect.as(MobiusRingsMessage.CompletedClose({ run })))
)

// The gestures card shows each time the view opens, until it's dismissed
// once in the session.
export const HELP_SEEN_KEY = "sc-mobius-help-seen"
const storage = (): Storage | null => {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage
  } catch {
    return null
  }
}
export const CheckHelpSeen = Command.make(
  "mobius/CheckHelpSeen",
  {},
  () => Effect.sync(() => MobiusRingsMessage.CheckedHelpSeen({ seen: storage()?.getItem(HELP_SEEN_KEY) === "1" }))
)
export const RememberHelpSeen = Command.make(
  "mobius/RememberHelpSeen",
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

// The browser's full screen, on the view's own container (its id: see
// `fullId`). Asked for only from a tap (it needs the user's activation), once
// the view is drawn; refused or missing, the CSS full screen stays.
export const fullId = (id: string) => `${id}-full`
export const RequestFullscreen = Command.make(
  "mobius/RequestFullscreen",
  { args: { id: Schema.String } },
  ({ id }) =>
    Effect.promise(async () => {
      const doc = browserDocument()
      const target = typeof document === "undefined" ? null : document.getElementById(fullId(id))
      const entered = await enterFullscreen(target as FullscreenTarget | null, doc)
      return MobiusRingsMessage.CompletedFullscreen({ entered, supported: fullscreenSupported(doc) })
    })
)
export const ExitFullscreen = Command.make(
  "mobius/ExitFullscreen",
  {},
  () => Effect.promise(() => leaveFullscreen(browserDocument())).pipe(Effect.as(MobiusRingsMessage.CompletedExitFullscreen()))
)
export const CheckFullscreen = Command.make(
  "mobius/CheckFullscreen",
  {},
  () =>
    Effect.sync(() => {
      const doc = browserDocument()
      return MobiusRingsMessage.CheckedFullscreen({ active: isFullscreen(doc), supported: fullscreenSupported(doc) })
    })
)

// Focus: into the full screen (its close button) on opening, back to the
// ring on the page on closing.
const OpenButton = Html.ref("MobiusRings.open", "button")
const CloseButton = Html.ref("MobiusRings.close", "button")
const focused = () => MobiusRingsMessage.CompletedFocus()

// ---- Icons: one stroked set, 24px grid, as the star animation's ----
const Icon = <M>(h: Html.H<M>, ...paths: ReadonlyArray<string>) =>
  h.svg.class("mobius-icon").attrs({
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
const SPIN = ["M20 12a8 8 0 1 1-2.34-5.66", "M20 4.5v4h-4"] as const
const CLOSE = ["M6 6l12 12", "M18 6L6 18"] as const
const RESET = ["M4 12a8 8 0 1 0 2.34-5.66", "M4 4.5v4h4", "M12 10v4", "M10 12h4"] as const
const EXPAND = ["M4 9V4h5", "M20 9V4h-5", "M4 15v5h5", "M20 15v5h-5"] as const
const HELP = ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9.6 9.3a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.5", "M12 16.8v.2"] as const

// The circle's twist presets (Limit, None, Quarter, Third, Half, Golden):
// hidden for now, as their extra row grew the bar and moved the ring (Matt,
// 2026-12-23: what they do is a later discussion). The slider still twists
// the circle. Set to true to bring them back.
export const SHOW_PRESETS: boolean = false

export const GESTURES_TOUCH = ["Drag to turn", "Pinch to zoom", "Two fingers to move", "Double-tap to split or rejoin"]
export const GESTURES_MOUSE = ["Drag to turn", "Scroll to zoom", "Right-drag to move", "Double-click to split or rejoin"]
// For screen readers, on the full-screen ring.
export const GESTURES_SPOKEN =
  "Drag to turn the ring, pinch or scroll to zoom, two fingers or right-drag to move it, double-tap or double-click to split or rejoin it. With the ring focused, arrow keys turn it and + and − zoom."

export const MobiusRings = Html.component({
  name: "MobiusRings",
  // `id` prefixes the element ids, so two instances never share one.
  // `opensFull` starts in the full-screen view (the /mobius-animation link):
  // the CSS one, as nothing was tapped yet, with a button for the browser's.
  props: Schema.Struct({ id: Schema.String, opensFull: Schema.optional(Schema.Boolean) }),
  model: MobiusRingsModel,
  message: MobiusRingsMessage,
  events: MobiusRingsEvents
}).make({
  init: ($) => {
    const model: Model = {
      rings: initialRings,
      autoRotate: true,
      reduceMotion: false,
      resetView: 0,
      view: "Inline",
      closeRun: 0,
      helpOpen: false,
      helpSeen: false,
      scene: "Loading",
      fullScene: "Loading",
      fullscreen: false,
      canFullscreen: false
    }
    return $.props.opensFull === true
      ? $.set({ ...model, view: "Open", helpOpen: true }).run(
        CheckHelpSeen.make(),
        CheckFullscreen.make(),
        HtmlCommand.focus(CloseButton, focused)
      )
      : $.set(model)
  },
  update: ($, message: Message) => {
    const change = (f: (rings: Rings) => Rings) => $.evolve({ rings: f($.model.rings) })
    const split = () => $.model.rings.circle ? $.model : change((rings) => ({ ...rings, cut: !rings.cut }))
    const dismissHelp = () =>
      $.model.helpOpen ? $.evolve({ helpOpen: false, helpSeen: true }).run(RememberHelpSeen.make()) : $.model
    // Every way out ends here: the X, Escape, and the browser's full screen
    // ending (Escape or Back there). It leaves that too, if it's still on.
    const close = (leave: boolean = $.model.fullscreen) => {
      if ($.model.view !== "Open") return $.model
      const run = $.model.closeRun + 1
      return $.evolve({ view: "Closing", helpOpen: false, closeRun: run, fullscreen: false }).run(
        WaitForClose.make({ run, ms: $.model.reduceMotion ? CLOSE_REDUCED_MS : CLOSE_MS }),
        HtmlCommand.focus(OpenButton, focused),
        ...(leave ? [ExitFullscreen.make()] : [])
      ).emit(MobiusRingsEvents.Closed())
    }
    return MobiusRingsMessage.match(message, {
      ClickedOpen: () =>
        $.model.view === "Open"
          ? $.model
          : $.evolve({ view: "Open", helpOpen: !$.model.helpSeen }).run(
            ...($.model.helpSeen ? [] : [CheckHelpSeen.make()]),
            HtmlCommand.focus(CloseButton, () => MobiusRingsMessage.CompletedOpenFocus())
          ),
      ClickedClose: () => close(),
      // Escape closes the gestures card first, then the full screen.
      PressedEscape: () => $.model.helpOpen ? dismissHelp() : close(),
      CompletedClose: ({ run }) =>
        run === $.model.closeRun && $.model.view === "Closing" ? $.evolve({ view: "Inline", fullScene: "Loading" }) : $.model,
      ClickedSides: ({ side }) => change((rings) => chooseSides(rings, side)),
      ClickedPreset: ({ preset }) => change((rings) => choosePreset(rings, preset)),
      MovedTwist: ({ value }) => change((rings) => setTwist(rings, value)),
      ClickedSplit: split,
      DoubleTappedRing: () => $.model.view === "Open" ? split() : $.model,
      ClickedAutoRotate: () => $.evolve({ autoRotate: !$.model.autoRotate }),
      ClickedResetView: () => $.evolve({ resetView: $.model.resetView + 1 }),
      ClickedHelp: () => $.evolve({ helpOpen: true }),
      DismissedHelp: dismissHelp,
      CheckedHelpSeen: ({ seen }) => seen ? $.evolve({ helpOpen: false, helpSeen: true }) : $.model,
      // Reduced motion: no spin; the reader can still turn it on.
      ChangedReducedMotion: ({ reduced }) =>
        $.evolve({ reduceMotion: reduced, autoRotate: reduced ? false : $.model.autoRotate }),
      ReportedRings: ({ status }) => $.evolve({ scene: status }),
      ReportedFullRings: ({ status }) => $.evolve({ fullScene: status }),
      CompletedFocus: () => $.model,
      CompletedOpenFocus: () => $.model.view === "Open" ? $.run(RequestFullscreen.make({ id: $.props.id })) : $.model,
      ClickedFullscreen: () => $.model.view === "Open" ? $.run(RequestFullscreen.make({ id: $.props.id })) : $.model,
      // Closed before the browser answered: leave its full screen again.
      CompletedFullscreen: ({ entered, supported }) =>
        $.model.view === "Open"
          // Focus back in: the "Full screen" button, if pressed, is gone.
          ? entered
            ? $.evolve({ fullscreen: true, canFullscreen: supported }).run(HtmlCommand.focus(CloseButton, focused))
            : $.evolve({ fullscreen: false, canFullscreen: supported })
          : entered
          ? $.evolve({ canFullscreen: supported }).run(ExitFullscreen.make())
          : $.evolve({ canFullscreen: supported }),
      ChangedFullscreen: () => $.run(CheckFullscreen.make()),
      // Leaving the browser's full screen takes focus away: back on the ring.
      CompletedExitFullscreen: () => $.model.view === "Open" ? $.model : $.run(HtmlCommand.focus(OpenButton, focused)),
      CheckedFullscreen: ({ active, supported }) =>
        active
          ? $.evolve({ fullscreen: $.model.view === "Open", canFullscreen: supported })
          : $.model.fullscreen
          ? close(false)
          : $.evolve({ canFullscreen: supported })
    })
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.onMediaQuery(REDUCED_MOTION, (reduced) => MobiusRingsMessage.ChangedReducedMotion({ reduced })),
    HtmlSubscription.keySequences(
      model.view === "Open" ? [{ key: "Escape", message: MobiusRingsMessage.PressedEscape(), whileTyping: true }] : []
    ),
    // The browser's full screen ending (Escape, Back, the browser's own
    // controls) closes the view.
    ...(model.view === "Open"
      ? ["fullscreenchange", "webkitfullscreenchange"].map((event) =>
        HtmlSubscription.onCustomEvent(event, () => MobiusRingsMessage.ChangedFullscreen())
      )
      : [])
  ],
  view: (h, model) => {
    const id = h.props.id
    const { rings } = model
    const description = describeRings(rings)
    const fallback = (scene: SceneStatus) =>
      scene === "NoWebGL"
        ? "This browser can't draw the 3D ring here."
        : "The 3D ring couldn't be loaded. Check your connection, then reload the page."
    const drawn = (scene: SceneStatus) => scene === "Loading" || scene === "Running"
    const count = faceCount(rings)
    const countText = faceCountText(rings)
    const range = twistRange(rings)
    const report = (to: (status: RingsStatus) => Message) => (r: RingsReport): Message =>
      r._tag === "Status" ? to(r.status) : MobiusRingsMessage.DoubleTappedRing()

    const inline = h.div.class("mobius-stage").children(
      drawn(model.scene)
        ? h.canvas.key("canvas").class("mobius-canvas").attrs({ role: "img", "aria-label": description }).onMount(
          RenderRings(argsOf(model, "Inline")).pipe(Mount.map(report((status) => MobiusRingsMessage.ReportedRings({ status }))))
        ).children(description)
        : h.p.key("fallback").class("mobius-fallback").attr("role", "note").children(
          fallback(model.scene),
          h.span.class("visually-hidden").children(` ${description}`)
        ),
      h.p.class("mobius-tap").attr("aria-hidden", "true").children(h.span.children("Tap here")),
      // The whole ring is the control.
      h.button.class("mobius-open").ref(OpenButton).attrs({
        type: "button",
        "aria-label": "Open the Möbius rings full screen",
        "aria-haspopup": "dialog"
      }).on("click", MobiusRingsMessage.ClickedOpen())
    )

    const helpCard = h.div.key("help").class("mobius-help").attrs({ role: "note", "aria-label": "Gestures" }).children(
      h.ul.class("mobius-help-touch").children(GESTURES_TOUCH.map((g) => h.li.key(g).children(g))),
      h.ul.class("mobius-help-mouse").children(GESTURES_MOUSE.map((g) => h.li.key(g).children(g))),
      h.button.class("mobius-button mobius-help-close").attrs({ type: "button", "aria-label": "Close the tips" })
        .on("click", MobiusRingsMessage.DismissedHelp()).children(Icon(h, ...CLOSE))
    )

    const bar = h.div.class("mobius-bar").attrs({ role: "group", "aria-label": "Ring controls" }).children(
      // The numbers scroll, with arrows and a fade where there's more; ∞
      // stands outside them, always in sight.
      h.div.class("mobius-bar-row mobius-sides-row").children(
        h.span.class("mobius-bar-label").attr("id", `${id}-sides`).children("Sides", h.small("2–12")),
        h.div.class("mobius-side-choices").attrs({ role: "group", "aria-labelledby": `${id}-sides` }).children(
          h.div.class("mobius-sides-frame").onMount(SidesScroll()).children(
            moreArrow(h, -1),
            h.div.class("mobius-sides").children(sideChoices.filter((side) => side !== "∞").map((side) => sideChip(h, rings, side))),
            moreArrow(h, 1)
          ),
          sideChip(h, rings, "∞")
        )
      ),
      h.div.class("mobius-bar-row").children(
        h.label.class("mobius-bar-label").attr("for", `${id}-twist`).children("Twist"),
        h.input.class("mobius-twist").attrs({
          type: "range",
          id: `${id}-twist`,
          min: String(range.min),
          max: String(range.max),
          step: "1",
          "aria-valuetext": readout(rings).twistLabel
        }).value(String(range.value)).on("input", ({ value }) => MobiusRingsMessage.MovedTwist({ value: Math.round(Number(value)) }))
      ),
      SHOW_PRESETS && rings.circle &&
        h.div.key("presets").class("mobius-bar-row mobius-presets").attrs({ role: "group", "aria-label": "Twist presets" }).children(
          presets.map(({ label, name, preset }) =>
            h.button.key(String(preset)).class("mobius-chip").attrs({
              type: "button",
              "aria-label": name,
              "aria-pressed": isPresetChosen(rings, preset) ? "true" : "false"
            }).on("click", MobiusRingsMessage.ClickedPreset({ preset })).children(label)
          )
        ),
      h.div.class("mobius-bar-row mobius-actions").children(
        // The circle can't split: its place stays, so the buttons beside it
        // don't move.
        rings.circle
          ? h.span.key("split-space").class("mobius-split-space").attr("aria-hidden", "true")
          : h.button.key("split").class("mobius-split").attrs({ type: "button", "aria-pressed": rings.cut ? "true" : "false" })
            .on("click", MobiusRingsMessage.ClickedSplit()).children(rings.cut ? "Rejoin" : "Split"),
        h.button.key("spin").class("mobius-button").attrs({ type: "button", "aria-label": "Spin", "aria-pressed": model.autoRotate ? "true" : "false" })
          .on("click", MobiusRingsMessage.ClickedAutoRotate()).children(Icon(h, ...SPIN)),
        h.button.key("reset").class("mobius-button").attrs({ type: "button", "aria-label": "Reset view" })
          .on("click", MobiusRingsMessage.ClickedResetView()).children(Icon(h, ...RESET)),
        h.button.key("help").class("mobius-button").attrs({ type: "button", "aria-label": "Show the gestures" })
          .on("click", MobiusRingsMessage.ClickedHelp()).children(Icon(h, ...HELP))
      )
    )

    const full = model.view !== "Inline" &&
      // Closing, it fades out of the way: no longer a dialog, nor reachable.
      h.div.key("full").class("mobius-full").attrs(
        model.view === "Closing"
          ? { id: fullId(id), "data-closing": "", "aria-hidden": "true", inert: "" }
          : { id: fullId(id), role: "dialog", "aria-modal": "true", "aria-label": "The Möbius rings" }
      ).onMount(VisibleTop()).on("pointerdown", () => model.helpOpen ? MobiusRingsMessage.DismissedHelp() : MobiusRingsMessage.CompletedFocus()).children(
        h.div.class("mobius-full-stage").children(
          drawn(model.fullScene)
            ? h.canvas.key("canvas").class("mobius-canvas").attrs({
              tabindex: "0",
              role: "img",
              "aria-label": description,
              "aria-describedby": `${id}-gestures`
            }).onMount(
              RenderRings(argsOf(model, "Full")).pipe(Mount.map(report((status) => MobiusRingsMessage.ReportedFullRings({ status }))))
            ).children(description)
            : h.p.key("fallback").class("mobius-fallback").attr("role", "note").children(fallback(model.fullScene)),
          h.p.class("visually-hidden").attr("id", `${id}-gestures`).children(GESTURES_SPOKEN),
          // The count: "3 faces", then just the number, large and light. Keyed
          // by its text, so each change plays the fade again.
          h.p.key(countText).class("mobius-count").attr("aria-hidden", "true").children(
            h.span.class("mobius-count-num").children(String(count.count), h.span.class("mobius-count-word").children(count.word))
          ),
          h.p.class("visually-hidden").attrs({ role: "status", "aria-live": "polite" }).children(countText),
          h.button.key("close").class("mobius-button mobius-close").ref(CloseButton).attrs({
            type: "button",
            "aria-label": "Close the Möbius rings"
          }).on("click", MobiusRingsMessage.ClickedClose()).children(Icon(h, ...CLOSE)),
          // The browser's full screen, when the view opened without a tap
          // (the /mobius-animation link) or the browser said no to the tap.
          model.view === "Open" && model.canFullscreen && !model.fullscreen &&
            h.button.key("expand").class("mobius-button mobius-expand").attrs({
              type: "button",
              "aria-label": "Full screen"
            }).on("click", MobiusRingsMessage.ClickedFullscreen()).children(Icon(h, ...EXPAND)),
          model.helpOpen && helpCard
        ),
        bar
      )

    return h.div.class("mobius").attrs({ id, "data-view": model.view }).children(inline, full)
  }
})
