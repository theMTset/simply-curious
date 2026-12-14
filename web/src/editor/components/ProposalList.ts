// Where a person's proposals for a topic stand, for the topic editor.
import type { Proposal, ProposalState } from "#domain/Descriptions"
import type { Html } from "effect/ui/html"

export const proposalStateText = (proposal: Pick<Proposal, "state" | "readings" | "needed">): string => {
  const texts: Record<ProposalState, string> = {
    calibrating: `Being calibrated: ${Math.min(proposal.readings, proposal.needed)} of ${proposal.needed} readings so far`,
    approved: "Approved: it calibrated higher, and it's the article's text now",
    kept: "Calibrated: the current text calibrated as high or higher, so it stays",
    retired: "Approved, then replaced by a later approved edit",
    withdrawn: "Set aside for your newer proposal"
  }
  return texts[proposal.state]
}

const day = (iso: string) => iso.slice(0, 10)

export const ProposalList = <M>(h: Html.H<M>, proposals: ReadonlyArray<Proposal>) =>
  h.section.class("editor-proposals").attr("aria-labelledby", "editor-proposals-title").children(
    h.h2.id("editor-proposals-title").children("Your proposals"),
    proposals.length === 0
      ? h.p.class("muted").children("You haven't proposed an edit of this article yet.")
      : h.ul(proposals.map((proposal) =>
        h.li.key(proposal.id).children(
          h.span.class("muted").children(`Proposed ${day(proposal.createdAt)} · `),
          proposalStateText(proposal)
        )
      )),
    h.p.class("muted").children(
      "Real calibration sessions read each proposal blind, with “This description describes this topic well”. An edit is approved once it has 5 readings and calibrates higher than the current text."
    )
  )
