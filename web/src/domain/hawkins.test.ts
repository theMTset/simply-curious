import { expect, it } from "vitest"
import { abovePower, barShare, belowForce, hawkinsLevelOf, levels, THRESHOLD } from "./hawkins.ts"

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

it("sizes each bar on Home's Map by its number, the longest full and none too short to see", () => {
  const shares = levels.map(barShare)
  expect(shares[0]).toBe(1)
  expect(barShare(levels.find((l) => l.name === "Courage")!)).toBeCloseTo(200 / 700)
  expect(Math.min(...shares)).toBeCloseTo(0.03)
  expect([...shares].sort((a, b) => b - a)).toEqual(shares)
})
