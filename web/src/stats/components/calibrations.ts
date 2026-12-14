// What a page passes to the community calibrations histogram, and what it
// shows while the histogram's chunk loads.
import type { Html } from "effect/ui/html"

export const calibrationsKey = (item: { readonly kind: string; readonly ref: string } | null, title: string) =>
  item === null ? `none:${title}` : `${item.kind}:${item.ref}`

export const calibrationsFallback = <M>(h: Html.H<M>) => (result: { readonly _tag: string }) =>
  h.p.class("muted").attr("role", "status").children(
    result._tag === "Failure"
      ? "The community calibrations couldn't be loaded. Reload the page to try again."
      : "Loading community calibrations…"
  )
