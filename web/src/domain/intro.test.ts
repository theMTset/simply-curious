import { expect, it } from "vitest"
import { holdFor, nextStanza, stanzas } from "./intro.ts"

it("holds longer stanzas longer, within bounds", () => {
  expect(holdFor("Short.")).toBe(2500)
  expect(holdFor(stanzas[3])).toBeGreaterThan(holdFor(stanzas[1]))
  expect(holdFor("word ".repeat(100))).toBe(6000)
})

it("ends after the last stanza", () => {
  expect(nextStanza(0)).toBe(1)
  expect(nextStanza(stanzas.length - 1)).toBeNull()
})
