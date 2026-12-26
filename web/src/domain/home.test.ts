import { assert, describe, it } from "@effect/vitest"
import { featureIds } from "./featured.ts"
import { homeSections, pickFeature } from "./home.ts"
import { allLinks } from "./nav.ts"

describe("pickFeature", () => {
  it("maps the random number onto the nine featured pages, evenly", () => {
    assert.strictEqual(featureIds.length, 9)
    assert.strictEqual(pickFeature(() => 0), "muscle-testing")
    assert.strictEqual(pickFeature(() => 0.999999), "mobius")
    featureIds.forEach((id, i) => {
      assert.strictEqual(pickFeature(() => (i + 0.5) / featureIds.length), id)
    })
  })

  it("stays inside the list whatever the source returns", () => {
    for (const r of [1, 1.5, -0.2, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.include(featureIds, pickFeature(() => r))
    }
  })

  it("only ever picks a featured page", () => {
    const seen = new Set<string>()
    for (let i = 0; i < 1000; i++) seen.add(pickFeature(() => i / 1000))
    assert.deepStrictEqual([...seen].sort(), [...featureIds].sort())
  })
})

describe("homeSections", () => {
  it("links only to pages the menu knows", () => {
    const known = new Set(allLinks.map((link) => link.href).concat(["/editor", "/archive/featured"]))
    const links = [...homeSections.decide.items, ...homeSections.contribute.items].map((item) => item.link.href)
    for (const href of links) assert.isTrue(known.has(href), href)
  })
})
