// The Twisted Polygon Rings, from
// reference/blind-test-landing/public/mobius.html (deleted in phase 6; see git history): a ring whose faces join
// into one as it twists, with its controls, readout and story.
// The Model holds every choice; the RenderRings mount hands them to the
// Three.js scene, which loads in its own chunk. Without WebGL the canvas
// gives way to a note, and the readout and controls still work.
import "./MobiusRings.css"
import { Effect, Option, Queue, Schema, Stream } from "effect"
import { Command, Mount, UiSchema } from "effect/ui"
import { Html, HtmlSubscription } from "effect/ui/html"
import {
  choosePreset,
  chooseSides,
  describeRings,
  initialRings,
  irrationalDegrees,
  isPresetChosen,
  isSideChosen,
  type Preset,
  presets,
  readout,
  Rings,
  setTwist,
  sideChoices,
  stepChoices,
  story,
  twistRange
} from "#domain/mobius"
import type { RingsHandle, RingsHost, RingsState } from "./ringsScene.ts"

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
  resetView: Schema.Int
})

// How the scene is doing: drawing, or why it can't.
export const RingsStatus = Schema.Literals(["Running", "NoWebGL", "LoadFailed"])
export type RingsStatus = typeof RingsStatus.Type

export interface RingsModule {
  readonly startRings: (canvas: HTMLCanvasElement, state: RingsState, host: RingsHost) => RingsHandle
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
): Stream.Stream<RingsStatus> =>
  Stream.callback<RingsStatus>(Effect.fnUntraced(function*(queue) {
    // A mount's changes start with its newest args, so a scene that starts
    // late still catches up with what changed meanwhile.
    yield* near(canvas)
    const loaded = yield* Effect.tryPromise(load).pipe(Effect.option)
    if (Option.isNone(loaded)) {
      Queue.offerUnsafe(queue, "LoadFailed")
      return
    }
    const { browserHost, startRings } = loaded.value
    const rings = yield* Effect.acquireRelease(
      Effect.sync(() => {
        try {
          return startRings(canvas, args, browserHost)
        } catch {
          return null
        }
      }),
      (rings) => Effect.sync(() => rings?.dispose())
    )
    if (rings === null) {
      Queue.offerUnsafe(queue, "NoWebGL")
      return
    }
    // A context lost later (a GPU reset, the browser reclaiming it) leaves a
    // blank canvas: show the note instead. Released before the scene, whose
    // dispose loses the context on purpose.
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const onLost = () => Queue.offerUnsafe(queue, "NoWebGL")
        canvas.addEventListener("webglcontextlost", onLost)
        return onLost
      }),
      (onLost) => Effect.sync(() => canvas.removeEventListener("webglcontextlost", onLost))
    )
    yield* Stream.runForEach(changes, (state) => Effect.sync(() => rings.update(state))).pipe(Effect.forkScoped)
    Queue.offerUnsafe(queue, "Running")
  }))

export const RenderRings = Mount.makeStream(
  "mobius/RenderRings",
  { args: RingsArgs },
  runRings(() => import("./ringsScene.ts"), whenNear)
)

export const argsOf = (model: {
  readonly rings: Rings
  readonly autoRotate: boolean
  readonly reduceMotion: boolean
  readonly resetView: number
}): RingsState => ({
  n: model.rings.sides,
  k: model.rings.steps,
  circle: model.rings.circle,
  deg: model.rings.degrees,
  golden: irrationalDegrees(model.rings.irrational),
  cut: model.rings.cut,
  autoRotate: model.autoRotate,
  reduceMotion: model.reduceMotion,
  resetView: model.resetView
})

const Side = Schema.Union([Schema.Int, Schema.Literal("∞")])
const PresetSchema = Schema.Union([Schema.Literals(["Tiny", "Golden"]), Schema.Literals([0, 90, 120, 180])])

export const MobiusRingsMessage = UiSchema.TaggedEnum({
  ClickedSides: { side: Side },
  ClickedPreset: { preset: PresetSchema },
  MovedTwist: { value: Schema.Int },
  ChoseSteps: { steps: Schema.Int },
  ClickedCut: {},
  ClickedStory: {},
  ClickedAutoRotate: {},
  ClickedResetView: {},
  ClickedOptions: {},
  ChangedReducedMotion: { reduced: Schema.Boolean },
  CompletedWaitForStoryStep: { run: Schema.Int },
  ReportedRings: { status: RingsStatus }
})
type Message = typeof MobiusRingsMessage.Type

