// Common Ground: Matt's invitation to dream bigger and build a shared life.
// The copy is the old site's, unchanged; it is a vision and open questions,
// not an established community.
import copyJson from "./copy.json"

export interface CopyBlock {
  readonly id: string
  readonly text: string
  readonly kind: "title" | "heading" | "paragraph"
}
export const copy = copyJson as ReadonlyArray<CopyBlock>

export const choices = [
  { id: "introduce", title: "Introduce yourself", prompt: "What draws you here? Share an interest or a question, without personal contact details. No polished proposal is needed." },
  { id: "skill", title: "Bring a skill", prompt: "What do you enjoy doing? Describe a practical contribution, its limits, and the support or qualifications it would need. These are conversations, not job applications." },
  { id: "learn", title: "Learn alongside us", prompt: "What would you like to learn? What supervision, time and support would help? No apprenticeships or positions are available yet." },
  { id: "resources", title: "Explore land or resources", prompt: "Which feasibility questions should we investigate about land, buildings, equipment or upkeep? Do not share property details or offer money here. No transfers or commitments are being requested." },
  { id: "question", title: "Ask a question", prompt: "What feels missing, uncertain or worth challenging? Different beliefs and respectful disagreement are welcome. No calibration or belief agreement is required." }
] as const
export type Choice = (typeof choices)[number]

export const sections = [
  { id: "vision", title: "The invitation", heading: "A different dream of a good life" },
  { id: "ground", title: "Our starting ground", heading: "The ground I am starting from" },
  { id: "money", title: "Beyond financial success", heading: "More than financial success" },
  { id: "gather", title: "Now → possible places", heading: "Gather online now, build real places over time" },
  { id: "contributions", title: "Bring your contribution", heading: "Bring what is yours to bring" },
  { id: "learning", title: "Learning & roles", heading: "Roles that help us learn, not boxes that keep us stuck" },
  { id: "exchange", title: "Voluntary exchange", heading: "A network you could move through" },
  { id: "stewardship", title: "Stewardship", heading: "Stewardship without buying control" },
  { id: "building", title: "Build with care", heading: "Build for the place and the people" },
  { id: "tools", title: "Optional tools", heading: "Tools are optional, people are not a formula" },
  { id: "founder", title: "A letter from Matt", heading: "A spark, not a guru" },
  { id: "final", title: "Find your way in", heading: "Find your way in" },
  { id: "next", title: "Proposed next steps", heading: "Proposed next steps" }
] as const
export type SectionId = (typeof sections)[number]["id"]

// The section menu at the top of the page, as the old site had it.
export const menu: ReadonlyArray<SectionId> = ["vision", "gather", "contributions", "learning", "stewardship", "founder"]
export const menuLabel: Partial<Record<SectionId, string>> = {
  vision: "The vision",
  gather: "Everyday life",
  contributions: "Contributions",
  learning: "Learning",
  stewardship: "Stewardship",
  founder: "From Matt"
}

// Each section's blocks: from its heading up to the next section's heading.
export const contentSections = sections.map((section, index) => {
  const start = copy.findIndex((b) => b.text === section.heading)
  const next = sections[index + 1]
  const end = next === undefined ? copy.length : copy.findIndex((b) => b.text === next.heading)
  return { ...section, blocks: copy.slice(start, end) }
})

