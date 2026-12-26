// Muscle Testing Games: a coming soon page at /muscle-testing-games (Matt,
// 2026-12-24, test site only; going live not yet approved). The text is
// Matt's, word for word (straight apostrophes, as he wrote them). Built like
// the Discovery Engine page and sharing its styles; under Featured in the
// menu for now.
import "./DiscoveryEngine.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"

export const GAMES_TITLE = "Muscle Testing Games"
export const GAMES_EMAIL = "contribute@iamsimplycurious.com"

type Point = { readonly label: string; readonly text: string }

export const gameSteps: ReadonlyArray<Point> = [
  { label: "See the choices.", text: " The game shows you the options for each move, like left or right, or this card or that one." },
  { label: "Test.", text: " You muscle test each option. The labels can be hidden, so what you want to happen doesn't steer the answer." },
  { label: "Lock it in.", text: " Your moves are sealed before the game begins, and nothing can change them." },
  { label: "Watch.", text: " The game plays out on its own with the moves you chose." },
  { label: "Look back.", text: " You see how it went, and you could compare your results with what chance alone would give." }
]

export const gameIdeas: ReadonlyArray<Point> = [
  { label: "A maze:", text: " choose every turn ahead of time, then watch a figure walk the path." },
  { label: "Cards:", text: " test which face down card is the right one before it's turned over." },
  { label: "A race:", text: " pick the runner or the route, then watch it run." },
  { label: "A story:", text: " choose each branch ahead, then read the story that unfolds." }
]

export const makeWays: ReadonlyArray<Point> = [
  { label: "Without code:", text: " you set up the steps, the choices and what happens with each one. Then you share your game and other people play it." },
  { label: "With code:", text: " an add-on that developers can put into games that already exist. The game asks for a move, the player muscle tests it, and the answer goes back into the game as the control." }
]

const points = <M>(h: Html.H<M>, items: ReadonlyArray<Point>) =>
  items.map((item) => h.li.key(item.label).children(h.strong(item.label), item.text))

export const MuscleTestingGamesPage = Html.component({
  name: "MuscleTestingGamesPage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(GAMES_TITLE)],
  view: (h) =>
    h.div.class("page discovery").children(
      h.h1(GAMES_TITLE),
      h.p.class("lede").children("An idea in the works"),
      h.p("What if you used muscle testing to choose every move in a game before it starts, then watched it play out?"),
      h.h2("The idea"),
      h.p(
        "In most games you decide each move by thinking it through. In these games you ask your body. You muscle test the choices, lock in what you get, and then see where those moves take you."
      ),
      h.p(
        "It's a playful way to practice muscle testing and to be curious about what it can do. You don't have to believe anything going in. You play and see what happens."
      ),
      h.h2("How a game works"),
      h.ol.class("discovery-kinds").attr("aria-label", "How a game works").children(points(h, gameSteps)),
      h.h2("Play with other people"),
      h.p(
        "Games can also be for two or more players. Instead of choosing everything ahead of time, you take turns. You test your next move, lock it in and play it, and then it's the next person's turn. That could work with games people already know, like checkers, and with new ones made for a group."
      ),
      h.h2("Games it could be"),
      h.ul.class("discovery-kinds").attr("aria-label", "Games it could be").children(points(h, gameIdeas)),
      h.h2("Make your own"),
      h.p(
        "Many games could use the same muscle testing control, so the bigger plan is a place where people create their own. There would be two ways to do it."
      ),
      h.ul.class("discovery-kinds").attr("aria-label", "Two ways to make one").children(points(h, makeWays)),
      h.h2("Where it's at"),
      h.p(
        "This is an idea right now and nothing is built yet. The first step is picking one simple game and building the muscle testing control that all the others can use, including games people already have."
      ),
      h.h2("Want to help?"),
      h.p.class("discovery-help").children(
        "If you want to help build it, test it, add it to a game you've made or dream up a new one, email ",
        h.a.attr("href", `mailto:${GAMES_EMAIL}`).children(GAMES_EMAIL),
        " and say you'd like to help with the muscle testing games."
      )
    )
})
