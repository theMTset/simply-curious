import { describe, expect, it } from "vitest"
import type { Article } from "./Article.ts"
import { decodeStored, edit, EditRefused, fields, isEditOf, recoveryJson, safeLink, SOURCE_REVISION } from "./editor.ts"

const article: Article = {
  id: "awe",
  slug: "awe",
  title: "Awe",
  summary: "A feeling of vastness.",
  category: "c",
  subcategory: "s",
  aliases: "",
  kind: "ordinary",
  blocks: [
    { kind: "heading", level: 2, children: [{ kind: "text", text: "What it is" }] },
    {
      kind: "paragraph",
      children: [
        { kind: "text", text: "See " },
        { kind: "link", url: "https://example.org/awe", children: [{ kind: "em", children: [{ kind: "text", text: "this" }] }] }
      ]
    },
    { kind: "list", items: [[{ kind: "text", text: "One" }]] },
    { kind: "figure", id: "f1", path: "x", alt: "A mountain.", caption: "Big." }
  ]
}

describe("the topic editor's document rules", () => {
  it("lists every editable leaf in reading order", () => {
    expect(fields(article).map((f) => f.path.join("."))).toEqual([
      "summary",
      "blocks.0.level",
      "blocks.0.children.0.text",
      "blocks.1.children.0.text",
      "blocks.1.children.1.url",
      "blocks.1.children.1.children.0.children.0.text",
      "blocks.2.ordered",
      "blocks.2.items.0.0.text",
      "blocks.3.alt",
      "blocks.3.caption"
    ])
  })

  it("applies an edit without touching the original", () => {
    const next = edit(article, ["blocks", 1, "children", 0, "text"], "Look at ")
    expect((next.blocks[1] as unknown as { children: Array<{ text: string }> }).children[0]!.text).toBe("Look at ")
    expect((article.blocks[1] as unknown as { children: Array<{ text: string }> }).children[0]!.text).toBe("See ")
    expect(edit(article, ["blocks", 0, "level"], "3").blocks[0]).toMatchObject({ level: 3 })
    expect(edit(article, ["blocks", 2, "ordered"], "true").blocks[2]).toMatchObject({ ordered: true })
    expect(edit(edit(article, ["blocks", 2, "ordered"], "true"), ["blocks", 2, "ordered"], "absent").blocks[2]).not.toHaveProperty("ordered")
  })

  it("refuses structure, unknown choices and unsafe links", () => {
    expect(() => edit(article, ["title"], "New")).toThrow(EditRefused)
    expect(() => edit(article, ["blocks", 3, "path"], "y")).toThrow(EditRefused)
    expect(() => edit(article, ["blocks", 0, "level"], "4")).toThrow(EditRefused)
    expect(() => edit(article, ["blocks", 1, "children", 1, "url"], "javascript:alert(1)")).toThrow(EditRefused)
    expect(safeLink("https://user:pw@example.org")).toBe(false)
    expect(safeLink("#/archive/page/awe")).toBe(true)
    expect(safeLink("#/settings")).toBe(false)
  })

  it("accepts a stored copy that only changes editable text", () => {
    const saved = edit(article, ["summary"], "Vast.")
    expect(isEditOf(saved, article)).toBe(true)
    expect(isEditOf({ ...saved, title: "Other" }, article)).toBe(false)
    const record = { schema: 1, articleId: "awe", sourceRevision: SOURCE_REVISION, sourceHash: "h", revision: 2, saved, draft: null }
    expect(decodeStored(JSON.stringify(record), article, "h")).toMatchObject({ ok: true, copy: { revision: 2 } })
    expect(decodeStored(JSON.stringify(record), article, "newer")).toMatchObject({ ok: false })
    expect(decodeStored(JSON.stringify({ ...record, saved: { ...saved, blocks: [] } }), article, "h")).toMatchObject({ ok: false })
    expect(decodeStored("{", article, "h")).toMatchObject({ ok: false })
  })

  it("writes recovery JSON with the pending field values", () => {
    const json = JSON.parse(recoveryJson({ hash: "h", revision: 1, document: article, pending: { "[\"summary\"]": "x" } }))
    expect(json).toMatchObject({ sourceHash: "h", expectedRevision: 1, uncommittedFieldValues: { "[\"summary\"]": "x" } })
  })
})
