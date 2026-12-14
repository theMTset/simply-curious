// The home page: the intro, then the story of Simply Curious in sections,
// with the blind-test demo, the archive's categories and the Möbius rings.
import "./Home.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"
import { CategoryPanel } from "#catalog/components/CategoryPanel"
import { HawkinsScale } from "#components/HawkinsScale"
import { Intro } from "#components/Intro"
import { PRECISIONS } from "#domain/narrowing"
import { MobiusRings } from "#mobius-rings/MobiusRings"
import { BlindTest } from "#readings/components/BlindTest"
import { demoDeck } from "#readings/services/demoDeck"
import { AppRoute } from "#routes"

type H = Html.H<never>

// About log2(1000 / 25): the statements one reading takes to land within 25 points.
const statementsPerReading = 6

const Section = (h: H, id: string, eyebrow: string, title: string) =>
  h.section.id(id).class("home-section").attr("aria-labelledby", `${id}-title`).children(
    h.p.class("eyebrow").children(eyebrow),
    h.h2.id(`${id}-title`).children(title)
  )

const Step = (h: H, title: string, body: string) => h.li.class("step").children(h.h3(title), h.p(body))

const Stat = (h: H, figure: string, label: string) =>
  h.div.class("stat").children(h.dt(label), h.dd(figure))

const Card = (h: H, href: string, kicker: string, title: string, body: string) =>
  h.li.class("card").children(
    h.p.class("eyebrow").children(kicker),
    h.h3(h.a.attr("href", href).children(title)),
    h.p(body)
  )

const Role = (h: H, title: string, body: string) => h.li.class("role").children(h.h3(title), h.p(body))

