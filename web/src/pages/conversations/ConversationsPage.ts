// Talk with Matt, at /talk-with-matt (the old /conversations redirects):
// Matt's coaching page, "Jump Start Your Life with Matt" (2026-12-24, test
// site only). The text is Matt's, word for word, from the Claude Doc "Talk
// with Matt page" (rev 17), from the title to the email line; the doc's
// "Still to decide" notes are not part of the page. The way to start is a
// free intro call booked on Cal.com (Matt's punch list), with his email as
// the backup. It replaces the placeholder page that was here. "Help with
// using AI" was added on 2026-12-26, its text approved by Matt word for word.
// Loaded on demand.
import "./Conversations.css"
import { Schema } from "effect"
import { Head } from "effect/ui"
import { Html } from "effect/ui/html"

export const TALK_TITLE = "Jump Start Your Life with Matt"
export const TALK_EMAIL = "matt@iamsimplycurious.com"
export const TALK_BOOKING = "https://cal.com/matt-titchenal-topbpb/30min"

type Point = { readonly label: string; readonly text: string }

export const channels: ReadonlyArray<Point> = [
  {
    label: "Openness (12-22):",
    text: " this connects emotion straight to the voice. When the timing is right, what I say can move people and change how they see things."
  },
  {
    label: "Curiosity (11-56):",
    text: " the seeker and the storyteller. I collect ideas and experiences and pass them on as stories. It fits that my site is called Simply Curious."
  }
]

export const drawOn: ReadonlyArray<Point> = [
  { label: "Human Design:", text: " a way to look at how you are built to make decisions and use your energy." },
  { label: "Power vs. Force:", text: " David Hawkins’ map of consciousness, for noticing where you are and what lifts you." },
  { label: "Nonviolent Communication (NVC):", text: " a way to get to the need underneath a feeling or an argument." },
  { label: "The Möbius strip:", text: " two sides that turn out to be one. When we are one we can not be divided." },
  { label: "Nothing:", text: " what is left when you let go of who you think you have to be. It costs nothing to be yourself." },
  { label: "Energy work:", text: " always optional, in person or over the phone." },
  {
    label: "My own life:",
    text: " I studied physics, harvested coconuts in Hawaii, worked as an electrician and lived in community. I’ve tried these tools on myself first."
  }
]

export const aiHelp: ReadonlyArray<Point> = [
  {
    label: "Getting started:",
    text: " which tools and models fit what you’re doing, and how to talk to them so you get useful answers."
  },
  { label: "Your own work:", text: " setting AI up to help with your projects, writing, business or everyday tasks." },
  {
    label: "Building together:",
    text: " if you want to help build the Simply Curious site, I’ll show you how we use AI to work on it, so you can pick up a piece and contribute."
  }
]

const points = <M>(h: Html.H<M>, items: ReadonlyArray<Point>) =>
  items.map((item) => h.li.key(item.label).children(h.strong(item.label), item.text))

export const ConversationsPage = Html.component({
  name: "ConversationsPage",
  model: Schema.Struct({}),
  message: Schema.Never
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(TALK_TITLE)],
  view: (h) =>
    h.div.class("page talk").children(
      h.h1(TALK_TITLE),
      h.p.class("lede").children(h.strong("See your problems from a new perspective, and get things moving again.")),
      h.p(
        "I help people look at their problems in new ways. I share tools you can keep using on your own, to raise your consciousness and become more aware of who you are and what you want."
      ),
      h.p(
        "I’m an emotional Manifestor in Human Design, and my specialty is stirring things up. I can help jump-start things. The growing is yours, but I will be there along the way to help in whatever way I can."
      ),
      h.h2("Ways to work together"),
      h.h3("By phone"),
      h.p(
        "We talk through what is going on in your life and look at it from some new angles. This is mostly coaching. If you want energy work too, I can guide you through a meditation while I work with your energy over the phone."
      ),
      h.h3("Come to the Big Island"),
      h.p(
        "I’m on the Big Island of Hawaii. We meet in person, out in nature. We can hike, talk and see what comes up. Energy work is there if you want it."
      ),
      h.h3("Bring me to you"),
      h.p(
        "I come and stay for at least a week. That gives us time to work with your everyday life as it happens. If you live with a partner or family, we can all work together."
      ),
      h.h3("Ongoing help"),
      h.p(
        "A jump start is only the beginning. After our first call, your trip here or my stay with you, we can keep going by phone. We can set a regular time to talk, or you can reach out when something comes up and you want another perspective. We go at your pace, for as long as it helps."
      ),
      h.h3("Help with using AI"),
      h.p(
        "AI can do a lot more for you than most people realize, once you know what you’re trying to do. We start there: what do you want to create, change or understand? Then we look at how AI can help with it."
      ),
      h.ul.class("talk-points").attr("aria-label", "Help with using AI").children(points(h, aiHelp)),
      h.h2("What it means that I’m a Manifestor"),
      h.p(
        "Human Design is a system that uses your birth details to describe how your energy works. It says about one person in ten is a Manifestor. We are here to start things and have an impact, and other people often carry it on from there. That is why I call this a jump start."
      ),
      h.p(
        "My energy can read as distant or closed off at first. That’s just how a Manifestor’s aura works, and underneath I’m all about love. My part is to tell you what I’m doing before I do it, so nothing comes as a surprise."
      ),
      h.h3("The emotional part"),
      h.p(
        "I feel things in waves, with highs and lows. Human Design says there is no truth in the now for someone like me, so I wait until the wave settles before I make a big decision. If you ask me to come and stay, I’ll take some time to feel it out before I say yes. I’d encourage you to take your time too."
      ),
      h.h3("My two channels"),
      h.ul.class("talk-points").attr("aria-label", "My two channels").children(points(h, channels)),
      h.h2("What I draw on"),
      h.ul.class("talk-points").attr("aria-label", "What I draw on").children(points(h, drawOn)),
      h.h2("Is this for you?"),
      h.p(
        "You don’t need to know any of these ideas already. If you’re curious, or something feels stuck and you want to see it differently, that is enough to start."
      ),
      h.h2("Get in touch"),
      h.div.class("talk-contact").children(
        h.p("Tell me a little about what is going on and what you’d like to change."),
        h.p(h.a.class("button").attr("href", TALK_BOOKING).children("Book a free 30-minute intro call")),
        h.p(h.strong("Email:"), " ", h.a.attr("href", `mailto:${TALK_EMAIL}`).children(TALK_EMAIL))
      )
    )
})
