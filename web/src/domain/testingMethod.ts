// How a tester muscle tests (Matt, 2026-12-26: "a setting in the profile
// where someone can select the method they use, so we can have that as a
// data point"). The starting list is a draft for Matt. A member's choice is
// kept on their profile; each reading records the method in use when it was
// read, so changing the setting later never rewrites old readings.
import { Schema } from "effect"

export const TestingMethod = Schema.Literals(["finger-ring", "arm-test", "body-sway", "finger-slide", "sacral", "other"])
export type TestingMethod = typeof TestingMethod.Type

export const TESTING_METHODS: ReadonlyArray<{ readonly id: TestingMethod; readonly label: string; readonly text: string }> = [
  { id: "finger-ring", label: "Finger ring (O-ring)", text: "Hold a ring of thumb and finger and feel whether it holds or opens." },
  { id: "arm-test", label: "Arm test with a partner", text: "A partner presses on your outstretched arm: strong holds, weak gives." },
  { id: "body-sway", label: "Body sway", text: "Stand still and notice whether you sway forward or back." },
  { id: "finger-slide", label: "Finger slide", text: "Slide one finger over another and feel whether it glides or sticks." },
  { id: "sacral", label: "Sacral response", text: "Your gut answers with an “uh-huh” or an “unh-unh”." },
  { id: "other", label: "Something else", text: "Another way that works for you." }
]

export const methodLabel = (method: TestingMethod | null): string =>
  TESTING_METHODS.find((m) => m.id === method)?.label ?? "Not chosen"

// The member's chosen method, or null when they haven't chosen one.
export const TestingMethodChoice = Schema.Struct({ method: Schema.NullOr(TestingMethod) })
export type TestingMethodChoice = typeof TestingMethodChoice.Type
