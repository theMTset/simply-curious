// Currency Bypass: a coming soon page at /currency-bypass (Matt,
// 2026-12-24, test site only; going live not yet approved). The text is
// Matt's, word for word, typographic apostrophes included. Built like the
// Discovery Engine page and sharing its styles; under Featured in the menu
// for now.
import "./DiscoveryEngine.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"

export const CURRENCY_TITLE = "Currency Bypass"
export const CURRENCY_EMAIL = "contribute@iamsimplycurious.com"

export const CurrencyBypassPage = Html.component({
  name: "CurrencyBypassPage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(CURRENCY_TITLE)],
  view: (h) =>
    h.div.class("page discovery").children(
      h.h1(CURRENCY_TITLE),
      h.p.class("lede").children(h.strong("Coming soon to Simply Curious")),
      h.h2("What do you really want?"),
      h.p(
        "Money has become the catch-all. We want something, so we go after the money to buy it. Then we spend our days doing something we don’t really want to do to get the money. A lot of life can go by in that middle part, and it’s easy to lose sight of the want that started it."
      ),
      h.p("What if we went straight to the want?"),
      h.h2("Doing what you genuinely want to do"),
      h.p(
        "When money is the reason, every choice has to pass through it: what to say, who to spend time with, what to make. When you do something because you genuinely want to, you get to be yourself while you do it. You can help someone because you want to help, and make something because you want it to exist."
      ),
      h.p(
        "We’re not doing things to achieve something. We’re doing them because we genuinely want to do them. For the betterment of humanity."
      ),
      h.p(
        "We still have needs, and the system is set up to require money to meet them. That is why we need to build a new system that fosters people to be themselves and not have to sacrifice that to survive."
      ),
      h.h2("Pass it on"),
      h.p(
        "Helping start someone else’s fire takes nothing from our own. So you pass it on and help as much as you can, without thinking about how to monetize it or placing any value on it other than the value of being able to do what you want."
      ),
      h.h2("A different way to get there"),
      h.p(
        "With Currency Bypass, everyone keeps a list of what they really want and need, and then you just be yourself. When someone has really helped you and you feel compelled to give back, you can look at their list and understand exactly what they want and need, rather than just giving them money."
      ),
      h.p(
        "Maybe you help organize something, or know a friend of a friend who can help, or find a creative way to make it happen, or realize you have that very thing just laying around. Nobody has to put a price on what they give. It opens up so many more possibilities when we bypass currency."
      ),
      h.p(
        "There’s nothing wrong with money. It’s a useful tool, and it can be one of the ways a want gets met. It just doesn’t have to be the point."
      ),
      h.p.class("discovery-help").children(
        "It’s still an idea taking shape. If you’d like to help build it, email ",
        h.a.attr("href", `mailto:${CURRENCY_EMAIL}`).children(CURRENCY_EMAIL),
        " and say you want to help with Currency Bypass."
      )
    )
})
