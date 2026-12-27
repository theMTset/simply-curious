// DRAFT copy for Matt's review: what Simply Curious is, where it's at, how
// to help and the larger vision. Plain data, so the words can be edited here
// without touching the pages. Used by Home's opening screen
// (star-animation/StarAnimation.ts), its first section (HomeMessage), its
// "Where we are" section and the /about page.

// The opening screen's tagline and purpose line.
export const hero = {
  tagline: "Life is an Experiment. Let's test it.",
  purpose: "A community that uses blind muscle testing to explore what's true, build this site, and make decisions together."
} as const

// Home's first section below the opening screen: what Simply Curious is, in
// words already on the site (the old hero's motto, the summary and "Let the
// practice build the site"), then the chooser: four ways in (Matt's funnel,
// 2026-12-26; components/HomeMessage.ts).
export const homeMessage = {
  eyebrow: "What this is",
  title: "Don't believe. Don't dismiss. Be Simply Curious.",
  paragraphs: [
    "We test with muscle testing, blind: each statement stays sealed in an envelope until the reading is done, so the mind can't steer the answer.",
    "The site itself is built the same way: what to build next, how to build it, and who should help are tested blind, together, and the readings steer the work."
  ],
  // The chooser in place of the two buttons (Matt's funnel plan, his words
  // tidied into a heading and one line, 2026-12-26). Four one-tap paths, in
  // his order; none needs sign-in.
  chooser: {
    title: "What excites you most?",
    line: "Are you ready to help build a new way of living? Choose your own path, and help create new ways we can work together that support our authenticity.",
    paths: [
      // `text` says why to tap: what you'll do or get there (Matt, 2026-12-26).
      { icon: "practice", label: "Practice muscle testing", text: "See how it works for yourself. Do a blind reading right now, no sign-up needed.", href: "/practice/start" },
      { icon: "archive", label: "Explore the archive", text: "Look up topics you care about and see how they calibrate, from fear to love and peace.", href: "/archive" },
      { icon: "build", label: "Help build the site", text: "Shape what comes next: fix a bug, build a feature with your AI, or share an idea.", href: "/contribute" },
      { icon: "ideas", label: "Future ideas", text: "See the bigger projects we’re dreaming up, and help make one real.", href: "/future-ideas" }
    ]
  }
} as const

// Home's summary, right after the hero.
export const homeSummary = {
  eyebrow: "Where we are",
  title: "Early, open, and being built together",
  blocks: [
    {
      title: "What it is",
      text:
        "Simply Curious carries David Hawkins' Map of Consciousness forward, out in the open and as a community. We test blind, so the mind can't steer the answer."
    },
    {
      title: "Where it's at",
      text:
        "The site is new and still growing. Practice, the blind demo, the archive and the Map are open to everyone. Real calibration needs a free sign-in, with no approval."
    },
    {
      title: "How you can help",
      text:
        "Build the site with us, using your own AI. Pick a bug to fix or a feature that needs building, or bring your own idea. You can also read Power vs. Force and practice with the blind demo.",
      // A link to /contribute right under it (Matt, 2026-12-24).
      link: { label: "See bugs and features to build →", href: "/contribute" }
    },
    {
      title: "The vision",
      text:
        "A searchable archive of calibrations made by many hands, and a site whose next steps are decided the same way: blind, together, in the open."
    }
  ],
  link: "Read the whole story →"
} as const

// The /about page.
export const about = {
  title: "About Simply Curious",
  lede: "Life is an Experiment. Let's test it.",
  what: {
    title: "What Simply Curious is",
    paragraphs: [
      "Simply Curious builds on David Hawkins' Map of Consciousness, out in the open and as a community.",
      "Hawkins mapped human consciousness on a scale from 1 to 1,000 and calibrated it with muscle testing. We carry that work on, with one change that matters: we test blind. Each statement stays sealed in an envelope until the reading is done, so the mind can't steer the answer."
    ],
    motto: "Don't believe. Don't dismiss. Be Simply Curious."
  },
  status: {
    title: "Where it's at now",
    // The month the status list describes, shown and as a <time> value.
    asOf: { label: "December 2026", datetime: "2026-12" },
    groups: [
      {
        id: "now",
        title: "Ready to use now",
        items: [
          "A blind reading demo on the home page, open to everyone.",
          "Practice: blind sessions with a practice deck, at your own pace, open to everyone with no sign-in.",
          "The archive: topics, books, people and practices, with the Map of Consciousness, featured pages on Muscle Testing, Hawkins, Human Design, Sacred Geometry and more, plus the I Ching and the Möbius rings.",
          "Threads, events and Common Ground, ready for when members join.",
          "An opening with a 3D animation: the I Ching hexagrams Qian and Kun folding into the star tetrahedron, on the home page and the I Ching page."
        ]
      },
      {
        id: "soon",
        title: "Opening soon",
        items: [
          "Free email sign-in, and with it real, blind calibration that adds to the archive. Anyone signed in can calibrate; no approval needed.",
          "Hawkins' published numbers shown on the matching archive topics, labelled by source.",
          "A Discord community for conversation; threads and calibration stay here."
        ]
      },
      {
        id: "later",
        title: "Later",
        items: [
          "Changes to the site itself, proposed openly and reviewed by hand while we explore blind readings."
        ]
      }
    ]
  },
  help: {
    title: "How you can help",
    items: [
      "Read Power vs. Force. It's the shared ground we stand on.",
      "Practice blind. Try the demo, then the practice deck, until you trust your test.",
      "Explore and share. Look around the archive, and pass the site on to anyone who's curious.",
      "Curators: propose the books, teachers, practices and ideas you'd like to see on the map.",
      // The contact route is still to be confirmed with Matt: no link yet.
      "Tell us what you'd like to see. Ways to get in touch are coming with the Discord community."
    ]
  },
  vision: {
    title: "The larger vision",
    paragraphs: [
      "Imagine thousands of practitioners calibrating, blind. Each entry is read by many testers, so the result isn't one person's view: it's a distribution, with agreement, spread and outliers you can see. That becomes a searchable archive, a living record that grows with every reading.",
      "Questions about the site itself go through the same test: what to build next, how to build it, and who should help. The community tests them blind, and the readings steer the work. Everything that decides is open: the code, the method and the results.",
      "Whole first, then one. Like a Möbius strip, each of us joins our sides into one whole. Then, whole, we come together as one."
    ],
    closing: "Simply Curious is an experiment, and you're invited to help run it."
  },
  footer:
    "An independent community project, inspired by the work of Dr. David R. Hawkins; not affiliated with or endorsed by the Hawkins estate."
} as const
