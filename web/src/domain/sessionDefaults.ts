// A member's own default session settings (Matt, 2026-12-18: "People can
// customise sessions and save their own default for every session"). Every
// session option the setup offers today: precision, how many readings,
// when to reveal, blind or not (practice only; real sessions are always
// blind), the envelope animation and the baseline check. Shared by the
// setup page and the Worker, which checks them the same way.
import { Schema } from "effect"
import { EXACT, PRECISIONS } from "./narrowing.ts"
import { SESSION_LENGTHS } from "./practice.ts"
import { SessionReveal } from "./Reading.ts"

export const SessionDefaults = Schema.Struct({
  precision: Schema.Int,
  length: Schema.Int,
  reveal: SessionReveal,
  // Practice only: sealed in an envelope, or each statement shown openly.
  blind: Schema.Boolean,
  // Show each statement coming out of its envelope.
  animate: Schema.Boolean,
  withBaseline: Schema.Boolean
})
export type SessionDefaults = typeof SessionDefaults.Type

// What every session starts with until a member saves their own (Matt,
// 2026-12-18: "Default precision is EXACT, with a setting to go broader").
export const SITE_SESSION_DEFAULTS: SessionDefaults = {
  precision: EXACT,
  length: 3,
  reveal: "end",
  blind: true,
  animate: true,
  withBaseline: true
}

// The first problem with a set of defaults, or null when it can be saved.
export const sessionDefaultsProblem = (defaults: SessionDefaults): string | null =>
  !PRECISIONS.some((p) => p === defaults.precision)
    ? "Choose exact, within 10 or within 100."
    : !SESSION_LENGTHS.some((n) => n === defaults.length)
    ? `Choose ${SESSION_LENGTHS.join(", ")} readings.`
    : null
