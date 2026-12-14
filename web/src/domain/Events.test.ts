import { describe, expect, it } from "vitest"
import { EVENT_LIMITS, eventProblems, type NewEvent, safeLink } from "./Events.ts"

const now = 1_800_000_000
const draft = (extra: Partial<NewEvent> = {}): NewEvent => ({
  title: "A curious walk",
  description: "",
  type: "Meetup",
  isVirtual: false,
  startsAt: now + 3600,
  endsAt: null,
  link: "",
  ...extra
})
const fields = (extra: Partial<NewEvent>) => eventProblems(draft(extra), now).map((p) => p.field)

describe("a new event's checks", () => {
  it("refuses text that would read differently from what it says", () => {
    // Bidi overrides and isolates, C1 controls, separators and unpaired
    // surrogates, in the title and the description.
    for (const odd of ["‮", "⁧", "\u0085", " ", "\ud800", "\udc00x"]) {
      expect(fields({ title: `Walk ${odd}here` })).toEqual(["title"])
      expect(fields({ description: `Meet ${odd}here` })).toEqual(["description"])
    }
    // Emoji (surrogate pairs and joiners), right-to-left text and its marks
    // are fine.
    expect(fields({ title: "Walk \u{1F9D1}‍\u{1F91D}‍\u{1F9D1} together" })).toEqual([])
    expect(fields({ title: "טיול ‏2026" })).toEqual([])
  })

  it("needs a title with visible characters", () => {
    expect(fields({ title: "​​​​" })).toEqual(["title"])
    expect(fields({ title: "a​​b" })).toEqual(["title"])
  })

  it("keeps links to http and https, as stored, within the limit", () => {
    expect(safeLink("JAVASCRIPT:alert(1)")).toBeNull()
    expect(safeLink(" javascript:alert(1)")).toBeNull()
    expect(safeLink("java\tscript:alert(1)")).toBeNull()
    expect(safeLink("data:text/html,x")).toBeNull()
    expect(safeLink("//example.org")).toBeNull()
    expect(safeLink("https://example.org/‮gnp.exe")).toBeNull()
    expect(safeLink("HTTPS://Example.ORG/a b")).toBe("https://example.org/a%20b")
    // Short as typed, but too long once percent-encoded.
    const long = `https://example.org/${"é".repeat(200)}`
    expect(long.length).toBeLessThan(EVENT_LIMITS.link)
    expect(safeLink(long)).toBeNull()
    expect(fields({ link: long })).toEqual(["link"])
  })
})
