// The featured collections at /archive/featured, in the old site's order.
// Pure data for the index; each page's own text loads with the page.
export const featureIds = [
  "human-design",
  "astrology",
  "kabbalah",
  "chakra-system",
  "muscle-testing",
  "hawkins",
  "sacred-geometry",
  "mapping-emotions",
  "extractive-regenerative-inner-states"
] as const
export type FeatureId = typeof featureIds[number]

export const isFeatureId = (value: string): value is FeatureId => (featureIds as ReadonlyArray<string>).includes(value)

export interface Feature {
  readonly title: string
  readonly summary: string
  // The written article the page shows, by its catalog id, if it has one.
  readonly articleId?: string
  // The catalog record its community calibrations are filed under, if it
  // has one (sessions draw catalog records).
  readonly topicId?: string
}

export const features: Readonly<Record<FeatureId, Feature>> = {
  "human-design": {
    title: "Human Design",
    topicId: "b28c4f81-127d-48ce-a0d8-1f665ac88599",
    summary: "BodyGraph, origins and Type and Strategy, with an attributed overview and the recovered seed inventory."
  },
  astrology: {
    title: "Astrology",
    topicId: "sc-astrology-the-system",
    summary: "Signs, planets and houses: a practitioner’s vocabulary for interpreting charts."
  },
  kabbalah: {
    title: "Kabbalah",
    topicId: "sc-kabbalah",
    summary: "Jewish mystical literature and traditions, with a direct link to Sefaria’s text collection."
  },
  "chakra-system": {
    title: "Chakra System",
    summary: "Contemplative chakra models and a modern interpretive framework.",
    articleId: "3756af1b-a3a7-473f-9850-41ee1f3f3168",
    topicId: "3756af1b-a3a7-473f-9850-41ee1f3f3168"
  },
  "muscle-testing": {
    title: "Muscle Testing",
    summary: "How Strong and Weak responses work, and how Simply Curious tests them blind."
  },
  hawkins: {
    title: "David R. Hawkins",
    summary: "The Map of Consciousness: the foundation Simply Curious builds on and retests together."
  },
  "sacred-geometry": {
    title: "Sacred Geometry",
    topicId: "fecc75d9-891e-41f2-81dd-fbd51eca9370",
    summary: "An illustrated exploration of geometric forms, spiritual meaning, contemplation and contemporary creativity."
  },
  "mapping-emotions": {
    title: "Mapping Emotions",
    summary:
      "Emotion families, feeling wheels, descriptive dimensions and spiritual maps offer different questions about inner life. A shared situation helps make their differences visible.",
    articleId: "sc-feature-mapping-emotions"
  },
  "extractive-regenerative-inner-states": {
    title: "Extractive and Regenerative Inner States",
    summary:
      "An exploration of patterns that deplete or replenish capacity, with reasoned, context-sensitive responses that care for ourselves and others.",
    articleId: "sc-feature-extractive-regenerative-inner-states"
  }
}
