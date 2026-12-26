import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { VIDEO_LOOK } from "./videoLook.ts"

describe("the take's colours", () => {
  it("are the site's dark theme tokens", () => {
    const css = readFileSync(new URL("../../styles.css", import.meta.url), "utf8")
    const dark = /:root\[data-theme="dark"\] \{([^}]*)\}/.exec(css)![1]!
    const token = (name: string) => new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i").exec(dark)![1]
    expect(VIDEO_LOOK).toEqual({ background: token("--bg"), qian: token("--gold"), kun: token("--strong"), title: token("--text-primary") })
  })
})
