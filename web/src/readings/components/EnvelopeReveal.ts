import type { Html } from "effect/ui/html"

// What the envelope picture, shown at each step, says to assistive technology.
export const ENVELOPE_ALT = "A sealed envelope. The statement inside stays hidden until your reading is done."

// A finished reading's item, shown coming out of its envelope. The
// animation is optional (`animate`), and reduced motion always skips it
// (Home.css). `delay` staggers a list of reveals, in seconds. The envelope
// is decorative; the item's name is ordinary text.
export const EnvelopeReveal = <Msg>(
  h: Html.H<Msg>,
  args: { readonly thing: string; readonly animate: boolean; readonly delay?: number }
) =>
  h.div
    .class(args.animate ? "envelope-reveal is-animated" : "envelope-reveal")
    .style({ "--reveal-delay": `${args.delay ?? 0}s` })
    .children(
      // The envelope's back and open flap, behind the letter...
      h.svg.class("envelope-back").attrs({ viewBox: "0 0 120 64", "aria-hidden": "true" }).children(
        h.polygon.attrs({ points: "4,14 60,0 116,14 116,62 4,62" })
      ),
      h.p.class("reveal-thing envelope-letter").children(args.thing),
      // ...and its front pocket over the letter's lower edge.
      h.svg.class("envelope-front").attrs({ viewBox: "0 0 120 64", "aria-hidden": "true" }).children(
        h.polygon.attrs({ points: "4,14 60,40 116,14 116,62 4,62" }),
        h.polyline.attrs({ points: "4,62 60,30 116,62", fill: "none" })
      )
    )
