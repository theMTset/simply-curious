// One conversation: its members, its proposals and its replies. Loaded on
// demand.
//
// Anyone reads an open conversation; a members-only one shows its body and
// replies to its members. People ask to join, and its moderators and admins
// accept or decline, add people, change roles and remove people (phase 5b
// step 10; the rules are `mayManage` and `mayGrant` in #domain/Threads).
// Anyone who isn't a member can start a similar conversation. Members
// propose statements for the others to calibrate; each stays sealed (its
// words shown only to its proposer) until enough members have read it,
// then shows here with its results.
import "./Threads.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import type { Histogram } from "#domain/CalibrationStats"
import {
  type JoinRequest,
  mayGrant,
  mayManage,
  type Place,
  PROPOSAL_LIMITS,
  PROPOSAL_THRESHOLD,
  proposalProblem,
  type ProposalView,
  replyProblem,
  type ThreadDetail as Detail,
  type ThreadMember,
  ThreadRole,
  roleLabel,
  topicLabel
} from "#domain/Threads"
import { formatDay } from "#domain/dates"
import { opinionOfAbout } from "#domain/Opinion"
import { aboutHref } from "#opinion/aboutHref"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"
import { EXACT } from "#domain/narrowing"
import { plural, rangeLabel, share } from "#stats/chart"
import {
  AddMember,
  DecideRequest,
  JoinThread,
  LeaveThread,
  PostReply,
  ProposeStatement,
  RemoveMember,
  SetMemberRole,
  ThreadDetail
} from "#threads/queries/Threads"
import { ThreadsClient } from "#threads/services/ThreadsClient"

type DetailResult = AsyncResult.AsyncResult<Detail, { readonly _tag: string }>
const isMissing = (result: DetailResult) => Option.exists(AsyncResult.error(result), (error) => error._tag === "ThreadNotFound")

const ReplyStatus = UiSchema.TaggedEnum({ Idle: {}, Sending: {}, Posted: {}, Failed: { reason: Schema.String } })
// Joining, leaving and moderating: one at a time. `Done` says what happened.
const ActionStatus = UiSchema.TaggedEnum({ Idle: {}, Sending: {}, Done: { message: Schema.String }, Failed: { reason: Schema.String } })

export const ThreadMessage = UiSchema.TaggedEnum({
  ClickedReply: {},
  UpdatedReply: { body: Schema.String },
  SubmittedReplyForm: {},
  SucceededPostReply: { id: Schema.String },
  FailedPostReply: { reason: Schema.String },
  ClickedJoin: {},
  ClickedLeave: {},
  ClickedDecide: { request: Schema.String, accept: Schema.Boolean },
  UpdatedAddUsername: { username: Schema.String },
  ChangedAddRole: { role: Schema.String },
  SubmittedAddMember: {},
  // Choosing a role in a member's menu only picks it: arrow keys move
  // through a closed menu, so nothing changes until "Change role".
  PickedMemberRole: { member: Schema.String, role: Schema.String },
  ChangedMemberRole: { member: Schema.String, role: Schema.String },
  ClickedRemoveMember: { member: Schema.String },
  ClickedKeepMember: { member: Schema.String },
  ConfirmedRemoveMember: { member: Schema.String },
  SucceededAction: { message: Schema.String },
  FailedAction: { reason: Schema.String },
  UpdatedProposal: { statement: Schema.String },
  ChangedThreshold: { threshold: Schema.String },
  SubmittedProposal: {},
  SucceededPropose: {},
  FailedPropose: { reason: Schema.String }
})
export type ThreadMessage = typeof ThreadMessage.Type

export const ThreadModel = Schema.Struct({
  reply: Schema.String,
  status: ReplyStatus,
  action: ActionStatus,
  addUsername: Schema.String,
  addRole: ThreadRole,
  // The member whose removal waits to be confirmed.
  removing: Schema.NullOr(Schema.String),
  // A role picked in a member's menu, not yet applied.
  roleDraft: Schema.NullOr(Schema.Struct({ member: Schema.String, role: ThreadRole })),
  proposal: Schema.String,
  threshold: Schema.Int,
  proposing: ReplyStatus
})
export type ThreadModel = typeof ThreadModel.Type

// Paragraphs as typed: a blank line starts a new one.
const paragraphs = (text: string) => text.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p !== "")

