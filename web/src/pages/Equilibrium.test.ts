import { describe, expect, it } from "vitest"
import { GESTURES_MOUSE, GESTURES_TOUCH, HELP_SEEN_KEY, onEscape, playLabel } from "./Equilibrium.ts"
import { HELP_SEEN_KEY as STAR_HELP_SEEN_KEY } from "#star-animation/StarAnimation"

describe("Equilibrium controls", () => {
  it("labels the play button by what it will do", () => {
    expect(playLabel(true, 1.5, 4)).toBe("Pause")
    expect(playLabel(false, 1.5, 4)).toBe("Play")
    expect(playLabel(false, 4, 4)).toBe("Replay")
  })

  it("puts the gestures card away before Escape closes full screen", () => {
    expect(onEscape(true)).toBe("DismissHelp")
    expect(onEscape(false)).toBe("Close")
  })

  it("names only the gestures the canvas supports, for touch and for a mouse", () => {
    expect(GESTURES_TOUCH).toContain("Tap to move forward")
    expect(GESTURES_TOUCH).toContain("Drag to turn")
    expect(GESTURES_TOUCH).toContain("Pinch to zoom")
    expect(GESTURES_MOUSE).toContain("Click to move forward")
    expect(GESTURES_MOUSE).toContain("Drag to turn")
    // No mouse zoom: the canvas doesn't take the wheel.
    expect(GESTURES_MOUSE.some((g) => /zoom|scroll/i.test(g))).toBe(false)
  })

  it("remembers its card apart from the star's", () => {
    expect(HELP_SEEN_KEY).not.toBe(STAR_HELP_SEEN_KEY)
  })
})
