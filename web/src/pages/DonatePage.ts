// Donate (/donate): donations support building the site, through Simply
// Curious's Ko-fi page (Matt, 2026-12-26; test site first). Linked from the
// contribute page.
import "./DiscoveryEngine.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { AppRoute } from "#routes"

export const DONATE_TITLE = "Support Simply Curious"
export const KOFI_URL = "https://ko-fi.com/simplycurious"

export const DonatePage = Html.component({
  name: "DonatePage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(DONATE_TITLE)],
  view: (h) =>
    h.div.class("page discovery donate").children(
      h.h1(DONATE_TITLE),
      h.p.class("lede").children("Simply Curious is free to use, and it’s built by the people who use it. Donations help keep it running and growing."),
      h.p("A gift pays for things like hosting, the tools we build with, and time spent on new features. Any amount helps."),
      h.p.children(
        h.a.class("button").attr("href", KOFI_URL).attr("target", "_blank").attr("rel", "noopener").children("Donate on Ko-fi")
      ),
      h.p.class("muted").children("Ko-fi takes the payment; Simply Curious never sees your card details."),
      h.p.class("path-next").children(
        "Rather give your time? ",
        h.a.attr("href", AppRoute.Contribute.href()).children("Help build the site →")
      )
    )
})