const ReplyBox = Html.ref("Thread.reply", "textarea")
const focusReplyBox = HtmlCommand.focus(ReplyBox, () => Component.noop)
// Asking to confirm a removal moves focus to the question's button; keeping
// the member returns it to their "Remove" button.
const ConfirmRemove = Html.ref("Thread.confirmRemove", "button")
const RemoveButton = Html.ref("Thread.remove", "button")
const focusConfirmRemove = HtmlCommand.focus(ConfirmRemove, () => Component.noop)

// The server's own words for what went wrong, when it gave some.
const SAYS = new Set([
  "InvalidPost",
  "TooManyPosts",
  "ThreadNotOpen",
  "ThreadNotAllowed",
  "MemberNotFound",
  "ThreadNotFound",
  "Unauthorized",
  "Forbidden"
])
const reasonOf = (error: { readonly _tag: string }, fallback: string) =>
  SAYS.has(error._tag) && "message" in error && typeof error.message === "string" ? error.message : fallback
const actionFailed = (error: { readonly _tag: string }) =>
  ThreadMessage.FailedAction({ reason: reasonOf(error, "That didn't go through. Check your connection, then try again.") })

const isRole = (role: string): role is ThreadRole => role === "moderator" || role === "admin" || role === "member"

export const ThreadPageNoDeps = Html.component({
  name: "ThreadPage",
  props: Schema.Struct({ id: Schema.String }),
  model: ThreadModel,
  message: ThreadMessage,
  reads: { session: Session },
  queries: { thread: { query: ThreadDetail, args: ({ props }) => ({ params: { id: props.id } }) } }
}).make({
  init: () => ({
    reply: "",
    status: ReplyStatus.Idle(),
    action: ActionStatus.Idle(),
    addUsername: "",
    addRole: "member" as const,
    removing: null,
    roleDraft: null,
    proposal: "",
    threshold: PROPOSAL_THRESHOLD.default,
    proposing: ReplyStatus.Idle()
  }),
  update: ($, message) => {
    const params = { id: $.props.id }
    // One action at a time; each ends in SucceededAction or FailedAction.
    const busy = $.model.action._tag === "Sending"
    const sending = () => $.evolve({ action: ActionStatus.Sending(), removing: null, roleDraft: null })
    const ok = (message: string) => () => ThreadMessage.SucceededAction({ message })
    return ThreadMessage.match(message, {
      ClickedReply: () => $.run(focusReplyBox),
      UpdatedReply: ({ body }) => $.evolve({ reply: body, status: ReplyStatus.Idle() }),
      SubmittedReplyForm: () => {
        if ($.model.status._tag === "Sending") return $.model
        const problem = replyProblem($.model.reply)
        if (problem !== null) return $.evolve({ status: ReplyStatus.Failed({ reason: problem }) })
        return $.evolve({ status: ReplyStatus.Sending() }).run(
          PostReply.make({ params, payload: { body: $.model.reply } }).pipe(Command.match({
            onSuccess: ({ id }) => ThreadMessage.SucceededPostReply({ id }),
            onFailure: (error) =>
              ThreadMessage.FailedPostReply({
                reason: reasonOf(error, "Your reply couldn't be posted. Check your connection, then try again.")
              })
          }))
        )
      },
      // The box stays focused, ready for the next reply; the status says it
      // was posted.
      SucceededPostReply: () => $.evolve({ reply: "", status: ReplyStatus.Posted() }).run(focusReplyBox),
      FailedPostReply: ({ reason }) => $.evolve({ status: ReplyStatus.Failed({ reason }) }),
      ClickedJoin: () =>
        (busy ? $.model : sending().run(
          JoinThread.make({ params }).pipe(Command.match({
            onSuccess: ({ status }) =>
              ThreadMessage.SucceededAction({
                message: status === "member"
                  ? "You're a member."
                  : status === "pending"
                  ? "Your request is with the conversation's moderators."
                  : "This conversation is staying with its current members."
              }),
            onFailure: actionFailed
          }))
        )),
      ClickedLeave: () =>
        (busy ? $.model : sending().run(LeaveThread.make({ params }).pipe(Command.match({ onSuccess: ok("You've left the conversation."), onFailure: actionFailed })))),
      ClickedDecide: ({ accept, request }) =>
        (busy ? $.model : sending().run(
          DecideRequest.make({ params, payload: { request, accept } }).pipe(Command.match({
            onSuccess: ok(accept ? "Welcomed in." : "Request declined."),
            onFailure: actionFailed
          }))
        )),
      UpdatedAddUsername: ({ username }) => $.evolve({ addUsername: username }),
      ChangedAddRole: ({ role }) => isRole(role) ? $.evolve({ addRole: role }) : $.model,
      SubmittedAddMember: () => {
        if ($.model.addUsername.trim() === "") return $.evolve({ action: ActionStatus.Failed({ reason: "Enter their username first." }) })
        return (busy ? $.model : sending().run(
          AddMember.make({ params, payload: { username: $.model.addUsername, role: $.model.addRole } }).pipe(Command.match({
            onSuccess: ok(`Added ${$.model.addUsername.trim()}.`),
            onFailure: actionFailed
          }))
        ))
      },
      PickedMemberRole: ({ member, role }) => isRole(role) ? $.evolve({ roleDraft: { member, role } }) : $.model,
      ChangedMemberRole: ({ member, role }) =>
        isRole(role)
          ? (busy ? $.model : sending().run(
            SetMemberRole.make({ params, payload: { member, role } }).pipe(Command.match({
              onSuccess: ok(`Role changed to ${roleLabel(role).toLowerCase()}.`),
              onFailure: actionFailed
            }))
          ))
          : $.model,
      ClickedRemoveMember: ({ member }) => $.evolve({ removing: member }).run(focusConfirmRemove),
      ClickedKeepMember: ({ member }) =>
        $.evolve({ removing: null }).run(HtmlCommand.focus(RemoveButton.at(member), () => Component.noop)),
      ConfirmedRemoveMember: ({ member }) =>
        (busy ? $.model : sending().run(
          RemoveMember.make({ params, payload: { member } }).pipe(Command.match({ onSuccess: ok("Removed from the conversation."), onFailure: actionFailed }))
        )),
      SucceededAction: ({ message }) => $.evolve({ action: ActionStatus.Done({ message }), addUsername: "" }),
      FailedAction: ({ reason }) => $.evolve({ action: ActionStatus.Failed({ reason }) }),
      UpdatedProposal: ({ statement }) => $.evolve({ proposal: statement, proposing: ReplyStatus.Idle() }),
      ChangedThreshold: ({ threshold }) => {
        const n = Number.parseInt(threshold, 10)
        return Number.isNaN(n) ? $.model : $.evolve({ threshold: n })
      },
      SubmittedProposal: () => {
        if ($.model.proposing._tag === "Sending") return $.model
        const problem = proposalProblem($.model.proposal, $.model.threshold)
        if (problem !== null) return $.evolve({ proposing: ReplyStatus.Failed({ reason: problem }) })
        return $.evolve({ proposing: ReplyStatus.Sending() }).run(
          ProposeStatement.make({ params, payload: { statement: $.model.proposal, threshold: $.model.threshold } }).pipe(Command.match({
            onSuccess: () => ThreadMessage.SucceededPropose(),
            onFailure: (error) =>
              ThreadMessage.FailedPropose({ reason: reasonOf(error, "Your proposal couldn't be sent. Check your connection, then try again.") })
          }))
        )
      },
      SucceededPropose: () => $.evolve({ proposal: "", proposing: ReplyStatus.Posted() }),
      FailedPropose: ({ reason }) => $.evolve({ proposing: ReplyStatus.Failed({ reason }) })
    })
  },
  // Hold the navigation's announcement until the thread is in.
  subscriptions: ({ queries }) => [AsyncResult.isInitial(queries.thread) && Router.unsettled],
  head: ({ queries }) => [
    Head.title(
      AsyncResult.isSuccess(queries.thread)
        ? queries.thread.value.thread.title
        : isMissing(queries.thread)
        ? "Conversation not found"
        : "Conversation"
    )
  ],
  view: (h, model) => {
    const back = h.p.class("threads-back").children(h.a.attr("href", AppRoute.Threads.href()).children("All conversations"))
    return AsyncResult.match(h.queries.thread, {
      onInitial: () =>
        h.section.class("page threads").children(back, h.h1("Conversation"), h.p.class("muted").attr("role", "status").children("Loading…")),
      onFailure: () =>
        h.section.class("page threads").children(
          back,
          h.h1(isMissing(h.queries.thread) ? "Conversation not found" : "Conversation"),
          h.p.attr("role", "alert").children(
            isMissing(h.queries.thread)
              ? "That conversation isn't here. It may have moved; the list has everything that's open."
              : "The conversation couldn't be loaded. Check your connection, then reload."
          )
        ),
      onSuccess: ({ value: detail }) => {
        const { thread, viewer } = detail
        const signedIn = h.reads.session._tag === "SignedIn"
        return h.section.class("page threads").children(
          back,
          h.article.class("threads-thread").attr("aria-labelledby", "thread-title").children(
            h.h1.id("thread-title").children(thread.title),
            h.p.class("threads-meta").children(
              h.a.attr("href", AppRoute.Threads.href({ search: { topic: thread.topic, page: 1 } }))
                .attr("aria-label", `More conversations in ${topicLabel(thread.topic)}`).children(topicLabel(thread.topic)),
              " · Started by ",
              AuthorName(h, thread.author, thread.authorProfile),
              ` · ${formatDay(thread.createdAt)}`,
              thread.access === "members" && " · Members only"
            ),
            thread.about !== null && h.p.class("threads-about").children(
              "About ",
              h.a.attr("href", aboutHref(thread.about)).children(
                thread.aboutTitle ?? (opinionOfAbout(thread.about) === null ? "an archive topic" : "an opinion article")
              ),
              opinionOfAbout(thread.about) === null ? " in the archive." : ", an opinion article."
            ),
            thread.similarTo !== null && h.p.class("threads-about").children(
              "Started as similar to ",
              h.a.attr("href", AppRoute.ThreadDetail.href({ params: { id: thread.similarTo.id } })).children(thread.similarTo.title),
              "."
            ),
            viewer.canRead
              ? h.div.class("threads-body").children(paragraphs(thread.body).map((p, i) => h.p.key(String(i)).children(p)))
              : h.p.class("threads-invite").children(
                "Only members can read this post and its replies."
              ),
            canReply(detail, signedIn) && h.p.class("answer-row").children(
              h.button.class("button").attr("type", "button").on("click", ThreadMessage.ClickedReply()).children("Reply"),
              viewer.role === null && h.span.class("muted").children("You can reply without joining.")
            )
          ),
          MembersView(h, model, detail, signedIn),
          viewer.canRead && ProposalsView(h, model, detail),
          viewer.canRead && RepliesView(h, model, detail, signedIn)
        )
      }
    })
  }
})

