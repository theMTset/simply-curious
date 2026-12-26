// The picture at the top of an article. It stays out of the page until the
// file has loaded, so a picture that isn't there yet (or a failed load)
// shows nothing, never a broken image. It only sets an attribute: no
// message, no render.
import { Effect, Stream } from "effect"
import { Mount } from "effect/ui"
import type { Html } from "effect/ui/html"

export const RevealLoaded = Mount.makeStream(
  "opinion/RevealLoaded",
  {},
  (figure: HTMLElement) =>
    typeof window === "undefined" ? Stream.never : Stream.callback<never>(() =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const image = figure.querySelector("img")
          if (image === null) return () => {}
          const apply = () => figure.toggleAttribute("data-loaded", image.complete && image.naturalWidth > 0)
          image.addEventListener("load", apply)
          image.addEventListener("error", apply)
          apply()
          return () => {
            image.removeEventListener("load", apply)
            image.removeEventListener("error", apply)
          }
        }),
        (stop) => Effect.sync(stop)
      )
    )
)

export const OpinionPicture = <M>(h: Html.H<M>, picture: { readonly src: string; readonly alt: string }) =>
  h.figure.key(picture.src).class("opinion-picture").onMount(RevealLoaded()).children(
    h.img.attrs({ src: picture.src, alt: picture.alt, decoding: "async" })
  )
