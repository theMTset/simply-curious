import { describe, expect, it } from "vitest"
import { excerptOf, parseInline, parseOpinion, safeHref } from "./opinionText.ts"

describe("the opinion article format", () => {
  it("reads headings, paragraphs, quotations, lists and dividers", () => {
    const blocks = parseOpinion("# Title line\n\nFirst line\nsame paragraph.\n\n> Quoted\n\n- one\n- two\n\n1. first\n\n---\n\n### Small")
    expect(blocks.map((b) => b.type)).toEqual(["h2", "p", "quote", "ul", "ol", "hr", "h3"])
    expect(blocks[1]).toEqual({ type: "p", inlines: [{ type: "text", text: "First line same paragraph." }] })
  })

  it("keeps Matt's one emphasis and curly quotes as written", () => {
    expect(parseInline("Not “nothing matters,” but Nothing *really matters*.")).toEqual([
      { type: "text", text: "Not “nothing matters,” but Nothing " },
      { type: "em", children: [{ type: "text", text: "really matters" }] },
      { type: "text", text: "." }
    ])
  })

  it("never turns text into markup, and links only to http and https", () => {
    const inlines = parseInline("<script>x</script> [a](javascript:alert(1)) [b](https://example.com/x) snake_case_name")
    expect(inlines.filter((i) => i.type === "link")).toEqual([{ type: "link", href: "https://example.com/x", text: "b" }])
    expect(inlines[0]).toEqual({ type: "text", text: "<script>x</script> [a](javascript:alert(1)) " })
    expect(safeHref("data:text/html,hi")).toBeNull()
    expect(safeHref("https://user:pw@example.com")).toBeNull()
    expect(parseOpinion("![img](https://example.com/a.png)").flatMap((b) => "inlines" in b ? b.inlines : []).some((i) => i.type === "link"))
      .toBe(true) // shown as a link to the picture, never the picture
  })

  it("refuses obfuscated, relative and non-web link schemes", () => {
    for (
      const href of [
        " javascript:alert(1)",
        "JaVaScRiPt:alert(1)",
        "java\tscript:alert(1)",
        "java\nscript:alert(1)",
        "\u0000javascript:alert(1)",
        "\u200bjavascript:alert(1)",
        "&#106;avascript:alert(1)",
        "javascript&colon;alert(1)",
        "vbscript:msgbox(1)",
        "data:text/html;base64,PHNjcmlwdD4=",
        "file:///etc/passwd",
        "//evil.example",
        "\\\\evil.example",
        "/\\evil.example",
        "/relative",
        "https://"
      ]
    ) expect(safeHref(href), JSON.stringify(href)).toBeNull()
    // A quote can't leave the attribute: the link keeps its text as text.
    expect(parseInline('[x](https://a.example" onclick="y) [<b onmouseover=1>](https://a.example/<p>)')).toEqual([
      { type: "text", text: '[x](https://a.example" onclick="y) ' },
      { type: "link", href: "https://a.example/%3Cp%3E", text: "<b onmouseover=1>" }
    ])
  })

  it("makes a plain excerpt from the first paragraph", () => {
    expect(excerptOf("## Head\n\nSome **bold** words.")).toBe("Some bold words.")
    expect(excerptOf(`${"word ".repeat(100)}`).length).toBeLessThanOrEqual(221)
  })
})
