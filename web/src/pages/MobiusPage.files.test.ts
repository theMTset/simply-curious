// The Möbius page's files on disk: the template PDFs and previews it links
// match what #domain/mobiusPage says (sizes, names), and the making-of
// animation moves only for people who haven't asked for reduced motion.
import { readFileSync, statSync } from "node:fs"
import { assert, describe, it } from "vitest"
import { fileSize, mobiusPage as copy } from "#domain/mobiusPage"

const publicFile = (href: string) => new URL(`../../public${href}`, import.meta.url)

describe("Möbius page files", () => {
  it("has every template PDF at the size the page shows", () => {
    for (const template of copy.print.templates) {
      for (const file of [template.letter, template.a4]) {
        const bytes = readFileSync(publicFile(file.href))
        assert.strictEqual(bytes.subarray(0, 5).toString("latin1"), "%PDF-", file.href)
        assert.strictEqual(bytes.length, file.bytes, file.href)
        // Two pages for double-sided printing: the − side, then the + side.
        const pdf = bytes.toString("latin1")
        assert.strictEqual(pdf.match(/\/Type\s*\/Page\b/g)?.length, 2, file.href)
        assert.match(pdf, /\/Count 2\b/, file.href)
      }
    }
    assert.strictEqual(fileSize(52616), "51 KB")
    assert.strictEqual(fileSize(2_200_000), "2.1 MB")
  })

  it("has small WebP previews, 480 × 621", () => {
    for (const template of copy.print.templates) {
      const path = publicFile(template.preview)
      assert.isBelow(statSync(path).size, 60 * 1024, template.preview)
      const head = readFileSync(path).subarray(0, 30)
      assert.strictEqual(head.subarray(0, 4).toString("latin1"), "RIFF")
      assert.strictEqual(head.subarray(8, 12).toString("latin1"), "WEBP")
      // Lossy VP8: the frame's width and height (14 bits each) at bytes 26-29.
      assert.strictEqual(head.subarray(12, 16).toString("latin1"), "VP8 ")
      assert.strictEqual(head.readUInt16LE(26) & 0x3fff, copy.print.previewSize.width)
      assert.strictEqual(head.readUInt16LE(28) & 0x3fff, copy.print.previewSize.height)
    }
  })

  it("animates the making-of only without reduced motion", () => {
    const css = readFileSync(new URL("./MobiusPage.css", import.meta.url), "utf8")
    const start = css.indexOf("@media (prefers-reduced-motion: no-preference) {")
    assert.isAbove(start, -1)
    const end = css.indexOf("\n}\n", start)
    const inside = css.slice(start, end)
    const outside = css.slice(0, start) + css.slice(end)
    assert.match(inside, /\.mobius-make-follow \{ animation:/)
    assert.match(inside, /\.mobius-make-twist-face\.mobius-make-twist-a \{ animation:/)
    // The old end-only flip is gone: the whole strip twists.
    assert.notMatch(css, /mobius-make-end\b/)
    assert.notMatch(outside, /\banimation\s*:/)
  })
})
