// "Make one yourself": a short looping animation of making a Möbius strip
// (Matt, 2026-12-18: "a really simple animation of someone cutting the strip
// out and then showing the twist ... and the connection", then where to cut
// it, without showing what that cut makes). Plain SVG moved by CSS
// keyframes (MobiusPage.css, `.mobius-make`): no script, no 3D library.
// The paper is marked as the printed templates are: a dashed line of −
// down the centre of one face, + (the same dashes, crossed) on the other.
// Scissors cut a strip from a sheet; the strip lifts and rests, one piece;
// then the whole strip takes a half twist along its length (Matt,
// 2026-12-23: one band, thin at the centre and wide at either end), its
// far end turning over to show the + face; the strip becomes the joined
// loop with tape on the join, − on the front lap and + on the back; the
// scissors start along the centre line; then it fades and starts again.
// With reduced motion nothing moves: the stylesheet's resting state is the
// last frame (loop, tape, marks, scissors at the start of the cut). The
// geometry of the loop and of the twisting strip is #domain/mobiusStrip.
// It pauses off screen and rests what can't be seen (stripPlayback.ts).
import type { Html } from "effect/ui/html"
import { centreRun, FLAT_STRIP, stripQuads, tapePath, twistSegments } from "#domain/mobiusStrip"
import { StripPlayback } from "./stripPlayback.ts"

export const STRIP_ANIMATION_LABEL =
  "Animation: scissors cut a strip out of a sheet of paper. The strip is marked down its middle with a dashed line of minus signs on one face and plus signs on the other. The whole strip gets a half twist along its length, so it is edge on in the middle and its two ends show opposite faces, and the ends are taped together into a loop, minus signs on one lap and plus signs on the other. Then the scissors start to cut along the dashed line down the middle of the loop."

export const STRIP_ANIMATION_CAPTION = "Cut, twist, join. Then try cutting along the dashed line."

// The sheet and the strip drawn on it, in the 400 × 168 viewBox (y from 36).
const SHEET = { x: 30, y: 44, width: 340, height: 152 }
const STRIP = { x: 50, y: 98, width: 300, height: 44 }

const twist = twistSegments()

const quads = stripQuads()
const tape = tapePath()
const cut = centreRun(-1.3, -0.75)

// Scissors pointing along +x, pivot at the origin.
const scissors = <M>(h: Html.H<M>, cls: string) =>
  h.g.class(`mobius-make-scissors ${cls}`).children(
    h.g.class("mobius-make-blades").children(
      h.path.class("mobius-make-blade mobius-make-blade-a").attr("d", "M-3 1.2L19 -2.2L19 -1.2L-3 -0.6Z"),
      h.path.class("mobius-make-blade mobius-make-blade-b").attr("d", "M-3 -1.2L19 2.2L19 1.2L-3 0.6Z")
    ),
    h.path.class("mobius-make-shank").attr("d", "M-3 -0.8L-7 -4M-3 0.8L-7 4"),
    h.circle.class("mobius-make-handle").attrs({ cx: "-10.5", cy: "-5.5", r: "4" }),
    h.circle.class("mobius-make-handle").attrs({ cx: "-10.5", cy: "5.5", r: "4" })
  )

const outline = `M${STRIP.x} ${STRIP.y}h${STRIP.width}v${STRIP.height}h${-STRIP.width}Z`