type H = Html.H<ThreadMessage>

// The viewer's place, for the rules shared with the Worker.
const placeOf = (detail: Detail): Place => ({
  role: detail.viewer.role,
  isCreator: detail.members.some((m) => m.you && m.creator)
})

const similarHref = (thread: Detail["thread"]) =>
  AppRoute.Threads.href({
    search: { similar: thread.id, topic: thread.topic, ...(thread.about === null ? {} : { about: thread.about }), page: 1 }
  })

const ActionNote = (h: H, model: ThreadModel) =>
  h.div.children(
    h.p.class("threads-status").attr("role", "status").children(model.action._tag === "Done" ? model.action.message : ""),
    model.action._tag === "Failed" && h.p.attr("role", "alert").children(model.action.reason)
  )

const MembersView = (h: H, model: ThreadModel, detail: Detail, signedIn: boolean) => {
  const { thread, viewer } = detail
  const place = placeOf(detail)
  const sending = model.action._tag === "Sending"
  const startSimilar = h.a.class("button").attr("href", similarHref(thread)).children("Start a similar thread")
  const standing = viewer.role !== null
    ? h.div.class("threads-standing").children(
      h.p(
        place.isCreator
          ? "You started this conversation and moderate it."
          : viewer.role === "member"
          ? "You're a member of this conversation."
          : `You're a member of this conversation, as ${viewer.role === "admin" ? "an admin" : "a moderator"}.`
      ),
      !place.isCreator &&
        h.button.class("link-button").attr("type", "button").disabled(sending).on("click", ThreadMessage.ClickedLeave()).children("Leave the conversation")
    )
    : !signedIn
    ? h.div.class("threads-standing").children(
      h.p("Sign in to ask to join, or to start a similar conversation of your own."),
      startSimilar
    )
    : h.div.class("threads-standing").children(
      h.p(
        viewer.request === "pending"
          ? "Your request to join is with the conversation's moderators."
          : viewer.request === "declined"
          ? "This conversation is staying with its current members. You're welcome to start a similar one of your own."
          : "Ask the moderators to join. Members can propose statements and calibrate together."
      ),
      h.div.class("answer-row").children(
        viewer.request === null &&
          h.button.class("button").attr("type", "button").disabled(sending).on("click", ThreadMessage.ClickedJoin()).children("Ask to join"),
        startSimilar
      )
    )
  return h.section.class("threads-members").attr("aria-labelledby", "members-title").children(
    h.h2.id("members-title").children(`Members (${detail.memberCount})`),
    standing,
    ActionNote(h, model),
    detail.members.length > 0 && h.ul.class("threads-member-list").attr("aria-label", "Members").children(
      detail.members.map((member) => MemberRow(h, model, place, member, sending))
    ),
    detail.requests.length > 0 && h.div.children(
      h.h3("Asking to join"),
      h.ul.class("threads-member-list").attr("aria-label", "Asking to join").children(
        detail.requests.map((request) => RequestRow(h, request, sending))
      )
    ),
    mayGrant(place, "member") && AddMemberForm(h, model, place, sending)
  )
}

