// The words of the Möbius featured page (/archive/featured/mobius), as Matt
// approved them (2026-12-18, "go with the text however it was"), from
// briefs/mobius-featured-draft.md. Plain data, so the words can be edited
// here without touching the page, and tests can import them. The face rule
// is said in words: the page never shows the gcd formula.

// A run of text inside a paragraph or list item: plain, bold or a title
// (a work's title, set in italics as a <cite>).
export type Inline = string | { readonly strong: string } | { readonly cite: string }
export type Paragraph = ReadonlyArray<Inline>

// Where a related link goes. The page turns these into AppRoute hrefs.
export type RelatedTarget = "home-whole" | "sacred-geometry" | "i-ching"

export interface PrintFile {
  readonly href: string
  readonly bytes: number
}

export interface PrintTemplate {
  readonly id: string
  readonly title: string
  readonly preview: string
  readonly alt: string
  readonly letter: PrintFile
  readonly a4: PrintFile
}

// A download's size as the page shows it: "52 KB" (1 KB = 1024 bytes).
export const fileSize = (bytes: number): string =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`

export const mobiusPage = {
  eyebrow: "Featured",
  title: "The many sides of Möbius",
  oneSide: {
    id: "mobius-one-side",
    title: "One side, one edge",
    paragraphs: [
      [
        "Take a strip of paper. It has two sides, a front and a back, and two edges. Now give one end a half twist and join it to the other end. What you're holding is a Möbius strip, and it has only one side and one edge."
      ],
      [
        "That sounds impossible until you try it. In a symbol of things that look like opposites, it shows two sides that turn out to be one surface."
      ]
    ] as ReadonlyArray<Paragraph>
  },
  makeOne: {
    id: "mobius-make-one",
    title: "Make one yourself",
    steps: [
      "Cut a strip of paper, about two fingers wide and a forearm long.",
      "Give one end a half twist and tape the ends together.",
      "Put a pencil in the middle of the strip and draw a line along it without lifting the pencil."
    ],
    after: [
      [
        "You come back to where you started, and the line runs along \"both\" sides. Run a finger along the edge and the same thing happens: there is only one edge."
      ]
    ] as ReadonlyArray<Paragraph>
  },
  // "Print your own" (Matt, 2026-12-18: "go with the templates"): the four
  // sheets from briefs/mobius-templates/, as PDFs in public/downloads/mobius/
  // with previews in public/articles/mobius/ (480 × 621 WebP, page 1 of the
  // Letter sheets). Each PDF is two pages for double-sided printing (Matt,
  // 2026-12-23): page 1 the − side with the cut line, page 2 the + side,
  // which lands behind the strip when the printer flips on the long edge.
  // `bytes` is each file's size; MobiusPage.files.test.ts checks it.
  print: {
    id: "mobius-print",
    title: "Print your own",
    intro:
      "Print a sheet double-sided, flipping on the long edge, so the + side lands behind the − side. Cut out the strip along the line on the − side, give it a half twist and tape the squares together. Each sheet has the steps on it.",
    previewSize: { width: 480, height: 621 },
    templates: [
      {
        id: "one-side",
        title: "One side",
        preview: "/articles/mobius/mobius-strip-1-one-side-preview.webp",
        alt:
          "The “One side” sheet, page 1: a long strip printed corner to corner, with “A Möbius strip has only one side. Life is an Experiment. Let’s test it.” along its − side, and the steps beside it. Page 2 prints the + side on the back: “When we are one, we cannot be divided.”",
        letter: { href: "/downloads/mobius/mobius-strip-1-one-side-letter.pdf", bytes: 58083 },
        a4: { href: "/downloads/mobius/mobius-strip-1-one-side-a4.pdf", bytes: 58731 }
      },
      {
        id: "opposite-sides",
        title: "Opposite sides",
        preview: "/articles/mobius/mobius-strip-2-opposite-sides-preview.webp",
        alt:
          "The “Opposite sides” sheet, page 1: a long strip printed corner to corner, with “The masculine and the feminine, the dark and the light, the positive and the negative” along its − side, and the steps beside it. Page 2 prints the + side on the back: “turn out to be one surface. When we are one, we cannot be divided.”",
        letter: { href: "/downloads/mobius/mobius-strip-2-opposite-sides-letter.pdf", bytes: 57748 },
        a4: { href: "/downloads/mobius/mobius-strip-2-opposite-sides-a4.pdf", bytes: 58475 }
      },
      {
        id: "one-whole",
        title: "One whole",
        preview: "/articles/mobius/mobius-strip-3-one-whole-preview.webp",
        alt:
          "The “One whole” sheet, page 1: a long strip printed corner to corner, with “However many sides you start with, they can all come together as one whole.” along its − side, and the steps beside it. Page 2 prints the + side on the back: “When we are one, we cannot be divided.”",
        letter: { href: "/downloads/mobius/mobius-strip-3-one-whole-letter.pdf", bytes: 57635 },
        a4: { href: "/downloads/mobius/mobius-strip-3-one-whole-a4.pdf", bytes: 58211 }
      },
      {
        id: "the-other-side",
        title: "The other side",
        preview: "/articles/mobius/mobius-strip-4-the-other-side-preview.webp",
        alt:
          "The “The other side” sheet, page 1: a long strip printed corner to corner, with “It isn’t about hiding one side, or cutting it away.” along its − side, and the steps beside it. Page 2 prints the + side on the back: “It’s about accepting it as part of the same whole. When we are one, we cannot be divided.”",
        letter: { href: "/downloads/mobius/mobius-strip-4-the-other-side-letter.pdf", bytes: 57765 },
        a4: { href: "/downloads/mobius/mobius-strip-4-the-other-side-a4.pdf", bytes: 58531 }
      }
    ] as ReadonlyArray<PrintTemplate>
  },
  history: {
    id: "mobius-history",
    title: "A little history",
    paragraphs: [
      [
        "The German mathematicians August Ferdinand Möbius and Johann Benedict Listing found the strip independently in 1858. It became one of the first examples in topology, the study of the properties a shape keeps when you bend or stretch it without tearing."
      ],
      [
        "Since then it has turned up far from mathematics. The recycling symbol is often drawn as a Möbius strip. Some conveyor belts are made with a half twist so that both \"sides\" wear evenly, since there is really only one. The artist M. C. Escher drew ants walking an endless path along one in ",
        { cite: "Möbius Strip II" },
        " (1963)."
      ]
    ] as ReadonlyArray<Paragraph>
  },
  surprises: {
    id: "mobius-surprises",
    title: "Surprises when you cut it",
    items: [
      [
        { strong: "Cut it along the middle line" },
        ", and it doesn't fall into two loops. You get one loop, twice as long, and this one has two sides."
      ],
      [
        { strong: "Cut it a third of the way in from the edge" },
        ", going round twice, and you get two loops linked together: a Möbius strip like the first, and a longer two-sided loop."
      ]
    ] as ReadonlyArray<Paragraph>,
    after: [["What you expect from two sides doesn't hold for one."]] as ReadonlyArray<Paragraph>
  },
  moreSides: {
    id: "mobius-more-sides",
    title: "More than two sides",
    paragraphs: [
      [
        "A paper strip starts with two sides. But a ring can start with more. Picture a ring whose cross-section is a triangle, a square or a pentagon, so it has three, four or five flat faces running around it. Before closing it, twist it by part of a turn."
      ],
      [
        "If you twist it just right, each face runs into the next one as it goes around, and all of them join into a single face. If the twist doesn't fit, they join into a few faces instead of one. For example, a four-sided ring twisted a quarter turn has one face. Twisted a half turn, it has two."
      ],
      [
        "(Strictly, these rings are solids, not thin strips. What joins into one is their faces, the same way the paper strip's two sides join.)"
      ],
      [
        "The ring below starts with four sides and the twist that joins them into one. Tap it to open it, then try other numbers of sides and other twists, and watch the count of faces in the middle change. Try ",
        { strong: "Split" },
        ", which cuts the ring from its centre out to each face. A ring with one face holds together in one piece. A ring with several faces comes apart into that many pieces."
      ]
    ] as ReadonlyArray<Paragraph>,
    // Under the rings, in italics. The gesture names are the rings' own
    // (GESTURES_TOUCH / GESTURES_MOUSE, the "?" button "Show the gestures").
    howTo:
      "How to use it: drag to turn the ring, pinch or scroll to zoom, and double-tap (or double-click) to split or rejoin it. The ? button lists the gestures."
  },
  meaning: {
    id: "mobius-meaning",
    title: "What it means here",
    paragraphs: [
      [
        "On Simply Curious, the Möbius strip is a symbol for the work in ourselves. The masculine and the feminine, the dark and the light, the positive and the negative can look like opposite sides. Followed far enough, they turn out to be one surface."
      ],
      [
        "That changes what the work is. It isn't about hiding one side, or cutting it away. It's about accepting it as part of the same whole. However many sides we start with, they can come together as one. And when we are one, we cannot be divided."
      ]
    ] as ReadonlyArray<Paragraph>
  },
  // Matt's two songs (2026-12-18), in public/audio/mobius/. His file named
  // "Play With the Story 1" is the one titled 2.
  listen: {
    id: "mobius-listen",
    title: "Listen",
    intro:
      "I made these two songs with AI. They're about Möbius strips, and they're my way of expressing my philosophy of them. Listen if you'd like.",
    songs: [
      { id: "mobius-song-1", title: "Play With the Story", src: "/audio/mobius/play-with-the-story.mp3" },
      { id: "mobius-song-2", title: "Play With the Story 2", src: "/audio/mobius/play-with-the-story-2.mp3" }
    ]
  },
  related: {
    id: "mobius-related",
    title: "Related",
    links: [
      { to: "home-whole", label: "One side, one whole", after: ", on the home page" },
      { to: "sacred-geometry", label: "Sacred Geometry", after: "" },
      { to: "i-ching", label: "I Ching", after: "" }
    ] as ReadonlyArray<{ readonly to: RelatedTarget; readonly label: string; readonly after: string }>
  }
} as const

// The page's section headings, in order (the h2s).
export const mobiusSectionTitles: ReadonlyArray<string> = [
  mobiusPage.oneSide.title,
  mobiusPage.makeOne.title,
  mobiusPage.print.title,
  mobiusPage.history.title,
  mobiusPage.surprises.title,
  mobiusPage.moreSides.title,
  mobiusPage.meaning.title,
  mobiusPage.listen.title,
  mobiusPage.related.title
]

// A paragraph's words without the markup, as a reader sees them.
export const plainText = (paragraph: Paragraph): string =>
  paragraph.map((part) => typeof part === "string" ? part : "strong" in part ? part.strong : part.cite).join("")
