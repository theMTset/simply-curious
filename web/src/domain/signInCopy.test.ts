// The site's words match the rule (Matt, 2026-12-18): practice and the
// demo are open to everyone; real calibration needs a free sign-in, and no
// approval. Nothing says real calibration works signed out, or that anyone
// must be approved.
import { assert, describe, it } from "@effect/vitest"
import { about, homeSummary } from "./about.ts"
import { homeSections } from "./home.ts"

const whereItsAt = homeSummary.blocks.find((b) => b.title === "Where it's at")!.text
const group = (id: string) => about.status.groups.find((g) => g.id === id)!.items
const calibrateCard = homeSections.contribute.items.find((i) => i.link.href === "/sessions")!.text
const all = [whereItsAt, ...about.status.groups.flatMap((g) => g.items), calibrateCard]

describe("copy about signing in to calibrate", () => {
  it("says practice and the demo are open to everyone", () => {
    assert.match(whereItsAt, /Practice, the blind demo, .* open to everyone/)
    assert.match(group("now").find((t) => t.startsWith("A blind reading demo"))!, /open to everyone/)
    assert.match(group("now").find((t) => t.startsWith("Practice:"))!, /open to everyone with no sign-in/)
  })

  it("says real calibration needs a free sign-in and no approval", () => {
    for (const text of [whereItsAt, calibrateCard, group("soon").find((t) => t.includes("sign-in"))!]) {
      assert.match(text, /free/i, text)
      assert.match(text, /no approval/i, text)
    }
  })

  // Sign-in is open (Matt, 2026-12-24): Home no longer says it opens soon.
  it("doesn't tell people on Home that sign-in opens soon", () => {
    for (const text of [whereItsAt, calibrateCard]) assert.notMatch(text, /sign-in opens|once sign-in/i, text)
  })

  it("never says real calibration works without signing in, or that a calibrator must be approved", () => {
    for (const text of all) {
      assert.notMatch(text, /calibrat\w* (without|with no) (sign|an account)/i, text)
      assert.notMatch(text, /(must|need to) be approved|approved calibrator|apply to calibrate/i, text)
    }
  })
})