// Holds a story step on screen; `run` tells a stopped story's wait apart.
export const WaitForStoryStep = Command.make(
  "mobius/WaitForStoryStep",
  { args: { run: Schema.Int, ms: Schema.Int } },
  ({ ms, run }) => Effect.sleep(ms).pipe(Effect.as(MobiusRingsMessage.CompletedWaitForStoryStep({ run })))
)

const Model = Schema.Struct({
  rings: Rings,
  autoRotate: Schema.Boolean,
  reduceMotion: Schema.Boolean,
  // The story step on screen, or null when no story plays.
  storyStep: Schema.NullOr(Schema.Int),
  storyRun: Schema.Int,
  optionsOpen: Schema.Boolean,
  resetView: Schema.Int,
  scene: Schema.Literals(["Loading", "Running", "NoWebGL", "LoadFailed"])
})
type Model = typeof Model.Type

const stopped = (model: Model): Model =>
  model.storyStep === null ? model : { ...model, storyStep: null, storyRun: model.storyRun + 1 }

export const MobiusRings = Html.component({
  name: "MobiusRings",
  // Prefixes the element ids, so two instances never share one.
  props: Schema.Struct({ id: Schema.String }),
  model: Model,
  message: MobiusRingsMessage
}).make({
  init: () => ({
    rings: initialRings,
    autoRotate: true,
    reduceMotion: false,
    storyStep: null,
    storyRun: 0,
    optionsOpen: false,
    resetView: 0,
    scene: "Loading"
  }),
  update: ($, message: Message) => {
    // Changing the ring yourself stops the story.
    const change = (f: (rings: Rings) => Rings) => {
      const model = stopped($.model)
      return $.set({ ...model, rings: f(model.rings) })
    }
    const showStep = (model: Model, step: number) => {
      const next = story[step]!
      return $.set({ ...model, storyStep: step, rings: next.apply(model.rings) })
        .run(WaitForStoryStep.make({ run: model.storyRun, ms: next.ms }))
    }
    return MobiusRingsMessage.match(message, {
      ClickedSides: ({ side }) => change((rings) => chooseSides(rings, side)),
      ClickedPreset: ({ preset }) => change((rings) => choosePreset(rings, preset)),
      MovedTwist: ({ value }) => change((rings) => setTwist(rings, value)),
      ChoseSteps: ({ steps }) => change((rings) => setTwist(rings, steps)),
      ClickedCut: () => change((rings) => ({ ...rings, cut: !rings.cut })),
      // The story turns auto-rotate on, unless the reader prefers less motion.
      ClickedStory: () =>
        $.model.storyStep !== null
          ? $.set(stopped($.model))
          : showStep({
            ...$.model,
            storyRun: $.model.storyRun + 1,
            autoRotate: $.model.reduceMotion ? $.model.autoRotate : true
          }, 0),
      ClickedAutoRotate: () => $.evolve({ autoRotate: !$.model.autoRotate }),
      ClickedResetView: () => $.evolve({ resetView: $.model.resetView + 1 }),
      ClickedOptions: () => $.evolve({ optionsOpen: !$.model.optionsOpen }),
      // Reduced motion turns auto-rotate off; the reader can still turn it on.
      ChangedReducedMotion: ({ reduced }) =>
        $.evolve({ reduceMotion: reduced, autoRotate: reduced ? false : $.model.autoRotate }),
      CompletedWaitForStoryStep: ({ run }) => {
        if (run !== $.model.storyRun || $.model.storyStep === null) return $.model
        const step = $.model.storyStep + 1
        return step < story.length ? showStep($.model, step) : $.set(stopped($.model))
      },
      ReportedRings: ({ status }) => $.evolve({ scene: status })
    })
  },
  subscriptions: () => [
    HtmlSubscription.onMediaQuery(REDUCED_MOTION, (reduced) => MobiusRingsMessage.ChangedReducedMotion({ reduced }))
  ],
  view: (h, model) => {
    const id = h.props.id
    const { rings } = model
    const r = readout(rings)
    const range = twistRange(rings)
    const description = describeRings(rings)
    const caption = model.storyStep === null ? "" : story[model.storyStep]!.caption
    const fallback = model.scene === "NoWebGL"
      ? "This browser can't draw the 3D ring here. The readout and the notes below still follow every change."
      : "The 3D ring couldn't be loaded. Check your connection, then reload the page."
    const drawn = model.scene === "Loading" || model.scene === "Running"
    const presetButton = ({ label, preset }: { readonly preset: Preset; readonly label: string }) =>
      h.button.key(String(preset)).attrs({ type: "button", "aria-pressed": isPresetChosen(rings, preset) ? "true" : "false" })
        .on("click", MobiusRingsMessage.ClickedPreset({ preset }))
        .children(label)

    return h.div.class("mobius").attr("id", id).children(
      h.div.class("mobius-stage").children(
        drawn
          ? h.canvas.key("canvas").attrs({
            tabindex: "0",
            role: "img",
            "aria-label": description,
            "aria-describedby": `${id}-hint`
          }).onMount(
            RenderRings(argsOf(model)).pipe(Mount.map((status) => MobiusRingsMessage.ReportedRings({ status })))
          ).children(description)
          : h.p.key("fallback").class("mobius-fallback").attr("role", "note").children(
            fallback,
            h.span.class("visually-hidden").children(` ${description}`)
          ),
        h.div.class("mobius-read").attr("role", "status").children(
          h.p.class("mobius-big").children(r.headline),
          h.p.class("mobius-sub").children(r.detail)
        ),
        model.scene === "Loading" && h.p.class("mobius-loading").children("Loading the 3D ring…"),
        h.p.class("mobius-hint").attr("id", `${id}-hint`).children(
          drawn
            ? "Drag to rotate · pinch to zoom, or click the ring and scroll · two fingers or right-drag to move. With the ring focused, arrow keys turn it and + and − zoom."
            : ""
        ),
        h.p.class(caption === "" ? "mobius-cap" : "mobius-cap on").attr("aria-live", "polite").children(caption)
      ),
      h.div.class(model.optionsOpen ? "mobius-controls open" : "mobius-controls").children(
        h.button.class("mobius-toggle").attrs({
          type: "button",
          "aria-expanded": model.optionsOpen ? "true" : "false",
          "aria-controls": `${id}-options`
        }).on("click", MobiusRingsMessage.ClickedOptions()).children(
          h.span.children(r.summary),
          h.span.class("mobius-toggle-label").children("Options ", h.span.class("mobius-chev").attr("aria-hidden", "true").children("▲"))
        ),
        h.div.class("mobius-options").attr("id", `${id}-options`).children(
          h.div.attrs({ role: "group", "aria-labelledby": `${id}-sides` }).children(
            h.p.class("mobius-label").children(
              h.span.attr("id", `${id}-sides`).children("Sides of the cross-section"),
              h.b(r.sidesLabel)
            ),
            h.div.class("mobius-row").children(
              sideChoices.map((side) =>
                h.button.key(String(side)).attrs({
                  type: "button",
                  "aria-pressed": isSideChosen(rings, side) ? "true" : "false",
                  ...(side === "∞" ? { "aria-label": "Infinite: a circle" } : {})
                }).on("click", MobiusRingsMessage.ClickedSides({ side })).children(String(side))
              )
            )
          ),
          h.div.children(
            h.p.class("mobius-label").children(
              h.span.attr("id", `${id}-twist`).children("Twist before joining"),
              h.b(r.twistLabel)
            ),
            h.input.attrs({
              type: "range",
              min: String(range.min),
              max: String(range.max),
              step: "1",
              "aria-labelledby": `${id}-twist`,
              "aria-valuetext": r.twistLabel
            }).value(String(range.value)).on("input", ({ value }) => MobiusRingsMessage.MovedTwist({ value: Math.round(Number(value)) })),
            rings.circle
              ? h.div.class("mobius-row").attrs({ role: "group", "aria-label": "Twist presets" }).children(presets.map(presetButton))
              : h.select.attr("aria-label", "Twist in steps").on(
                "change",
                ({ value }) => MobiusRingsMessage.ChoseSteps({ steps: Number(value) })
              ).children(
                stepChoices(rings.sides).map((choice) =>
                  h.option.key(String(choice.steps)).attr("value", String(choice.steps))
                    .selected(choice.steps === rings.steps)
                    .children(choice.label)
                )
              )
          ),
          h.div.class("mobius-row").children(
            h.button.class("go").attr("type", "button").on("click", MobiusRingsMessage.ClickedStory())
              .children(model.storyStep === null ? "Play the story" : "Stop the story"),
            h.button.attrs({ type: "button", "aria-pressed": model.autoRotate ? "true" : "false" })
              .on("click", MobiusRingsMessage.ClickedAutoRotate()).children("Auto-rotate"),
            h.button.attr("type", "button").on("click", MobiusRingsMessage.ClickedResetView()).children("Reset view"),
            !rings.circle &&
              h.button.attr("type", "button").on("click", MobiusRingsMessage.ClickedCut()).children(rings.cut ? "Rejoin" : "Cut it")
          ),
          h.p.class("mobius-note").children(r.note)
        )
      )
    )
  }
})
