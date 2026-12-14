import { describe, expect, it } from "vitest"
import { nextTheme, parseTheme } from "./theme.ts"

describe("theme", () => {
  it("flips", () => {
    expect(nextTheme("dark")).toBe("light")
    expect(nextTheme("light")).toBe("dark")
  })
  it("parses only known values", () => {
    expect(parseTheme("dark")).toBe("dark")
    expect(parseTheme("blue")).toBeNull()
    expect(parseTheme(null)).toBeNull()
  })
})
