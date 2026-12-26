import { assert, layer } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { HtmlLocator, HtmlPlay, TestGlobalEvents, TestMediaQueries } from "effect/ui/html/testing"
import { Locator, TestHost } from "effect/ui/testing"
import { fileSize, mobiusPage as copy, mobiusSectionTitles, plainText } from "#domain/mobiusPage"
import { MobiusPage } from "./MobiusPage.ts"
import { STRIP_ANIMATION_CAPTION, STRIP_ANIMATION_LABEL } from "./MobiusStripAnimation.ts"

// The Möbius featured page mounted for real (no WebGL on TestHost: the
// rings' frame and button are there, the drawing isn't).
const PlayTest = Layer.mergeAll(TestMediaQueries.layer, TestGlobalEvents.layer).pipe(Layer.provideMerge(TestHost.layer()))

layer(PlayTest, { buildPerTest: true })("MobiusPage", (it) => {
  it.effect("has its title, the approved sections in order, and no gcd", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusPage, {})
      yield* play.expect(HtmlLocator.role("heading", { name: "The many sides of Möbius", level: 1 })).toExist()
      yield* play.expect(HtmlLocator.role("link", { name: "All featured articles" })).toHaveAttribute("href", "/archive/featured")
      const h2s = HtmlLocator.queryAllByRole(play.root.container, "heading")
        .filter((n) => n.tag === "h2")
        .map((n) => HtmlLocator.nameOf(play.root.container, n))
      assert.deepStrictEqual(h2s, [
        "One side, one edge",
        "Make one yourself",
        "Print your own",
        "A little history",
        "Surprises when you cut it",
        "More than two sides",
        "What it means here",
        "Listen",
        "Related"
      ])
      assert.deepStrictEqual(h2s, [...mobiusSectionTitles])
      for (const title of h2s) yield* play.expect(HtmlLocator.role("region", { name: title })).toExist()
      const text = play.root.text()
      assert.notMatch(text, /gcd/i)
      assert.notInclude(text, "Twist an n-sided ring")
      assert.notInclude(text, "Notes for Matt")
      assert.include(text, plainText(copy.history.paragraphs[1]!))
      assert.include(text, plainText(copy.moreSides.paragraphs[3]!))
      // Matt, 2026-12-18: "I want them both to say when we are one", as the templates do.
      assert.include(text, "And when we are one, we cannot be divided.")
      assert.notInclude(text, "when we're whole")
    }))

  it.effect("ends Make one yourself with the making-of animation and its caption", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusPage, {})
      const make = HtmlLocator.role("region", { name: "Make one yourself" })
      yield* play.expect(HtmlLocator.role("img", { name: STRIP_ANIMATION_LABEL }).pipe(Locator.inside(make))).toExist()
      assert.match(STRIP_ANIMATION_LABEL, /cut a strip out of a sheet of paper/)
      assert.match(STRIP_ANIMATION_LABEL, /minus signs on one face and plus signs on the other/)
      assert.match(STRIP_ANIMATION_LABEL, /whole strip gets a half twist along its length/)
      assert.match(STRIP_ANIMATION_LABEL, /taped together into a loop, minus signs on one lap and plus signs on the other/)
      assert.match(STRIP_ANIMATION_LABEL, /scissors start to cut along the dashed line down the middle of the loop\.$/)
      const caption = play.root.get(Locator.tag("figcaption").pipe(Locator.inside(make)))
      assert.strictEqual(Locator.textOf(caption), STRIP_ANIMATION_CAPTION)
      assert.strictEqual(STRIP_ANIMATION_CAPTION, "Cut, twist, join. Then try cutting along the dashed line.")
      // One picture: the drawing's parts are inside the img, with nothing of
      // their own for a screen reader.
      const svg = play.root.get(Locator.tag("svg").pipe(Locator.inside(make)))
      assert.strictEqual(svg.attrs?.["role"], "img")
      assert.strictEqual(play.root.all(Locator.tag("title").pipe(Locator.inside(make))).length, 0)
    }))

  it.effect("offers the four templates, each with a preview and two PDFs", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusPage, {})
      const print = HtmlLocator.role("region", { name: "Print your own" })
      yield* play.expect(Locator.text(copy.print.intro).pipe(Locator.inside(print))).toExist()
      // Two-sided sheets (Matt, 2026-12-23): no folding, a long-edge flip.
      assert.include(copy.print.intro, "double-sided, flipping on the long edge")
      assert.notInclude(copy.print.intro, "fold")
      const cards = play.root.all(Locator.className("mobius-print-card"))
      assert.strictEqual(cards.length, 4)
      const titles = ["One side", "Opposite sides", "One whole", "The other side"]
      for (const title of titles) {
        yield* play.expect(HtmlLocator.role("heading", { name: title, level: 3 }).pipe(Locator.inside(print))).toExist()
      }
      const previews = play.root.all(Locator.className("mobius-print-preview"))
      assert.strictEqual(previews.length, 4)
      previews.forEach((img, i) => {
        assert.strictEqual(img.attrs?.["src"], copy.print.templates[i]!.preview)
        assert.include(img.attrs?.["alt"], `The “${titles[i]}” sheet`)
        assert.include(img.attrs?.["alt"], "When we are one, we cannot be divided.")
        assert.strictEqual(img.attrs?.["width"], "480")
        assert.strictEqual(img.attrs?.["height"], "621")
        assert.strictEqual(img.attrs?.["loading"], "lazy")
      })
      assert.include(previews[1]!.attrs?.["alt"], "The masculine and the feminine")
      const links = play.root.all(Locator.className("mobius-download"))
      const expected = [
        ["mobius-strip-1-one-side", "One side"],
        ["mobius-strip-2-opposite-sides", "Opposite sides"],
        ["mobius-strip-3-one-whole", "One whole"],
        ["mobius-strip-4-the-other-side", "The other side"]
      ].flatMap(([file, title]) => [[`/downloads/mobius/${file}-letter.pdf`, `${title}, US Letter`], [`/downloads/mobius/${file}-a4.pdf`, `${title}, A4`]])
      assert.deepStrictEqual(links.map((a) => a.attrs?.["href"]), expected.map(([href]) => href))
      links.forEach((a, i) => {
        assert.isDefined(a.attrs?.["download"])
        assert.strictEqual(a.attrs?.["type"], "application/pdf")
        assert.match(Locator.textOf(a), /^(US Letter|A4) \(PDF, \d+ KB\)$/)
        assert.strictEqual(a.attrs?.["aria-label"], `${expected[i]![1]} (PDF, ${Locator.textOf(a).match(/(\d+ KB)/)![1]})`)
      })
      assert.strictEqual(Locator.textOf(links[0]!), `US Letter (PDF, ${fileSize(copy.print.templates[0]!.letter.bytes)})`)
      yield* play.expect(HtmlLocator.role("link", { name: "Opposite sides, A4 (PDF, 57 KB)" }).pipe(Locator.inside(print))).toExist()
    }))

  it.effect("numbers the steps, lists the cuts, and sets Escher's title as a cite", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusPage, {})
      const steps = play.root.all(Locator.tag("li").pipe(Locator.inside(Locator.tag("ol"))))
      assert.deepStrictEqual(steps.map(Locator.textOf), [...copy.makeOne.steps])
      const cuts = play.root.all(Locator.tag("li").pipe(Locator.inside(Locator.className("mobius-cuts"))))
      assert.strictEqual(cuts.length, 2)
      assert.match(Locator.textOf(cuts[0]!), /^Cut it along the middle line, and it doesn't fall into two loops\./)
      assert.strictEqual(Locator.textOf(play.root.get(Locator.tag("cite"))), "Möbius Strip II")
    }))

  it.effect("shows the rings in More than two sides, then the how-to line", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusPage, {})
      const more = HtmlLocator.role("region", { name: "More than two sides" })
      yield* play.expect(HtmlLocator.role("button", { name: "Open the Möbius rings full screen" }).pipe(Locator.inside(more))).toExist()
      yield* play.expect(HtmlLocator.role("img", { name: /^A ring with a 4-sided cross-section/ }).pipe(Locator.inside(more))).toExist()
      yield* play.expect(Locator.text(copy.moreSides.howTo).pipe(Locator.inside(more))).toExist()
      assert.include(copy.moreSides.howTo, "double-tap (or double-click) to split or rejoin")
    }))

  it.effect("offers Matt's two songs, loading nothing until played", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusPage, {})
      const listen = HtmlLocator.role("region", { name: "Listen" })
      yield* play.expect(
        Locator.text(
          "I made these two songs with AI. They're about Möbius strips, and they're my way of expressing my philosophy of them. Listen if you'd like."
        ).pipe(Locator.inside(listen))
      ).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Play With the Story", level: 3 })).toExist()
      yield* play.expect(HtmlLocator.role("heading", { name: "Play With the Story 2", level: 3 })).toExist()
      const players = play.root.all(Locator.tag("audio"))
      assert.strictEqual(players.length, 2)
      const titled = players.map((audio) => Locator.textOf(play.root.get(Locator.attr("id", audio.attrs!["aria-labelledby"]!))))
      assert.deepStrictEqual(titled, ["Play With the Story", "Play With the Story 2"])
      for (const audio of players) {
        assert.strictEqual(audio.attrs?.["preload"], "none")
        assert.isDefined(audio.attrs?.["controls"])
      }
      const sources = play.root.all(Locator.tag("source"))
      assert.deepStrictEqual(sources.map((s) => s.attrs?.["src"]), [
        "/audio/mobius/play-with-the-story.mp3",
        "/audio/mobius/play-with-the-story-2.mp3"
      ])
      assert.deepStrictEqual(sources.map((s) => s.attrs?.["type"]), ["audio/mpeg", "audio/mpeg"])
    }))

  it.effect("links to the home page's rings, Sacred Geometry and the I Ching", () =>
    Effect.gen(function*() {
      const play = yield* HtmlPlay.make(MobiusPage, {})
      const related = HtmlLocator.role("region", { name: "Related" })
      yield* play.expect(HtmlLocator.role("link", { name: "One side, one whole" }).pipe(Locator.inside(related))).toHaveAttribute("href", "/#whole")
      yield* play.expect(HtmlLocator.role("link", { name: "Sacred Geometry" }).pipe(Locator.inside(related))).toHaveAttribute("href", "/archive/featured/sacred-geometry")
      yield* play.expect(HtmlLocator.role("link", { name: "I Ching" }).pipe(Locator.inside(related))).toHaveAttribute("href", "/archive/featured/i-ching")
    }))
})
