// The home page intro: stanzas shown one at a time, then the finished hero.
export const stanzas = [
  "David Hawkins mapped human consciousness on a scale from 1 to 1,000, and calibrated it with muscle testing.",
  "Simply Curious carries that work on, out in the open and together.",
  "The first step is reading his book, Power vs. Force.",
  "We test blind. Each statement stays sealed in an envelope until the reading is done, so the mind can't steer the answer.",
  "Reading by reading, we're building a searchable archive of calibrations, made by many hands.",
  "Like a Möbius strip, each of us joins our sides into one whole. Then, whole, we come together as one."
] as const

// How long a stanza stays fully shown, by its length: 2.5 to 6 seconds.
export const holdFor = (text: string): number =>
  Math.max(2500, Math.min(6000, 800 + text.trim().split(/\s+/).length * 300))

// The pause before a stanza fades in: short for the first, longer after that,
// so the previous one has faded out.
export const fadeInAfter = (index: number): number => (index === 0 ? 250 : 550)

// How long the fade-in itself takes, before the hold starts.
export const FADE_MS = 700

// The step after showing stanza `index`: the next one, or the end.
export const nextStanza = (index: number): number | null => (index + 1 < stanzas.length ? index + 1 : null)