// Four questions to explore: illustrations of the work ahead, not projects
// with members.
export const contexts = [
  { id: "circle", title: "Gather the founding circle", description: "People, practices, skills and connections that could bring us together.", intro: "Who could help shape this with us? Think complementary gifts and shared curiosity, rather than clients and helpers.", question: "What would make a first conversation feel open, honest and worth showing up for?", note: "A listening circle could include people who gather others through spirituality, self-development, authenticity or practical community work. A connection is an opening for conversation, not an endorsement." },
  { id: "place", title: "Shape the first place", description: "Land, common spaces, homes, food and a living blueprint.", intro: "Start with how life could feel, then ask what a real place would need. No first location, property or design has been selected.", question: "What does a place need to support belonging throughout the year?", note: "Imagine a generous common house, food growing and making, possible permanent homes, and substantial temporary housing for travelers or event stays. These are design possibilities, not available places to stay." },
  { id: "resources", title: "Explore what could sustain it", description: "Funding questions, useful resources and the work behind the aspiration.", intro: "Explore how a community might support itself over time. A viable model needs careful work; no financial model or funding route has been chosen.", question: "What would we need to understand before asking anyone to contribute resources?", note: "Possible research questions include land and infrastructure costs, ongoing care, funding structures and locally appropriate livelihoods. No funds are being raised; there are no investment terms or promised returns." },
  { id: "decisions", title: "Design how we work together", description: "Care, shared responsibility, roles and a way to make progress.", intro: "A community needs ways to listen, disagree, share work and revisit decisions. Governance and ownership are open for co-design.", question: "How could people shape decisions without every question becoming everyone’s full-time work?", note: "We could explore temporary voluntary roles and clear records of what is being tried, who is willing to help and when an idea should be revisited. No decision process has been adopted." }
] as const
export type Context = (typeof contexts)[number]

export const findContext = (id: string): Context | undefined => contexts.find((c) => c.id === id)
export const findChoice = (id: string): Choice | undefined => choices.find((c) => c.id === id)
export const isSection = (id: string): id is SectionId => sections.some((s) => s.id === id)

// Illustrations, served from public/common-ground/.
export const asset = (name: string): string => `/common-ground/common-ground-${name}.svg`

export const day = [
  ["grow", "Grow", "Tend a garden and learn the rhythm of soil and seasons."],
  ["gather", "Cook", "Prepare a meal together; share the work of feeding people."],
  ["build", "Make", "Repair, design and make with appropriate expertise."],
  ["learning", "Learn", "Observe, assist and practice with a willing mentor."],
  ["root", "Be quiet", "Rest, keep privacy and choose time on your own."],
  ["connect", "Gather", "A shared table, conversation and room for difference."]
] as const

export const timeline = [
  ["gather", "Now · online", "Find each other, question assumptions and shape a feasible plan, starting with conversations in Threads."],
  ["root", "Possible first place", "Assess land, water, energy, care and costs. Safe, lawful temporary infrastructure might precede permanent homes. Nothing secured."],
  ["another", "Possible network", "Real places could share learning and welcome agreed visits over time. No locations, dates or bookings are available."]
] as const

export const contributions = [
  ["grow", "Grow & nourish", "Farmers, gardeners, cooks and chefs."],
  ["build", "Build & maintain", "Builders, electricians, plumbers, HVAC specialists and repairers."],
  ["gather", "Care & connect", "Qualified care, mediation and listening."],
  ["connect", "Question & discover", "Science, art, invention and spiritual inquiry."],
  ["root", "Make it workable", "Law, planning, accounting and organization."],
  ["learning", "Learn alongside us", "Time, curiosity and willingness matter; experience can grow."],
  ["another", "Land & resources", "Explore feasibility, not property transfers or investments."]
] as const

export const learningPath = [
  "Observe with a mentor",
  "Assist within an agreed scope",
  "Practice with supervision",
  "Review readiness and support",
  "Document, rest and hand over"
] as const

export const exchangeSteps = [
  "Explore mutual interest",
  "Compare real responsibilities and qualifications",
  "Agree coverage, costs and accommodation",
  "Orient, hand over and check in",
  "Return with a clear handback"
] as const

export const network = [
  ["root", "A place to root", "learning", "Learning shared back"],
  ["learning", "Learning shared back", "another", "Another way to live"],
  ["another", "Another way to live", "root", "A place to root"]
] as const

// Invitations to join, after particular sections.
export const invitations: Partial<Record<SectionId, string>> = {
  gather: "What would make this a place genuinely worth living in?",
  contributions: "Bring a skill, or the willingness to discover one. Every person matters.",
  stewardship: "Help ask how resources can serve a community without buying control.",
  final: "Bring an idea, a skill, a question, or the willingness to help shape it."
}
