// DEMO ONLY. Made-up statements for the blind-test demo on the home page.
// They are not secret and not real calibrations, so they may ship in the
// bundle. The real decks live only in D1 and the Worker; browser code never
// imports content/statements.json.
export const demoDeck = {
  id: "demo",
  title: "Demo deck",
  blurb: "Everyday moments, made up for this demo. There's no reference level and nothing is saved.",
  template: "In this demo, {thing} reads {dir} {n}.",
  items: [
    "a walk at dawn",
    "a cup of tea with a friend",
    "an hour of quiet reading",
    "a kind word to a stranger",
    "a garden after rain",
    "a long queue on a hot day"
  ]
} as const
