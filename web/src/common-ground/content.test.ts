import { describe, expect, it } from "vitest"
import { contentSections, copy, sections } from "./content.ts"

describe("Common Ground content", () => {
  it("splits the copy into sections, each starting at its heading, covering every block once", () => {
    for (const section of contentSections) {
      expect(section.blocks[0]).toMatchObject({ kind: "heading", text: section.heading })
    }
    const covered = contentSections.flatMap((s) => s.blocks.map((b) => b.id))
    // Everything but the opening title belongs to a section.
    expect(covered).toEqual(copy.slice(1).map((b) => b.id))
    expect(sections).toHaveLength(13)
  })
})
