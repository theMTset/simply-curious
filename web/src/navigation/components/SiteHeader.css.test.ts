import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// The menu sheet is position: fixed inside the header. A backdrop-filter on
// the header makes the header the sheet's containing box, so on a scrolled
// page (where the header blurs) the open sheet collapsed to nothing and only
// the scroll lock showed (Matt's phone, 2026-12-26). The open header drops it.
const css = readFileSync(new URL("./SiteHeader.css", import.meta.url), "utf8")

describe("the open menu sheet", () => {
  it("turns the header's blur off while the menu is open", () => {
    const open = css.match(/\.site-header\[data-menu-open\]\s*\{([^}]*)\}/)
    expect(open?.[1]).toMatch(/backdrop-filter:\s*none/)
  })
})
