// David R. Hawkins' Map of Consciousness, as published in Power vs. Force.
export type Band = "high" | "power" | "force"

export interface Level {
  readonly calibration: string
  readonly name: string
  readonly emotion: string
  readonly band: Band
}

// Top to bottom. 200 (Courage) is the threshold between force and power.
export const THRESHOLD = 200

export const levels: ReadonlyArray<Level> = [
  { calibration: "700+", name: "Enlightenment", emotion: "Ineffable", band: "high" },
  { calibration: "600", name: "Peace", emotion: "Bliss", band: "high" },
  { calibration: "540", name: "Joy", emotion: "Serenity", band: "high" },
  { calibration: "500", name: "Love", emotion: "Reverence", band: "high" },
  { calibration: "400", name: "Reason", emotion: "Understanding", band: "power" },
  { calibration: "350", name: "Acceptance", emotion: "Forgiveness", band: "power" },
  { calibration: "310", name: "Willingness", emotion: "Optimism", band: "power" },
  { calibration: "250", name: "Neutrality", emotion: "Trust", band: "power" },
  { calibration: "200", name: "Courage", emotion: "Affirmation", band: "power" },
  { calibration: "175", name: "Pride", emotion: "Scorn", band: "force" },
  { calibration: "150", name: "Anger", emotion: "Hate", band: "force" },
  { calibration: "125", name: "Desire", emotion: "Craving", band: "force" },
  { calibration: "100", name: "Fear", emotion: "Anxiety", band: "force" },
  { calibration: "75", name: "Grief", emotion: "Regret", band: "force" },
  { calibration: "50", name: "Apathy", emotion: "Despair", band: "force" },
  { calibration: "30", name: "Guilt", emotion: "Blame", band: "force" },
  { calibration: "20", name: "Shame", emotion: "Humiliation", band: "force" }
]

// Levels at or above the threshold, then those below it.
export const abovePower = levels.filter((l) => l.band !== "force")
export const belowForce = levels.filter((l) => l.band === "force")

// Where an item sits on Hawkins' Map, when the Map names it: an item
// titled as a level ("Courage") is that level; one titled as a level's
// emotion ("Anxiety") is listed with the level it belongs to (Fear). Only
// the Map itself is used; no other item has a published level here.
export interface HawkinsMatch {
  readonly level: Level
  // The level's number on the 0 to 1000 scale ("700+" is 700).
  readonly value: number
  readonly via: "level" | "emotion"
}

const normal = (text: string) => text.trim().toLowerCase()

export const hawkinsLevelOf = (title: string): HawkinsMatch | null => {
  const key = normal(title)
  const byName = levels.find((l) => normal(l.name) === key)
  const level = byName ?? levels.find((l) => normal(l.emotion) === key)
  return level === undefined ? null : { level, value: parseInt(level.calibration, 10), via: byName ? "level" : "emotion" }
}

// How long a level's bar is on Home's Map, as a share of the longest
// (Enlightenment, 700+): its number over 700, never under 3% so the
// shortest bar still shows.
export const BAR_TOP = 700
export const barShare = (level: Level): number =>
  Math.min(1, Math.max(0.03, parseInt(level.calibration, 10) / BAR_TOP))
