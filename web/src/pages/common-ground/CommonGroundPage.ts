// Common Ground: Matt's invitation, the ways to join, and four questions to
// explore. Static content; conversations about it happen in Threads. Loaded
// on demand.
import "./CommonGround.css"
import { Schema } from "effect"
import { Component, Head } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import {
  asset,
  choices,
  contentSections,
  type Context,
  contexts,
  contributions,
  copy,
  type CopyBlock,
  day,
  exchangeSteps,
  findChoice,
  findContext,
  invitations,
  isSection,
  learningPath,
  menu,
  menuLabel,
  network,
  type SectionId,
  timeline
} from "#common-ground/content"
import { AppRoute } from "#routes"

export const CommonGroundRoute = AppRoute.subset([
  "CommonGround",
  "CommonGroundRead",
  "CommonGroundJoin",
  "CommonGroundJoinChoice",
  "CommonGroundProject"
])
export type CommonGroundRoute = typeof CommonGroundRoute.Type

// Conversations about Common Ground live in Threads.
export const threadsHref = AppRoute.Threads.href({ search: { q: "Common Ground", page: 1 } })

const sectionRefs = Object.fromEntries(
  contentSections.map((s) => [s.id, Html.ref(`CommonGround.section.${s.id}`, "section")])
) as Record<SectionId, ReturnType<typeof Html.ref<"section">>>
const choiceRefs = Object.fromEntries(
  choices.map((c) => [c.id, Html.ref(`CommonGround.choice.${c.id}`, "article")])
) as Record<string, ReturnType<typeof Html.ref<"article">>>

// Opening a section or a choice by its address focuses it and scrolls its
// start into view.
const bringIntoView = (ref: ReturnType<typeof Html.ref<"section">> | ReturnType<typeof Html.ref<"article">>) => [
  HtmlCommand.focus(ref, () => Component.noop, { preventScroll: true }),
  HtmlCommand.scrollIntoView(ref, () => Component.noop, { block: "start" })
] as const
const focusTarget = (route: CommonGroundRoute) => {
  if (route._tag === "CommonGroundRead" && isSection(route.params.section)) {
    return bringIntoView(sectionRefs[route.params.section])
  }
  if (route._tag === "CommonGroundJoinChoice" && findChoice(route.params.choice) !== undefined) {
    return bringIntoView(choiceRefs[route.params.choice]!)
  }
  return null
}

const title = (route: CommonGroundRoute): string => {
  switch (route._tag) {
    case "CommonGroundJoin":
    case "CommonGroundJoinChoice":
      return "Join Common Ground"
    case "CommonGroundProject":
      return findContext(route.params.id)?.title ?? "Question not found"
    default:
      return "Common Ground"
  }
}

export const CommonGroundPage = Html.component({
  name: "CommonGroundPage",
  props: Schema.Struct({ route: CommonGroundRoute }),
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: ($) => {
    const focus = focusTarget($.props.route)
    return focus === null ? $.set({}) : $.set({}).run(focus[0]).run(focus[1])
  },
  update: ($) => $.model,
  head: ({ props }) => [Head.title(title(props.route))],
  view: (h) => {
    const route = h.props.route
    switch (route._tag) {
      case "CommonGroundJoin":
      case "CommonGroundJoinChoice":
        return Join(h, route._tag === "CommonGroundJoinChoice" ? route.params.choice : null)
      case "CommonGroundProject":
        return Project(h, findContext(route.params.id))
      default:
        return Landing(h, route._tag === "CommonGroundRead" && isSection(route.params.section) ? route.params.section : null)
    }
  }
})

type H = Html.H<never>

const back = (h: H) =>
  h.p.class("cg-back").children(h.a.attr("href", AppRoute.CommonGround.href()).children("Back to Common Ground"))

const icon = (h: H, name: string) => h.img.attrs({ src: asset(`icon-${name}`), alt: "", width: "70", height: "70" })

