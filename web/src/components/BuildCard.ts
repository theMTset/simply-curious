import type { Html } from "effect/ui/html"
import { AppRoute } from "#routes"

export const BuildCard = (h: Html.H<never>) =>
  h.div.class("card build-card").children(
    h.h3("Let’s build the site together"),
    h.p("You can build parts of this site with your own AI assistant. Pick something that needs fixing or building, copy the prompt into your AI, and send in what you make for review. Not building? Report a bug or suggest an idea."),
    h.a.attr("href", AppRoute.Contribute.href()).children("See bugs and features to build →")
  )
