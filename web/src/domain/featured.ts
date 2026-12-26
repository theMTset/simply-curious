// The nine featured pages at /archive/featured, in the order of the
// Featured menu (Matt, 2026-12-15). Pure data for the index and the menu;
// each page's own text loads with the page. I Ching and Möbius moved here
// from /i-ching and /mobius, which redirect (see App). Mapping Emotions and
// Extractive and Regenerative Inner States, Matt's writings, moved to the
// Opinion category (Matt, 2026-12-18); their old addresses redirect there
// (App, `movedToOpinion`).
export const featureIds = [
  "muscle-testing",
  "hawkins",
  "human-design",
  "astrology",
  "kabbalah",
  "chakra-system",
  "sacred-geometry",
  "i-ching",
  "mobius"
] as const
export type FeatureId = typeof featureIds[number]

export const isFeatureId = (value: string): value is FeatureId => (featureIds as ReadonlyArray<string>).includes(value)

export interface Feature {
  readonly title: string
  readonly summary: string
  // One line for the Featured menu. DRAFT wording (2026-12-16), shortened
  // from the summaries, for Matt's review.
  readonly blurb: string
  // The written article the page shows, by its catalog id, if it has one.
  readonly articleId?: string
  // The catalog record its community calibrations are filed under, if it
  // has one (sessions draw catalog records).
  readonly topicId?: string
}

export const features: Readonly<Record<FeatureId, Feature>> = {
  "human-design": {
    blurb: "BodyGraph, origins, and Type and Strategy.",
    title: "Human Design",
    topicId: "b28c4f81-127d-48ce-a0d8-1f665ac88599",
    summary: "BodyGraph, origins and Type and Strategy, with an attributed overview and the recovered seed inventory."
  },
  astrology: {
    blurb: "Signs, planets and houses: the vocabulary of a chart.",
    title: "Astrology",
    topicId: "sc-astrology-the-system",
    summary: "Signs, planets and houses: a practitioner’s vocabulary for interpreting charts."
  },
  kabbalah: {
    blurb: "Jewish mystical literature and its traditions.",
    title: "Kabbalah",
    topicId: "sc-kabbalah",
    summary: "Jewish mystical literature and traditions, with a direct link to Sefaria’s text collection."
  },
  "chakra-system": {
    blurb: "Contemplative chakra models and a modern framework.",
    title: "Chakra System",
    summary: "Contemplative chakra models and a modern interpretive framework.",
    articleId: "3756af1b-a3a7-473f-9850-41ee1f3f3168",
    topicId: "3756af1b-a3a7-473f-9850-41ee1f3f3168"
  },
  "muscle-testing": {
    blurb: "How Strong and Weak work, and how we test them blind.",
    title: "Muscle Testing",
    summary: "How Strong and Weak responses work, and how Simply Curious tests them blind."
  },
  hawkins: {
    blurb: "The Map of Consciousness, the ground we retest together.",
    title: "David R. Hawkins",
    summary: "The Map of Consciousness: the foundation Simply Curious builds on and retests together."
  },
  "sacred-geometry": {
    blurb: "Geometric forms and their meaning, illustrated.",
    title: "Sacred Geometry",
    topicId: "fecc75d9-891e-41f2-81dd-fbd51eca9370",
    summary: "An illustrated exploration of geometric forms, spiritual meaning, contemplation and contemporary creativity."
  },
  // I Ching and Möbius: DRAFT summaries (2026-12-16) for Matt's review.
  "i-ching": {
    title: "I Ching",
    blurb: "The Book of Changes: its names and a scholarly reference.",
    summary: "The Book of Changes: the names it goes by, a scholarly reference, and its record in the archive while the full article is written."
  },
  mobius: {
    title: "Möbius",
    blurb: "Twisted rings whose many sides join into one.",
    summary: "Twist an n-sided ring before closing it and watch its faces merge: an interactive model of many sides joining into one."
  }
}

// The pages with a picture of their own (in public/), shown on their cards
// (Home's featured card and the featured index) in place of the line emblem.
// Only Sacred Geometry has one today; no page gets a stand-in picture.
export const featureImages: Partial<Record<FeatureId, { readonly src: string; readonly alt: string }>> = {
  "sacred-geometry": {
    src: "/articles/sacred-geometry/seven-circles.svg",
    alt: "Seven circles: six around one, each passing through the centre of the one in the middle."
  }
}