const illustration = (h: H, name: string, alt: string, caption: string, width: number, height: number) =>
  h.figure.class(`cg-illustration cg-${name}`).children(
    h.img.attrs({ src: asset(name), alt, width: String(width), height: String(height), loading: "lazy" }),
    h.figcaption.class("cg-caption").children(caption)
  )

const invitation = (h: H, key: string, text: string) =>
  h.div.key(`join-${key}`).class("cg-invitation").children(
    h.p(text),
    h.a.class("cg-join").attr("href", AppRoute.CommonGroundJoin.href()).children("Join Common Ground")
  )

const block = (h: H, item: CopyBlock) =>
  item.kind === "heading" ? h.h2.key(item.id).id(`cg-copy-${item.id}`).children(item.text) : h.p.key(item.id).id(`cg-copy-${item.id}`).children(item.text)

const card = (h: H, [name, heading, text]: readonly [string, string, string]) =>
  h.article.key(heading).children(icon(h, name), h.h3(heading), h.p(text))

const visuals = (h: H, id: SectionId) => {
  switch (id) {
    case "gather":
      return [
        h.div.key("timeline").class("cg-timeline").children(timeline.map((item) => card(h, item))),
        illustration(
          h,
          "ordinary-day",
          "An imagined scene: a common house beside garden beds, a shared outdoor table, a workshop and a quiet tree.",
          "An imagined ordinary day. Shared spaces and privacy, practical work and rest: a design conversation, not a site plan.",
          1000,
          620
        ),
        h.div.key("day").class("cg-day").children(day.map((item) => card(h, item)))
      ]
    case "contributions":
      return [h.div.key("mosaic").class("cg-mosaic").children(contributions.map((item) => card(h, item)))]
    case "learning":
      return [
        h.ol.key("path").class("cg-learning").children(
          learningPath.map((text) => h.li.key(text).children(icon(h, "learning"), h.span(text)))
        ),
        h.p.key("path-note").children(
          "A proposed learning path. Role briefs would record purpose, boundaries, regular and seasonal duties, equipment, availability, backup coverage and unresolved work. Interest is where competence starts to grow."
        )
      ]
    case "exchange":
      return [
        h.figure.key("network").class("cg-illustration cg-network cg-network-readable").children(
          h.img.attrs({
            src: asset("network"),
            alt: "Three imagined places connected by voluntary visits and shared learning.",
            width: "720",
            height: "360",
            loading: "lazy"
          }),
          h.ul.class("cg-phone-network").attr("aria-label", "Possible two-way relationships").children(
            network.map(([from, fromLabel, to, toLabel]) =>
              h.li.key(from).class("cg-phone-edge").children(
                h.span.class("cg-phone-place").children(icon(h, from), h.span.class("cg-phone-label").children(fromLabel)),
                h.span.class("cg-phone-direction").attr("aria-label", "two-way exchange").children("↔"),
                h.span.class("cg-phone-place").children(icon(h, to), h.span.class("cg-phone-label").children(toLabel))
              )
            )
          ),
          h.figcaption.class("cg-caption").children(
            "A possible network of places. Exchanges would grow from willing participants, competent coverage and separate agreements."
          )
        ),
        h.ol.key("steps").class("cg-exchange").children(exchangeSteps.map((text) => h.li.key(text).children(text)))
      ]
    default:
      return []
  }
}

const Discussion = (h: H) =>
  h.section.class("cg-discussion").attr("aria-labelledby", "cg-discussion-title").children(
    h.h2.id("cg-discussion-title").children("An ordinary conversation"),
    h.p("Common Ground grows through conversation. Read what others are asking, then add your voice: introductions, skills, learning and questions all belong."),
    h.p(h.a.class("cg-join").attr("href", threadsHref).children("Talk about Common Ground in Threads"))
  )

