// Approved calibrators (Matt, 2026-12-18), for site admins only
// (ADMIN_EMAILS): every member, with their public name and sign-in address,
// and an Approve / Remove approval button. An approved calibrator may type
// a number in a reading ("Enter a number"), and by default their by-hand
// readings count toward approvals (COUNTING_RULE, server/calibration/
// rules.ts). Anyone else who opens /admin/calibrators sees only that the
// page is for site admins: the server refuses them, and nothing on the page
// says who is approved. Loaded on demand (see App).
import "../account/Account.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { Calibrators, SetCalibrator } from "#admin/queries/Calibrators"
import { AdminClient } from "#admin/services/AdminClient"
import type { CalibratorCandidate } from "#domain/Admin"
import { Session } from "#session/components/Session"

export const CALIBRATORS_COPY = {
  title: "Approved calibrators",
  lede:
    "Approved calibrators are experienced muscle testers. Only they can type a number in a reading instead of answering Strong or Weak, and their typed numbers count toward approvals. Guided Strong and Weak readings count from every signed-in member. Who is approved is shown only here, to site admins; each member sees only whether they themself are.",
  filter: "Find a member",
  filterHint: "By name or email.",
  approve: "Approve",
  remove: "Remove approval",
  approved: "Approved",
  notApproved: "Not approved",
  adminsOnly: "This page is for site admins.",
  signIn: "Sign in as a site admin to see this page.",
  failed: "The change couldn't be saved. Check your connection, then try again."
} as const

export const CalibratorsMessage = UiSchema.TaggedEnum({
  UpdatedFilter: { text: Schema.String },
  ClickedSetApproved: { id: Schema.String, approved: Schema.Boolean },
  SucceededSetApproved: { id: Schema.String, approved: Schema.Boolean },
  FailedSetApproved: { id: Schema.String, reason: Schema.String }
})
export type CalibratorsMessage = typeof CalibratorsMessage.Type

export const CalibratorsModel = Schema.Struct({
  filter: Schema.String,
  // The member whose approval is being saved.
  saving: Schema.NullOr(Schema.String),
  // What the last change did, for the status line, or why it failed.
  status: Schema.NullOr(Schema.Struct({ text: Schema.String, failed: Schema.Boolean }))
})

const Title = Html.ref("Calibrators.title", "h1")
const focusTitle = HtmlCommand.focus(Title, () => Component.noop)

// The members whose name or address holds the filter text.
export const matching = (members: ReadonlyArray<CalibratorCandidate>, filter: string): ReadonlyArray<CalibratorCandidate> => {
  const q = filter.trim().toLowerCase()
  return q === "" ? members : members.filter((m) => m.name.toLowerCase().includes(q) || m.email.includes(q))
}