const MemberRow = (h: H, model: ThreadModel, place: Place, member: ThreadMember, sending: boolean) => {
  const manage = mayManage(place, { role: member.role, isCreator: member.creator })
  const grantable = ThreadRole.literals.filter((role) => mayGrant(place, role))
  const draft = model.roleDraft !== null && model.roleDraft.member === member.id ? model.roleDraft.role : null
  const picked = draft ?? member.role
  return h.li.key(member.id).class("threads-member").children(
    h.span.class("threads-member-name").children(member.name, member.you && " (you)"),
    manage && place.role === "moderator"
      ? h.span.class("answer-row").children(
        h.select.attr("aria-label", `Role of ${member.name}`).value(picked).disabled(sending)
          .on("change", ({ value }) => ThreadMessage.PickedMemberRole({ member: member.id, role: value }))
          .children(grantable.map((role) => h.option.key(role).attr("value", role).children(roleLabel(role)))),
        draft !== null && draft !== member.role &&
          h.button.class("button").attr("type", "button").disabled(sending)
            .attr("aria-label", `Make ${member.name} ${roleLabel(draft).toLowerCase()}`)
            .on("click", ThreadMessage.ChangedMemberRole({ member: member.id, role: draft })).children("Change role")
      )
      : h.span.class("threads-role").children(member.creator ? "Moderator, creator" : roleLabel(member.role)),
    manage && (model.removing === member.id
      ? h.span.class("answer-row").attr("role", "group").attr("aria-label", `Remove ${member.name} from the conversation?`).children(
        h.button.class("button").ref(ConfirmRemove).attr("type", "button").disabled(sending)
          .on("click", ThreadMessage.ConfirmedRemoveMember({ member: member.id })).children(`Yes, remove ${member.name}`),
        h.button.class("link-button").attr("type", "button").on("click", ThreadMessage.ClickedKeepMember({ member: member.id }))
          .children(`Keep ${member.name}`)
      )
      : h.button.class("link-button").ref(RemoveButton.at(member.id)).attr("type", "button").attr("aria-label", `Remove ${member.name}`)
        .disabled(sending).on("click", ThreadMessage.ClickedRemoveMember({ member: member.id })).children("Remove"))
  )
}