export const Home = Html.component({
  name: "Home",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title("Blind muscle testing, together")],
  view: (h) =>
    h.div.class("home").children(
      Intro(h, { key: "intro" }),

      h.section.class("home-glance").attr("aria-label", "At a glance").children(
        h.dl.class("stats").children(
          Stat(h, "1 to 1,000", "The scale"),
          Stat(h, "200", "The threshold"),
          Stat(h, `About ${statementsPerReading}`, "Blind statements per reading")
        )
      ),

      Section(h, "book", "Step one", "Read Power vs. Force").children(
        h.p(
          "Everything here starts with that book. David R. Hawkins mapped human consciousness on a scale up to 1,000, from shame at the bottom to enlightenment at the top, with courage at 200 as the line where force gives way to power. He calibrated that map with muscle testing."
        ),
        h.p(
          "If you'd like to contribute, the book is the shared ground we stand on. Read it first. Everything else on this page builds on it."
        )
      ),

      Section(h, "map", "The Map of Consciousness", "One scale, from force to power").children(
        h.div.class("map-grid").children(
          h.div.children(
            h.blockquote.class("quote").children(
              h.p("“Unlike power, which has no opposite, force always precipitates counterforce.”"),
              h.footer("— David R. Hawkins, ", h.cite("Power vs. Force"))
            ),
            h.p(
              "The scale is logarithmic, so the steps are far wider than they look. Each level up the map is a real gain in strength, not a single notch."
            ),
            h.p(
              "At 200, courage, the map turns from force to power: from what pushes against life to what supports it. Every level is a place to grow from."
            )
          ),
          HawkinsScale(h)
        )
      ),

      Section(h, "blind", "The technique", "Testing blind").children(
        h.p(
          "Once you can read a statement, your mind has already answered it, and that expectation can show up in the muscle. A blind test takes the story out of the result: you test the statement without knowing what it says."
        ),
        h.ol.class("steps").children(
          Step(h, "Sealed in an envelope", "The statements live on the server. Each one you test is shown as the same sealed envelope, the same size whatever it holds. The words aren't in the page or the developer tools, and in half the sessions they're sealed inside the envelope file itself, with a key only the server holds."),
          Step(h, "Hold it and test", "Keep the envelope and what it holds in your awareness, and test the way you were taught. Then choose Strong or Weak."),
          Step(h, "Narrow in", `Each statement is worded at random as calibrating above or below a number, so there's no pattern to anticipate. The first one tests the 200 line, and each answer picks the next number: about ${statementsPerReading} statements in all to land within 25 points.`),
          Step(h, "Open the envelope", "Only when the reading is done do you see what you tested, and how your reading compares: after each reading, or all together at the end of the session, as you choose.")
        ),
        h.p.class("fine").children("The words stay on the server until your reading is saved. The code is open, so anyone can check how it works.")
      ),

      Section(h, "demo", "Working model", "Try a blind reading").children(
        h.p.class("demo-note").children(
          h.strong("Demo: "),
          `${demoDeck.blurb} Here the statements run inside this page, so this demo isn't blind. Real readings come from the server.`
        ),
        h.p(
          `Choose how precise to be (within ${PRECISIONS.join(", ")} points), then begin. Test each sealed envelope, and see what it held at the end.`
        ),
        BlindTest(h, { key: "demo" })
      ),

      Section(h, "archive", "The bigger picture", "A searchable archive, built together").children(
        h.p(
          "Hawkins calibrated thousands of things himself. Imagine thousands of practitioners doing the same, blind. Each entry, whether a book, a teacher, a practice or an idea, is read by many testers. The result isn't one person's view. It's a distribution, with agreement, spread and outliers you can see."
        ),
        h.p(
          "That becomes a searchable archive. Look up an entry and see how the community calibrates it, and how settled that reading is: a living record that grows with every reading."
        ),
        CategoryPanel(h, { key: "categories" })
      ),

      Section(h, "steer", "The central idea", "Let the practice build the site").children(
        h.p(
          "Questions about the site itself go through the same test: what to build next, how to build it, and who should help. The community tests them blind, and the readings steer the work."
        ),
        h.p(
          "Everything that decides is open, including the code, the method and the results. The only thing hidden is the wording, and only in the moment you test."
        )
      ),

      Section(h, "whole", "The symbol", "One side, one whole").children(
        h.p(
          "A flat strip has two sides, a front and a back, like the parts of ourselves we keep apart: what we show and what we hide, head and heart, light and shadow. Give the strip a half-twist before joining its ends, and it has only one side. Run a finger along it and you pass over every part of it before arriving back where you began."
        ),
        h.p(
          "That's what integration is like. Nothing is cut away. Every part is still there, and now they all belong to one continuous surface."
        ),
        h.p(
          "The Möbius strip has one more surprise. Cut it down the middle and it doesn't fall into two pieces. It opens into one longer loop. When we are whole, we can't be divided. That is power in Hawkins' sense: strength that comes from what is integrated, not from what is forced."
        ),
        h.p(
          "It works with more sides too. Twist a ring with three, four or twelve sides by the right amount and all its faces join into one. Many aspects, one surface. Try it: change the sides, twist the ring, then choose Cut it."
        ),
        MobiusRings(h, { key: "rings", props: { id: "home-rings" } }),
        h.p.class("muted").children(
          "Drag to turn the ring, or use its buttons to change the sides, twist it and cut it. The rings also have ",
          h.a.attr("href", AppRoute.Mobius.href()).children("a page of their own"),
          "."
        ),
        h.h3("Whole first, then one"),
        h.p(
          "A community can only be as whole as the people in it. Each of us first joins our own sides into one surface. Then whole people come together as one larger whole, without anyone having to split themselves to fit in."
        ),
        h.p(
          "That's the order Simply Curious follows. The practice starts with your own inner truth, and the community grows from people doing that work."
        )
      ),

      Section(h, "explore", "Discover", "Explore what's here").children(
        h.ul.class("cards").children(
          Card(h, AppRoute.Archive.href(), "Explore", "Browse the archive", "Search and browse topics by category: books, people, practices and ideas."),
          Card(h, AppRoute.Practice.href(), "Practice", "Learn the process", "Practice blind calibration at your own pace. Readings you finish while signed in are kept on your dashboard."),
          Card(h, AppRoute.Events.href(), "Gather", "Community events", "Workshops, group sessions and gatherings, as the community grows."),
          Card(h, AppRoute.CommonGround.href(), "Connect", "Common Ground", "Where people meet across what they share.")
        )
      ),

      Section(h, "contribute", "Join in", "Who can contribute").children(
        h.ul.class("roles").children(
          Role(h, "Practitioners", "Read Power vs. Force, then practice blind with the practice deck that comes with Practice, until your readings line up with the map. Then add readings to the archive."),
          Role(h, "Builders", "The site is open code, built with Effect UI. Work on it through your own AI, using the contributor guide in the repository."),
          Role(h, "Curators", "Propose entries and statements to calibrate: the books, teachers, practices and ideas you'd like to see on the map.")
        ),
        h.ol.class("path").children(
          h.li(h.strong("Read the book."), " Power vs. Force is the foundation."),
          h.li(h.strong("Practice blind."), " Try a blind reading here, then use the practice deck that comes with Practice until you trust your test."),
          h.li(h.strong("Contribute."), " Add readings, code or entries, and help decide what comes next.")
        ),
        h.p.class("hero-ctas").children(h.a.class("button").attr("href", "#demo").children("Start practicing"))
      ),

      h.footer.class("home-footer").children(
        h.p("Simply Curious · Inspired by the work of Dr. David R. Hawkins."),
        h.p.class("fine").children("An independent community project, not affiliated with or endorsed by the Hawkins estate.")
      )
    )
})
