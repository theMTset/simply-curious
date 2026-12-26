import { describe, expect, it } from "vitest"
import { migratedIds, parseWriting, readWritings, writingSql } from "./writings-migration.mjs"

describe("Matt's writings migration", () => {
  it("has every file in briefs/writings in a migration (run `npm run writings` after adding one)", () => {
    const done = migratedIds()
    for (const w of readWritings()) expect(done.has(w.id), w.id).toBe(true)
  })

  it("reads the front matter, drops a first heading that repeats the title, and quotes the SQL safely", () => {
    const w = parseWriting(
      "---\ntitle: It's here\nauthor: Matt Titchenal\ndate: 2026-12-18\nsubcategory: other\ncalibrate: yes\nstatus: draft\n---\n\n# It's here\n\nBody with 'quotes'.",
      "its-here"
    )
    expect(w).toMatchObject({ id: "its-here", title: "It's here", calibrate: true, draft: true, body: "Body with 'quotes'." })
    expect(writingSql(w)).toContain("'Body with ''quotes''.'")
    expect(writingSql(w)).toContain("'draft'")
    expect(() => parseWriting("no front matter", "x")).toThrow()
    // A picture's columns only where there's one, and never without its description.
    expect(writingSql(w)).not.toContain("image")
    const head = "---\ntitle: T\nauthor: A\nsubcategory: other\nimage: /opinion/x.png\n"
    expect(writingSql(parseWriting(`${head}image_alt: A sky.\n---\nBody`, "x"))).toContain("'/opinion/x.png', 'A sky.');")
    expect(() => parseWriting(`${head}---\nBody`, "x")).toThrow("image_alt")
  })
})