const RequestRow = (h: H, request: JoinRequest, sending: boolean) =>
  h.li.key(request.id).class("threads-member").children(
    h.span.class("threads-member-name").children(request.name),
    h.span.class("answer-row").children(
      h.button.class("button").attr("type", "button").attr("aria-label", `Accept ${request.name}`).disabled(sending)
        .on("click", ThreadMessage.ClickedDecide({ request: request.id, accept: true })).children("Accept"),
      h.button.class("link-button").attr("type", "button").attr("aria-label", `Decline ${request.name}`).disabled(sending)
        .on("click", ThreadMessage.ClickedDecide({ request: request.id, accept: false })).children("Decline")
    )
  )

const AddMemberForm = (h: H, model: ThreadModel, place: Place, sending: boolean) =>
  h.form.class("threads-composer threads-add").attr("aria-label", "Add someone").on("submit", ThreadMessage.SubmittedAddMember()).children(
    h.label.attr("for", "add-username").children("Add someone by username"),
    h.input.id("add-username").attr("autocomplete", "off").value(model.addUsername)
      .on("input", ({ value }) => ThreadMessage.UpdatedAddUsername({ username: value })),
    h.label.attr("for", "add-role").children("As"),
    h.select.id("add-role").value(model.addRole).on("change", ({ value }) => ThreadMessage.ChangedAddRole({ role: value })).children(
      ThreadRole.literals.filter((role) => mayGrant(place, role)).map((role) => h.option.key(role).attr("value", role).children(roleLabel(role)))
    ),
    h.button.class("button").attr("type", "submit").disabled(sending).children("Add")
  )

