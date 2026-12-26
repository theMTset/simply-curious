import { readdirSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// Dark is the default (Matt, 2026-12-25): the visitor's saved choice wins,
// else the browser's light or dark setting, else dark. Every dark rule in
// the site's stylesheets, and the sign-in page's own styles, says "unless
// the browser asks for light", never "when the browser asks for dark".
const src = new URL("../", import.meta.url)
const files = (dir: URL): Array<URL> =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(new URL(`${entry.name}/`, dir))
      : entry.name.endsWith(".css") ? [new URL(entry.name, dir)] : []
  )

describe("the dark default", () => {
  it("no stylesheet waits for the browser to ask for dark", () => {
    const sheets = files(src)
    expect(sheets.length).toBeGreaterThan(5)
    for (const sheet of sheets) {
      const css = readFileSync(sheet, "utf8")
      expect(css, sheet.pathname).not.toMatch(/prefers-color-scheme:\s*dark/)
    }
  })
  it("the site's colours turn dark unless the browser asks for light", () => {
    const css = readFileSync(new URL("styles.css", src), "utf8")
    expect(css).toContain("@media not all and (prefers-color-scheme: light) {\n  :root:not([data-theme=\"light\"]) {")
  })
  it("the sign-in page does the same", () => {
    const auth = readFileSync(new URL("server/Auth.ts", src), "utf8")
    expect(auth).not.toMatch(/prefers-color-scheme:\s*dark/)
    expect(auth).toContain("@media not all and (prefers-color-scheme:light)")
  })
  it("the theme button reads no preference as dark", () => {
    const toggle = readFileSync(new URL("components/ThemeToggle.ts", src), "utf8")
    expect(toggle).toContain('matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"')
  })
})