const Landing = (h: H, focused: SectionId | null) =>
  h.div.class("common-ground").children(
    h.p.class("cg-eyebrow").children("Common Ground · Matt’s vision · within Simply Curious"),
    h.nav.class("cg-section-menu").attr("aria-label", "Common Ground sections").children(
      menu.map((id) =>
        h.a.key(id).attr("href", AppRoute.CommonGroundRead.href({ params: { section: id } }))
          .attr("aria-current", focused === id ? "location" : "false")
          .children(menuLabel[id] ?? id)
      )
    ),
    h.div.class("cg-hero").children(
      h.h1("Dream bigger. Build a life, together."),
      illustration(
        h,
        "landscape",
        "An illustrated landscape with a common house, homes, gardens and paths among trees.",
        "An imagined shared life. The land, funding and homes are still to be found, together.",
        800,
        850
      ),
      h.div.class("cg-hero-intro").children(
        h.p("Beyond the bigger house, the nicer car and the number in a bank account. A place for authenticity, practical skill, curiosity and care."),
        invitation(h, "hero", "An invitation to shape something worth moving toward.")
      )
    ),
    h.p.id(`cg-copy-${copy[0]!.id}`).class("cg-eyebrow").children(copy[0]!.text),
    h.p("Matt’s invitation follows: a personal vision, open questions and practical proposals for a community we could build together."),
    contentSections.map((section) =>
      h.section.key(section.id).id(`cg-section-${section.id}`).ref(sectionRefs[section.id]).attr("tabindex", "-1")
        .class("cg-longform").attr("aria-labelledby", `cg-copy-${section.blocks[0]!.id}`)
        .children(
          section.blocks.map((item) => block(h, item)),
          visuals(h, section.id),
          invitations[section.id] !== undefined && invitation(h, section.id, invitations[section.id]!)
        )
    ),
    h.section.class("cg-questions").attr("aria-labelledby", "cg-questions-title").children(
      h.h2.id("cg-questions-title").children("Four questions to explore"),
      h.p("Each is a place to start thinking together."),
      h.ul.class("cg-contexts").children(
        contexts.map((item) =>
          h.li.key(item.id).children(
            h.h3(h.a.attr("href", AppRoute.CommonGroundProject.href({ params: { id: item.id } })).children(item.title)),
            h.p(item.description)
          )
        )
      )
    ),
    Discussion(h)
  )

const Join = (h: H, chosen: string | null) =>
  h.div.class("common-ground").children(
    back(h),
    h.h1("Join Common Ground"),
    h.p.class("lede").children(
      "Choose a starting point, not a commitment. Introductions, skills, learning and questions all belong here."
    ),
    h.ul.class("cg-choices").attr("aria-label", "Ways to take part").children(
      choices.map((choice) =>
        h.li.key(choice.id).children(
          h.article.id(`cg-choice-${choice.id}`).ref(choiceRefs[choice.id]!).attr("tabindex", "-1")
            .class(choice.id === chosen ? "cg-choice is-chosen" : "cg-choice")
            .attr("aria-labelledby", `cg-choice-title-${choice.id}`)
            .children(
              h.h2.id(`cg-choice-title-${choice.id}`).children(choice.title),
              h.p(choice.prompt)
            )
        )
      )
    ),
    h.p(
      "Each of these is a conversation, held in Threads, where anyone can read and members can take part. Joining is a way in to those conversations; homes, work and places in a community are for us to shape together over time."
    ),
    Discussion(h)
  )

const Project = (h: H, context: Context | undefined) =>
  context === undefined
    ? h.div.class("common-ground").children(
      back(h),
      h.h1("Question not found"),
      h.p("That question isn't one of the four. Common Ground has all of them, near the end of the page.")
    )
    : h.div.class("common-ground").children(
      back(h),
      h.p.class("cg-eyebrow").children("A question to explore"),
      h.h1(context.title),
      h.p(context.intro),
      h.blockquote(h.p(context.question)),
      h.p(context.note),
      Discussion(h)
    )
