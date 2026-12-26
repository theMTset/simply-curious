import { assert, describe, it } from "@effect/vitest"
import { sidesOverflow } from "./sidesScroll.ts"

const row = (scrollLeft: number, clientWidth = 200, scrollWidth = 500) => ({ scrollLeft, clientWidth, scrollWidth })

describe("sidesOverflow", () => {
  it("says which ends of the Sides row have more", () => {
    assert.deepStrictEqual(sidesOverflow(row(0), 248), { scrolls: true, back: false, on: true })
    assert.deepStrictEqual(sidesOverflow(row(120), 248), { scrolls: true, back: true, on: true })
    assert.deepStrictEqual(sidesOverflow(row(300), 248), { scrolls: true, back: true, on: false })
  })

  it("shows no arrows when every number fits", () => {
    assert.deepStrictEqual(sidesOverflow(row(0, 500, 500), 500), { scrolls: false, back: false, on: false })
  })
})
