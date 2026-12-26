import { describe, expect, it } from "@effect/vitest"
import { measureTapHere, showsTapHere } from "./StarAnimation.ts"

// Measured at 390 × 844 (touch, the held height 844): the shape's centre at
// 422, the label 33 px tall, the words' bottom at 500 and the Scroll link's
// top at 784 before any scroll; both move up one pixel per pixel scrolled.
const at = (scrollY: number) => ({ centre: 422, halfLabel: 16.5, textBottom: 500 - scrollY, scrollTop: 784 - scrollY })

describe("showsTapHere", () => {
  it("is hidden on load, with the words over the shape's centre", () => {
    expect(showsTapHere(at(0))).toBe(false)
  })

  it("shows once the words' bottom edge has passed above the centre, and goes again on the way back", () => {
    // 78 px: the bottom edge on the centre; just past it, shown.
    expect(showsTapHere(at(77))).toBe(false)
    expect(showsTapHere(at(78))).toBe(false)
    expect(showsTapHere(at(79))).toBe(true)
    expect(showsTapHere(at(200))).toBe(true)
    expect(showsTapHere(at(79))).toBe(true)
    expect(showsTapHere(at(77))).toBe(false)
  })

  it("goes before the Scroll link reaches the label, where a tap would no longer enter", () => {
    // The link's top at the label's bottom (422 + 16.5): 345.5 px.
    expect(showsTapHere(at(345))).toBe(true)
    expect(showsTapHere(at(345.5))).toBe(true)
    expect(showsTapHere(at(346))).toBe(false)
    expect(showsTapHere(at(500))).toBe(false)
  })

  it("follows the measured centre, not the viewport's", () => {
    // The toolbar slid away: the held centre is the same, so is the answer.
    const geometry = { centre: 422, halfLabel: 16.5, textBottom: 421, scrollTop: 705 }
    expect(showsTapHere(geometry)).toBe(true)
    expect(showsTapHere({ ...geometry, centre: 380 })).toBe(false)
  })

  it("never shows where the words reach past the opening's foot (short landscape screens)", () => {
    expect(showsTapHere({ centre: 195, halfLabel: 16.5, textBottom: 180, scrollTop: 200 })).toBe(false)
  })
})

describe("measureTapHere", () => {
  // 390 × 844, 100 px scrolled: the opening's top at -36 (its 64 px header
  // above), the words' layout box from 214 to 464 inside it.
  const box = (top: number, height: number) => ({ getBoundingClientRect: () => DOMRectish(top, height) })
  const DOMRectish = (top: number, height: number) => ({ top, height, bottom: top + height }) as DOMRect
  const parts = {
    media: box(0, 844),
    label: box(405.5, 33),
    words: { offsetParent: box(-36, 780), offsetTop: 214, offsetHeight: 250 },
    scroll: box(684, 44)
  }

  it("reads the shape's centre, half the label, the Scroll link's top and the words' bottom", () => {
    expect(measureTapHere(parts)).toEqual({ centre: 422, halfLabel: 16.5, scrollTop: 684, textBottom: 428 })
  })

  it("takes the words' layout box, not their drawn one, so entered (scaled up) or not, the answer is the same", () => {
    // Only the layout is read: a scaled drawing of the words has no say,
    // so a rotation while it's open is measured as it will be on closing.
    const scaled = { ...parts, words: { ...parts.words, getBoundingClientRect: () => DOMRectish(199, 280) } }
    expect(measureTapHere(scaled)).toEqual(measureTapHere(parts))
  })

  it("is null when the words aren't laid out", () => {
    expect(measureTapHere({ ...parts, words: { ...parts.words, offsetParent: null } })).toBeNull()
  })
})