export const CalibratorsPageNoDeps = Html.component({
  name: "CalibratorsPage",
  model: CalibratorsModel,
  message: CalibratorsMessage,
  reads: { session: Session },
  queries: {
    members: {
      query: Calibrators,
      args: ({ reads }) => reads.session._tag === "SignedIn" ? {} : undefined,
      dropPrevious: true
    }
  }
}).make({
  init: ($) => $.set({ filter: "", saving: null, status: null }).run(focusTitle),
  update: ($, message) =>
    CalibratorsMessage.match(message, {
      UpdatedFilter: ({ text }) => $.evolve({ filter: text }),
      ClickedSetApproved: ({ approved, id }) =>
        $.model.saving !== null
          ? $.model
          : $.evolve({ saving: id, status: null }).run(
            SetCalibrator.make({ params: { id }, payload: { approved } }).pipe(Command.match({
              onSuccess: () => CalibratorsMessage.SucceededSetApproved({ id, approved }),
              onFailure: (error) =>
                CalibratorsMessage.FailedSetApproved({
                  id,
                  reason: error._tag === "AdminOnly" || error._tag === "MemberNotFound" ? error.message : CALIBRATORS_COPY.failed
                })
            }))
          ),
      SucceededSetApproved: ({ approved, id }) => {
        if ($.model.saving !== id) return $.model
        const member = AsyncResult.isSuccess($.queries.members)
          ? $.queries.members.value.members.find((m) => m.id === id)
          : undefined
        const who = member === undefined ? "The member" : `${member.name} (${member.email})`
        return $.evolve({
          saving: null,
          status: { text: approved ? `${who} is now an approved calibrator.` : `${who} is no longer an approved calibrator.`, failed: false }
        })
      },
      FailedSetApproved: ({ id, reason }) =>
        $.model.saving === id ? $.evolve({ saving: null, status: { text: reason, failed: true } }) : $.model
    }),
  head: () => [Head.title(CALIBRATORS_COPY.title)],
  view: (h, model) => {
    const title = h.h1.ref(Title).attr("tabindex", "-1").children(CALIBRATORS_COPY.title)
    const session = h.reads.session
    if (session._tag !== "SignedIn") {
      return h.section.class("page account-page").children(
        title,
        session._tag === "Loading"
          ? h.p.class("muted").attr("role", "status").children("Checking whether you're signed in…")
          : h.p.children(CALIBRATORS_COPY.signIn)
      )
    }
    const result = h.queries.members
    return h.section.class("page account-page").children(
      title,
      AsyncResult.match(result, {
        onInitial: () => h.p.class("muted").attr("role", "status").children("Loading members…"),
        onFailure: () =>
          Option.exists(AsyncResult.error(result), (error) => error._tag === "AdminOnly")
            ? h.p.children(CALIBRATORS_COPY.adminsOnly)
            : h.p.attr("role", "alert").children("The members couldn't be loaded. Reload the page to try again."),
        onSuccess: ({ value }) => {
          const shown = matching(value.members, model.filter)
          return h.div.children(
            h.p.class("lede").children(CALIBRATORS_COPY.lede),
            h.div.class("account-field").children(
              h.label.attr("for", "calibrators-filter").children(CALIBRATORS_COPY.filter),
              h.input.id("calibrators-filter").attrs({ type: "search", autocomplete: "off", "aria-describedby": "calibrators-filter-hint" })
                .value(model.filter)
                .on("input", ({ value }) => CalibratorsMessage.UpdatedFilter({ text: value })),
              h.p.class("account-hint").id("calibrators-filter-hint").children(CALIBRATORS_COPY.filterHint)
            ),
            h.p.class("account-status").attr("role", model.status?.failed === true ? "alert" : "status")
              .children(model.status?.text ?? ""),
            h.div.class("account-table-wrap").children(
              h.table.class("account-table").children(
                h.caption.class("visually-hidden").children("Members and whether they're approved calibrators"),
                h.thead(h.tr(
                  h.th.attr("scope", "col").children("Name"),
                  h.th.attr("scope", "col").children("Email"),
                  h.th.attr("scope", "col").children("Calibrator"),
                  h.th.attr("scope", "col").children(h.span.class("visually-hidden").children("Change"))
                )),
                h.tbody(
                  shown.length === 0
                    ? h.tr(h.td.attr("colspan", "4").children("No members match."))
                    : shown.map((member) =>
                      h.tr.key(member.id).children(
                        h.th.attr("scope", "row").children(member.name),
                        h.td(member.email),
                        h.td(member.approved ? CALIBRATORS_COPY.approved : CALIBRATORS_COPY.notApproved),
                        h.td(
                          h.button.class(member.approved ? "button secondary" : "button").attr("type", "button")
                            .attr("aria-disabled", model.saving !== null ? "true" : "false")
                            .attr("aria-label", `${member.approved ? CALIBRATORS_COPY.remove : CALIBRATORS_COPY.approve}: ${member.name}, ${member.email}`)
                            .on("click", CalibratorsMessage.ClickedSetApproved({ id: member.id, approved: !member.approved }))
                            .children(
                              model.saving === member.id ? "Saving…" : member.approved ? CALIBRATORS_COPY.remove : CALIBRATORS_COPY.approve
                            )
                        )
                      )
                    )
                )
              )
            )
          )
        }
      })
    )
  }
})

export const CalibratorsPage = CalibratorsPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(Calibrators.layer, SetCalibrator.layer).pipe(Layer.provide(AdminClient.layer)))
)