export const stripAnimation = <M>(h: Html.H<M>) =>
  h.figure.key("make-animation").class("mobius-make").onMount(StripPlayback()).children(
    h.svg.class("mobius-make-art").attrs({
      viewBox: "0 36 400 168",
      role: "img",
      "aria-label": STRIP_ANIMATION_LABEL
    }).children(
      // 1. The sheet, the strip's outline on it, and the cut going round it.
      h.g.class("mobius-make-sheet").children(
        h.rect.class("mobius-make-paper").attrs({
          x: `${SHEET.x}`,
          y: `${SHEET.y}`,
          width: `${SHEET.width}`,
          height: `${SHEET.height}`
        }),
        h.path.class("mobius-make-outline").attr("d", outline),
        h.path.class("mobius-make-mark").attr("d", twist.map((seg) => seg.dash).join("")),
        h.path.class("mobius-make-cut mobius-make-cut-sheet").attrs({ d: outline, pathLength: "1" })
      ),
      // 2. The strip, cut free: it lifts, rests, then twists along its
      // whole length. Faces first, then marks, then edges, so nothing of
      // one piece covers its neighbour's outline.
      h.g.class("mobius-make-flat").children(
        h.g.class("mobius-make-lift").children(
          h.g.class("mobius-make-twist-faces").children(
            twist.map((seg, i) =>
              h.g.key(`f${i}`).style(seg.vars).children(
                h.path.class("mobius-make-twist-face mobius-make-twist-a").style({ transformOrigin: seg.originA }).attr("d", seg.faceA),
                h.path.class("mobius-make-twist-face mobius-make-twist-b").style({ transformOrigin: seg.originB }).attr("d", seg.faceB)
              )
            )
          ),
          h.g.class("mobius-make-twist-marks").children(
            twist.map((seg, i) =>
              h.g.key(`m${i}`).style(seg.vars).children(
                h.path.class("mobius-make-mark").attr("d", seg.dash),
                h.path.class("mobius-make-mark mobius-make-twist-cross").style({ transformOrigin: seg.originMark }).attr("d", seg.cross)
              )
            )
          ),
          h.g.class("mobius-make-twist-edges").children(
            h.path.class("mobius-make-twist-edge").attr("d", `M${FLAT_STRIP.x} ${FLAT_STRIP.cy - FLAT_STRIP.halfWidth}V${FLAT_STRIP.cy + FLAT_STRIP.halfWidth}`),
            twist.map((seg, i) =>
              h.g.key(`e${i}`).style(seg.vars).children(
                h.path.class("mobius-make-twist-edge mobius-make-twist-a").style({ transformOrigin: seg.originA }).attr("d", seg.edgeA),
                h.path.class("mobius-make-twist-edge mobius-make-twist-b").style({ transformOrigin: seg.originB }).attr("d", seg.edgeB)
              )
            )
          )
        ),
        // A turning arrow over the far end while it twists.
        h.path.class("mobius-make-turn").attr("d", "M300 78a22 10 0 1 1 44 0m-5 -6l5 6l-7 3")
      ),
      scissors(h, "mobius-make-scissors-sheet"),
      // 3. The loop, joined, with tape over the join, − on one lap and +
      // on the other; then the start of a cut along its centre.
      h.g.class("mobius-make-loop").children(
        h.g.class("mobius-make-band").children(
          quads.flatMap((quad, i) => [
            h.path.key(`q${i}`).class(`mobius-make-face s${quad.shade}`).attr("d", quad.d),
            h.path.key(`e${i}`).class("mobius-make-edge").attr("d", quad.edges),
            h.path.key(`m${i}`).class("mobius-make-mark").attr("d", quad.face === "plus" ? quad.mark + quad.cross : quad.mark)
          ])
        ),
        h.path.class("mobius-make-tape").attr("d", tape),
        h.path.class("mobius-make-cut mobius-make-cut-loop").attrs({ d: cut.d, pathLength: "1" }),
        h.g.class("mobius-make-follow").style({
          "--from": `translate(${cut.from[0]}px, ${cut.from[1]}px) rotate(${cut.angle}deg)`,
          "--to": `translate(${cut.to[0]}px, ${cut.to[1]}px) rotate(${cut.angle}deg)`
        }).children(scissors(h, "mobius-make-scissors-loop"))
      )
    ),
    h.figcaption.class("mobius-make-caption").children(STRIP_ANIMATION_CAPTION)
  )

