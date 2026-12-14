import { expect, it } from "vitest"
import { abovePower, belowForce, hawkinsLevelOf, levels, THRESHOLD } from "./hawkins.ts"

it("splits the map at the 200 threshold, highest first", () => {
  expect(abovePower.at(-1)?.calibration).toBe(String(THRESHOLD))
  expect(belowForce.every((l) => Number(l.calibration) < THRESHOLD)).toBe(true)
  const numbers = levels.map((l) => parseInt(l.calibration, 10))
  expect([...numbers].sort((a, b) => b - a)).toEqual(numbers)
})

it("finds an item's level on the Map by the level's name or its emotion", () => {
  expect(hawkinsLevelOf("Courage")).toMatchObject({ value: 200, via: "level", level: { name: "Courage" } })
  expect(hawkinsLevelOf(" love ")).toMatchObject({ value: 500, via: "level" })
  expect(hawkinsLevelOf("Enlightenment")).toMatchObject({ value: 700, via: "level" })
  expect(hawkinsLevelOf("Anxiety")).toMatchObject({ value: 100, via: "emotion", level: { name: "Fear" } })
  expect(hawkinsLevelOf("Human Design — The System")).toBeNull()
  expect(hawkinsLevelOf("Kabbalah")).toBeNull()
})