const ProposalsView = (h: H, model: ThreadModel, detail: Detail) => {
  const member = detail.viewer.role !== null
  const sending = model.proposing._tag === "Sending"
  return h.section.class("threads-proposals").attr("aria-labelledby", "proposals-title").children(
    h.h2.id("proposals-title").children("Proposals"),
    h.p.class("muted").children(
      "Members propose statements for each other to calibrate blind. Each stays sealed, its words shown only to the member who proposed it, until the number of readings they chose is reached. Then it opens here with its results. These readings stay with the conversation."
    ),
    member && h.p(
      h.a.class("button").attr("href", AppRoute.Sessions.href({ search: { thread: detail.thread.id } }))
        .children("Calibrate this conversation's proposals")
    ),
    member && h.form.class("threads-composer").attr("aria-labelledby", "propose-title").on("submit", ThreadMessage.SubmittedProposal()).children(
      h.h3.id("propose-title").children("Propose a statement"),
      h.label.attr("for", "proposal-statement").children("Statement"),
      h.textarea.id("proposal-statement").attr("rows", "2").attr("maxlength", String(PROPOSAL_LIMITS.max)).value(model.proposal)
        .on("input", ({ value }) => ThreadMessage.UpdatedProposal({ statement: value })),
      h.label.attr("for", "proposal-threshold").children("Open it after this many readings by other members"),
      h.input.id("proposal-threshold").attr("type", "number").attr("min", String(PROPOSAL_THRESHOLD.min))
        .attr("max", String(PROPOSAL_THRESHOLD.max)).value(String(model.threshold))
        .on("input", ({ value }) => ThreadMessage.ChangedThreshold({ threshold: value })),
      h.p.class("threads-status").attr("role", "status").children(
        model.proposing._tag === "Posted" ? "Your proposal is sealed and waiting for readings." : ""
      ),
      model.proposing._tag === "Failed" && h.p.attr("role", "alert").children(model.proposing.reason),
      h.button.class("button").attr("type", "submit").disabled(sending).children(sending ? "Proposing…" : "Propose")
    ),
    detail.proposals.length === 0
      ? h.p.class("muted").children("No proposals yet.")
      : h.ul.class("threads-proposal-list").attr("aria-label", "Proposals").children(detail.proposals.map((p) => ProposalRow(h, p)))
  )
}

const progress = (p: ProposalView) => `${p.readings} of ${plural(p.threshold, "reading", "readings")}`

const ProposalRow = (h: H, proposal: ProposalView) =>
  h.li.key(proposal.id).class(proposal.opened ? "threads-proposal is-open" : "threads-proposal").children(
    proposal.statement !== null
      ? h.p.class("threads-proposal-statement").children(`“${proposal.statement}”`)
      : h.p.class("threads-proposal-statement is-sealed").children("A sealed proposal"),
    h.p.class("threads-meta").children(
      proposal.yours ? "Your proposal" : `Proposed by ${proposal.author}`,
      ` · ${formatDay(proposal.createdAt)} · `,
      proposal.opened
        ? `Opened after ${plural(proposal.threshold, "reading", "readings")}`
        : `Sealed: ${progress(proposal)} so far`
    ),
    proposal.results !== null && Results(h, proposal.id, proposal.results)
  )

