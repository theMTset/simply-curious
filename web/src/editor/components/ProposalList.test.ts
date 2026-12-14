import { describe, expect, it } from "vitest"
import { proposalStateText } from "./ProposalList.ts"

describe("proposalStateText", () => {
  it("says where each proposal stands", () => {
    expect(proposalStateText({ state: "calibrating", readings: 2, needed: 5 })).toBe("Being calibrated: 2 of 5 readings so far")
    expect(proposalStateText({ state: "calibrating", readings: 7, needed: 5 })).toBe("Being calibrated: 5 of 5 readings so far")
    expect(proposalStateText({ state: "approved", readings: 5, needed: 5 })).toBe("Approved: it calibrated higher, and it's the article's text now")
    expect(proposalStateText({ state: "kept", readings: 5, needed: 5 })).toBe(
      "Calibrated: the current text calibrated as high or higher, so it stays"
    )
    expect(proposalStateText({ state: "retired", readings: 5, needed: 5 })).toBe("Approved, then replaced by a later approved edit")
    expect(proposalStateText({ state: "withdrawn", readings: 0, needed: 5 })).toBe("Set aside for your newer proposal")
  })
})
