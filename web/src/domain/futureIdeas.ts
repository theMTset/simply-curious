// The future ideas page (/future-ideas): what could be built next, one line
// each, with a way to help make it real (Matt's funnel plan, 2026-12-26: "all
// of them", plus his Human Design and birth data idea). An idea with its own
// coming soon page links to it. The two lines marked DRAFT are placeholders
// for Matt to reword. Plain data, so the words can change without the page.
export const FUTURE_IDEAS_EMAIL = "contribute@iamsimplycurious.com"

export interface FutureIdea {
  readonly slug: string
  readonly title: string
  readonly line: string
  readonly page?: string
}

export const futureIdeas: ReadonlyArray<FutureIdea> = [
  {
    slug: "currency-bypass",
    title: "Currency Bypass",
    line: "Keep a list of what you really want and need, so people can give back what helps instead of money.",
    page: "/currency-bypass"
  },
  {
    slug: "discovery-engine",
    title: "The Discovery Engine",
    line: "Human Design matching for gatherings: who to meet, and how a group fits together.",
    page: "/human-design-discovery-engine"
  },
  {
    slug: "muscle-testing-games",
    title: "Muscle testing games",
    line: "Games that make blind muscle testing playful, and show how accurate you are.",
    page: "/muscle-testing-games"
  },
  {
    slug: "calibrated-feed",
    title: "A social feed ranked by calibration",
    // DRAFT for Matt.
    line: "Posts ordered by how they calibrate, not by clicks or outrage."
  },
  {
    slug: "frequency-scale",
    title: "The frequency scale",
    // DRAFT for Matt.
    line: "A visual scale of calibrated levels, to see where an idea, a place or a piece of writing sits."
  },
  {
    slug: "human-design-accuracy",
    title: "Human Design and accuracy",
    // Matt's words, lightly tidied.
    line: "Add Human Design data to see if people with a sacral response are more accurate with muscle testing, and test other ideas once birth data is part of sign-up."
  }
]

export const futureIdea = (slug: string | null | undefined): FutureIdea | null =>
  futureIdeas.find((idea) => idea.slug === slug) ?? null
