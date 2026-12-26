// The text of the featured reference pages, as the old site had it. Only the
// featured page (loaded on demand) imports this module.
const revision = "a43040e28a43dadf629cf7e98f0252bc15f6cd87"
export const seedSource = `https://github.com/simply-curious/website/blob/${revision}/planning/seed-content.md#L368-L382`
export const ontologySource = `https://github.com/simply-curious/website/blob/${revision}/planning/taxonomy-ontology-spec.md`

export const humanDesignInventory = [
 {group:'System',name:'Human Design — The System',id:'b28c4f81-127d-48ce-a0d8-1f665ac88599'},
 {group:'Types',name:'Human Design — Generator Type',id:'93e734c9-3d44-4840-907d-7829482ed621'},
 {group:'Types',name:'Human Design — Manifesting Generator Type',id:'f1ffb24d-0036-4255-a0e3-d9096e77c9ba'},
 {group:'Types',name:'Human Design — Projector Type',id:'c3120473-ace9-43dd-a639-a4f8a3a7eaf1'},
 {group:'Types',name:'Human Design — Manifestor Type',id:'a8b543a1-ee73-488f-8a0c-3aacc729986d'},
 {group:'Types',name:'Human Design — Reflector Type',id:'e0ff09d7-4148-47fd-9110-b6640ddc845c'},
 {group:'Authorities',name:'Human Design — Emotional Authority',id:'09accffe-838b-48a0-9a23-635cd4bc25d8'},
 {group:'Authorities',name:'Human Design — Sacral Authority',id:'96dc4df1-df19-44d1-8312-ff15cae4529a'},
 {group:'Authorities',name:'Human Design — Splenic Authority',id:'7dac7c5c-b77d-4b6b-9437-5d58783b39e7'},
 {group:'Authorities',name:'Human Design — Self-Projected Authority',id:'608d347c-149b-4ca1-813e-31798b338dba'},
 {group:'Authorities',name:'Human Design — Mental Projector Authority',id:'5e396274-9fd7-47ce-9728-99c2cfa1cc6d'},
 {group:'Authorities',name:'Human Design — Lunar Authority (Reflector)',id:'15e714a4-1761-494a-91e4-0ae68996a063'},
 {group:'Structures and definition',name:'Human Design — The 64 Gates',id:'cbd64738-8a43-4005-8fc2-74a273d7489b'},
 {group:'Structures and definition',name:'Human Design — Definition Types (Single, Split, Triple Split, Quadruple)',id:'41bf71e8-2859-45bc-a8cb-ba1b6426e6fe'},
] as const

export const constituentSystems = [
  { name: "I Ching", href: "/archive/featured/i-ching" },
  { name: "Astrology", href: "/archive/featured/astrology" },
  { name: "Kabbalah", href: "/archive/featured/kabbalah" },
  { name: "Chakra System", href: "/archive/featured/chakra-system" }
] as const

export interface ReferencePage {
  readonly introduction: string
  readonly provenance: string
  readonly sources: ReadonlyArray<{ readonly label: string; readonly url: string }>
}

const sourceNotes = "Original local-review introduction from supplied primary-source notes (2026-10-24), not recovered website copy."

export const referencePages = {
'human-design':{
  introduction:'Human Design is a birth-based symbolic system that combines elements of astrology, the I Ching, Kabbalah and chakras.',
  provenance:'Full generated/revised D1 draft, review-only; exact Markdown and correction provenance retained separately.',
  sources:[
   {label:'Jovian Archive — What is Human Design?',url:'https://jovianarchive.com/pages/what-is-human-design'},
   {label:'Jovian Archive — Type and Strategy',url:'https://jovianarchive.com/pages/type-and-strategy-in-human-design'},
  ],
 },
astrology:{
  introduction:'Astrology is a chart-based interpretive practice that uses symbols such as signs, planets and houses. Astrology University’s study guidance introduces that vocabulary and different approaches to chart interpretation. Here the useful starting point is how a practitioner organizes a reading: which symbols are being used, how they are interpreted together and which tradition or teaching framework is being followed. The links below are learning references, not a recommendation to buy a course. This page treats astrology as its own practice; its inclusion among Human Design’s ingredients does not make the two systems interchangeable.',
  provenance:sourceNotes,
  sources:[
   {label:'Astrology University — Beginning astrology guidelines',url:'https://www.astrologyuniversity.com/beginning-astrology-guidelines/'},
   {label:'Astrology University — Programs of study',url:'https://www.astrologyuniversity.com/programs-of-study/'},
  ],
 },
kabbalah:{
  introduction:'Kabbalah refers to Jewish mystical literature and traditions, not simply to one ingredient in a modern synthesis. Sefaria’s Kabbalah collection offers a route into a library of diverse historical works. A useful introduction therefore begins with texts and their Jewish setting: identify the work, its terminology and the context in which it is read, rather than treating every use of “Kabbalah” as the same teaching. The collection link is a place to explore those sources directly. Human Design also names Kabbalah among its ingredients; that modern adaptation should be distinguished from the traditions and literature themselves.',
  provenance:sourceNotes,
  sources:[{label:'Sefaria — Kabbalah library',url:'https://www.sefaria.org/texts/Kabbalah'}],
 },
"muscle-testing": {
    introduction:
      "Muscle testing is how David Hawkins asked the body his questions, and it is how Simply Curious asks them too. You hold a statement in mind while someone presses gently and steadily on your outstretched arm, or you sway, or you test with your own fingers. A strong response means yes; a weak one means no. The method comes from applied kinesiology, which George Goodheart developed in the 1960s, and John Diamond carried it further before Hawkins used it to map consciousness. We keep the same Strong and Weak responses and add one step: the statement stays sealed in an envelope until your reading is done, so your mind can't steer the answer. Practice with the practice deck until your readings line up with Hawkins' levels, then add your own readings to the archive.",
    provenance: "Written for Simply Curious in December 2026, building on Hawkins' published work.",
    sources: [
      { label: "ICAK — Applied kinesiology", url: "https://www.icak.com/applied-kinesiology/" },
      { label: "ICAK-USA — Frequently asked questions", url: "https://icakusa.com/faq/" }
    ]
  },
  hawkins: {
    introduction:
      "David R. Hawkins (1927–2012) was a psychiatrist and teacher who spent decades calibrating levels of consciousness with muscle testing. His Map of Consciousness, set out in Power vs. Force, places human experience on a scale from 1 to 1,000: from shame and guilt near the bottom, through courage at 200, where force gives way to power, and on through love, joy and peace toward enlightenment. Simply Curious starts from his work. Reading Power vs. Force is the first step for everyone who joins in. From there we retest what he found, together and in the open: each statement is tested blind, and many people test the same statement, so every reading can stand beside his published level. Where our readings meet his, his map grows clearer; where they differ, we have a new question to explore. Reading by reading, his map grows into a searchable archive built by many hands.",
    provenance: "Written for Simply Curious in December 2026, building on Hawkins' published work.",
    sources: [{ label: "Veritas Publishing — Map of Consciousness", url: "https://veritaspub.com/map-of-consciousness/" }]
  },
} as const satisfies Record<string, ReferencePage>
