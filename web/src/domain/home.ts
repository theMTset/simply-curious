// DRAFT copy for Matt's review (2026-12-18): the words of Home's sections
// below "What this is" and "Where we are" (those two live in about.ts).
// Plain data, so the words can be edited here without touching the page.
// Also the pure pick of the featured page Home shows, from the nine
// featured pages only (static menu data, so nothing under test can reach it).
import { type FeatureId, featureIds } from "./featured.ts"

// Picks one featured page from a random number in [0, 1). The caller passes
// the random source (Math.random in the browser), so tests can fix it.
export const pickFeature = (random: () => number, ids: ReadonlyArray<FeatureId> = featureIds): FeatureId => {
  const r = random()
  const index = Math.min(ids.length - 1, Math.max(0, Math.floor((Number.isFinite(r) ? r : 0) * ids.length)))
  return ids[index]!
}

// Home's sections, in page order after the message and "Where we are"
// (the Möbius section keeps its own words in pages/Home.ts for now).
export const homeSections = {
  demo: {
    eyebrow: "How it works",
    title: "How blind testing works",
    intro:
      "Once you can read a statement, your mind has already answered it, and that expectation can show up in the muscle. So here you test without knowing what the statement says.",
    steps: [
      { title: "Sealed", text: "Each statement is shown as the same sealed envelope. The words stay on the server." },
      { title: "Test", text: "Hold the envelope in your awareness, test the way you were taught, and choose Strong or Weak." },
      { title: "Narrow in", text: "Each answer picks the next number, so a reading lands within 10 points in about seven statements, or on one exact number in about ten." },
      { title: "Open", text: "Only when the reading is done do you see what you tested, and how it compares." }
    ],
    demoNote:
      "This demo runs inside the page, so it isn't blind. Real readings come sealed from the server.",
    precision: "Choose how precise to be, then begin."
  },
  decide: {
    eyebrow: "Deciding together",
    title: "What the community decides",
    intro: "The same blind test decides how the site grows. The method and the results are open, and the code will be too.",
    items: [
      {
        title: "Article edits",
        status: "Built, needs sign-in",
        text: "Propose a better description of an archive topic. Testers calibrate both blind, and the edit replaces the old one once it calibrates higher.",
        link: { label: "How edits work", href: "/editor" }
      },
      {
        title: "Thread proposals",
        status: "Built, needs sign-in",
        text: "A thread's members propose statements for each other to calibrate, blind. The results open once enough of them have read it.",
        link: { label: "See the threads", href: "/threads" }
      },
      {
        title: "Changes to the site",
        status: "Later",
        text: "What to build next, proposed openly and approved by blind readings: at least 5, with 4 in 5 saying yes.",
        link: { label: "Where it's at", href: "/about" }
      }
    ]
  },
  featured: {
    eyebrow: "Featured",
    title: "A page to explore",
    open: "Read it",
    all: "See all featured pages"
  },
  // Matt's words (2026-12-24), word for word. The button goes to his page.
  jumpStart: {
    title: "Jump Start Your Life",
    lede: "See your problems from a new perspective, and get things moving again.",
    text:
      "I’m Matt, and my specialty is stirring things up. We can talk by phone, meet out in nature on the Big Island of Hawaii, or I can come and stay with you for a while. The growing is yours, but I will be there along the way to help in whatever way I can.",
    button: "Talk with Matt"
  },
  map: {
    eyebrow: "The Map of Consciousness",
    title: "One scale, from force to power",
    quote: "“Unlike power, which has no opposite, force always precipitates counterforce.”",
    paragraphs: [
      "David R. Hawkins mapped human consciousness on a scale up to 1,000 in Power vs. Force, and calibrated it with muscle testing. The book is the shared ground we stand on.",
      "At 200, courage, the map turns from force to power. The scale is logarithmic, so each step up is a real gain, and every level is a place to grow from."
    ],
    // The bars (step 5, 2026-12-18): their heading, the hint above them and
    // the line that marks the threshold between them.
    barsTitle: "The Map of Consciousness, by calibration",
    barsHint: "Hover, tap or focus a level to see its emotion and Hawkins' number.",
    threshold: "200: the threshold. Power above, force below."
  },
  archive: {
    eyebrow: "The archive",
    title: "A searchable archive, built together",
    text:
      "Books, people, practices and ideas, each read blind by many testers. The result isn't one person's view: it's a distribution, with agreement and spread you can see."
  },
  contribute: {
    eyebrow: "Join in",
    title: "How you can help",
    items: [
      { title: "Read Power vs. Force", text: "It's the ground everything here builds on.", link: { label: "The Hawkins page", href: "/archive/featured/hawkins" } },
      { title: "Practice blind", text: "Try the demo above, then the practice deck, until you trust your test.", link: { label: "Start practicing", href: "/practice" } },
      { title: "Calibrate for real", text: "Sign in free (no approval needed) and your sealed readings add to the archive.", link: { label: "Calibrate", href: "/sessions" } },
      { title: "Talk it through", text: "Read the threads about a topic. Replying and starting one need sign-in.", link: { label: "Threads", href: "/threads" } }
    ],
    // Shown with the Discord link once DISCORD_INVITE_URL is set (nav.ts).
    discord: "Group chat happens on Discord."
  }
} as const

// The Möbius section's text, Matt's own words (2026-12-18).
export const mobiusText =
  "A Möbius strip has only one side. Twist a ring before closing it, and its sides join into one surface. It's a metaphor for the work in ourselves: the masculine and the feminine, the dark and the light, the positive and the negative. However many sides you start with, they can all come together as one whole."

// The second paragraph, Matt's pick (2026-12-18): the shorter draft plus his Split line.
export const mobiusManySidesText =
  "A one-sided shape doesn't need to start with just two sides. The ring below has four, and with the right twist they all join into one surface. Tap it to try more sides and other twists, and watch them come together as one. Then try the Split button to see what happens when you cut it along its one continuous face."