// An opened proposal's readings: 200 and above or below 200, and the ranges they
// finished in at the finest precision anyone read it at.
const Results = (h: H, id: string, results: Histogram) => {
  const finest = [...results.resolutions].reverse().find((r) => r.total > 0) ?? null
  const most = Math.max(1, ...(finest?.bins.map((b) => b.count) ?? []))
  const { above, below, threshold, total } = results.split
  return h.div.class("threads-results").children(
    h.p.children(
      `${plural(results.total, "reading", "readings")}: ${above} at ${threshold} and above (${share(above, total)}), ${below} below (${share(below, total)}).`
    ),
    finest !== null && h.table.class("threads-results-table").attr(
      "aria-label",
      finest.precision === EXACT ? "Exact readings" : `Ranges within ${finest.precision}`
    ).children(
      h.caption.children(
        finest.precision === EXACT ? "Where exact readings landed" : `Where readings within ${finest.precision} finished`
      ),
      h.thead(h.tr(h.th.attr("scope", "col").children("Range"), h.th.attr("scope", "col").children("Readings"))),
      h.tbody(
        finest.bins.map((bin) =>
          h.tr.key(`${id}-${bin.lo}`).children(
            h.th.attr("scope", "row").children(rangeLabel(bin.lo, bin.hi)),
            h.td.children(
              h.span.class("threads-bar").attr("style", `width: ${Math.round((bin.count / most) * 100)}%`).attr("aria-hidden", "true"),
              ` ${bin.count}`
            )
          )
        )
      )
    )
  )
}

const canReply = ({ thread, viewer }: Detail, signedIn: boolean) =>
  signedIn && viewer.canRead && thread.state === "open" && (thread.access === "open" || viewer.role !== null)

const RepliesView = (h: H, model: ThreadModel, detail: Detail, signedIn: boolean) => {
  const { replies, thread } = detail
  const sending = model.status._tag === "Sending"
  return h.section.class("threads-replies").attr("aria-labelledby", "replies-title").children(
    h.h2.id("replies-title").children(replies.length === 0 ? "Replies" : `${replies.length} ${replies.length === 1 ? "reply" : "replies"}`),
    replies.length === 0 && h.p.class("muted").children("No replies yet."),
    h.ol.class("threads-reply-list").children(
      replies.map((reply) =>
        h.li.key(reply.id).id(`reply-${reply.id}`).class("threads-reply").children(
          h.p.class("threads-meta").children(AuthorName(h, reply.author, reply.authorProfile), ` · ${formatDay(reply.createdAt)}`),
          paragraphs(reply.body).map((p, i) => h.p.key(String(i)).children(p))
        )
      )
    ),
    thread.state !== "open"
      ? h.p.class("threads-invite").children(
        thread.state === "locked"
          ? "This conversation is resting: it's here to read, and isn't taking new replies."
          : "This conversation has closed. Thank you to everyone who took part."
      )
      : !signedIn
      ? h.p.class("threads-invite").children("Sign in to reply. You can participate in an open conversation without joining it.")
      : !canReply(detail, signedIn)
      ? null
      : h.form.class("threads-composer").attr("aria-label", "Reply").on("submit", ThreadMessage.SubmittedReplyForm()).children(
        h.label.attr("for", "reply-body").children("Your reply"),
        h.textarea.id("reply-body").ref(ReplyBox).attr("rows", "4").attr("maxlength", "5000").value(model.reply)
          .on("input", ({ value }) => ThreadMessage.UpdatedReply({ body: value })),
        h.p.class("threads-status").attr("role", "status").children(model.status._tag === "Posted" ? "Your reply is posted." : ""),
        model.status._tag === "Failed" && h.p.attr("role", "alert").children(model.status.reason),
        h.button.class("button").attr("type", "submit").disabled(sending).children(sending ? "Posting…" : "Post reply")
      )
  )
}

// An author's name, linked to their public profile when they show their
// username (step 12).
const AuthorName = <M>(h: Html.H<M>, name: string, profile: string | null) =>
  profile === null ? name : h.a.attr("href", AppRoute.MemberProfile.href({ params: { username: profile } })).children(name)

export const ThreadPage = ThreadPageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      ThreadDetail.layer,
      PostReply.layer,
      JoinThread.layer,
      LeaveThread.layer,
      DecideRequest.layer,
      AddMember.layer,
      SetMemberRole.layer,
      RemoveMember.layer,
      ProposeStatement.layer
    ).pipe(Layer.provide(ThreadsClient.layer))
  )
)
