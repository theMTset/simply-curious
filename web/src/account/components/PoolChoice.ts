// The calibration pool setting (phase 5b step 9), as the welcome step and
// Settings both show it: one checkbox, on by default, with what it means.
// A member's level is hidden from every person, them included; they're
// told only when it rises, never the number.
import type { Html } from "effect/ui/html"

export const POOL_LABEL = "Include me in calibration sessions"

export const POOL_HINT =
  "Other members may calibrate you in their sessions, sealed in an envelope, without learning it was you: the reveal says only \"a member\". Your level is never shown to anyone: not to you, not to other members, not to the people who run the site. When it rises, we'll let you know it rose, never the number."

export const poolStatus = (inPool: boolean) =>
  inPool ? "You're in the calibration pool." : "You're not in the calibration pool."

export type PoolSaving = "idle" | "saving" | "saved" | { readonly failed: string }

export const PoolChoice = <M>(
  h: Html.H<M>,
  options: { readonly inPool: boolean; readonly saving: PoolSaving; readonly toggled: M }
) =>
  h.div.class("account-field").children(
    h.label.class("account-check").children(
      h.input.id("in-pool").attr("type", "checkbox").attr("aria-describedby", "in-pool-hint")
        .checked(options.inPool)
        .on("change", options.toggled),
      ` ${POOL_LABEL}`
    ),
    h.p.class("account-hint").id("in-pool-hint").children(POOL_HINT),
    h.p.class("account-status").attr("role", "status").children(options.saving === "saved" ? poolStatus(options.inPool) : ""),
    typeof options.saving === "object" && h.p.attr("role", "alert").children(options.saving.failed)
  )
