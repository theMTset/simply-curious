// Write an opinion article (/archive/opinion/write), edit your own, or
// propose an edit of someone else's (/archive/opinion/article/:id/edit).
// One form: title, subcategory, the text in the article format (with a
// preview), and, for the author, "Have this article calibrated", then
// Publish or Save as draft. A proposed edit is the whole new title and
// text; calibration decides it. The form checks with the rules the Worker
// uses (`opinionProblems`) and lists problems in a summary that takes
// focus. Loaded on demand.
import "../archive/Archive.css"
import "./Opinion.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import {
  EDIT_READINGS,
  OPINION_LIMITS,
  type OpinionDetail,
  OpinionField,
  type OpinionField as Field,
  OpinionProblem,
  opinionProblems,
  opinionSubcategories
} from "#domain/Opinion"
import { OpinionBody } from "#opinion/components/OpinionBody"
import { CreateOpinion, OpinionArticle, ProposeEdit, UpdateOpinion } from "#opinion/queries/Opinion"
import { OpinionClient } from "#opinion/services/OpinionClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"

const AppNavigation = Router.navigable(AppRoute)

export const OpinionForm = Schema.Struct({
  title: Schema.String,
  subcategory: Schema.String,
  body: Schema.String,
  calibrate: Schema.Boolean
})
export type OpinionForm = typeof OpinionForm.Type

export const emptyOpinion: OpinionForm = { title: "", subcategory: "", body: "", calibrate: false }

export const formFromArticle = (a: OpinionDetail): OpinionForm => ({
  title: a.title,
  subcategory: a.subcategory,
  body: a.body ?? "",
  calibrate: a.calibrate
})

// What the form is for.
export type Mode = "new" | "edit" | "propose" | "none"
export const modeOf = (id: string | null, detail: AsyncResult.AsyncResult<OpinionDetail, unknown>): Mode =>
  id === null
    ? "new"
    : !AsyncResult.isSuccess(detail)
    ? "none"
    : detail.value.canEdit
    ? "edit"
    : detail.value.canPropose
    ? "propose"
    : "none"

// Every problem with the form, for its mode.
export const formProblems = (form: OpinionForm, mode: Mode, catalogBody: boolean) =>
  opinionProblems(
    { title: form.title, body: form.body, ...(mode === "propose" ? {} : { subcategory: form.subcategory }) },
    !catalogBody
  )

const Status = UiSchema.TaggedEnum({
  Idle: {},
  Sending: {},
  Refused: { problems: Schema.Array(OpinionProblem), reason: Schema.NullOr(Schema.String) }
})

export const OpinionWriteMessage = UiSchema.TaggedEnum({
  UpdatedText: { field: Schema.Literals(["title", "subcategory", "body"]), value: Schema.String },
  ToggledCalibrate: { checked: Schema.Boolean },
  ToggledPreview: {},
  SubmittedOpinion: { publish: Schema.Boolean },
  ClickedProblem: { field: OpinionField },
  SucceededSave: { id: Schema.String },
  FailedSave: { problems: Schema.Array(OpinionProblem), reason: Schema.NullOr(Schema.String) }
})

const Summary = Html.ref("Opinion.summary", "h2")
const refs = {
  title: Html.ref("Opinion.title", "input"),
  subcategory: Html.ref("Opinion.subcategory", "select"),
  body: Html.ref("Opinion.body", "textarea")
}
const focusSummary = HtmlCommand.focus(Summary, () => Component.noop)
const focusField = (field: Field) =>
  field === "title"
    ? HtmlCommand.focus(refs.title, () => Component.noop)
    : field === "subcategory"
    // The kit types focus refs as HTMLElement; a select is one.
    ? HtmlCommand.focus(refs.subcategory as unknown as typeof refs.title, () => Component.noop)
    : HtmlCommand.focus(refs.body, () => Component.noop)

const trouble = "Your article couldn't be saved. Check your connection, then try again."

type DetailResult = AsyncResult.AsyncResult<OpinionDetail, { readonly _tag: string }>
const isMissing = (result: DetailResult) => Option.exists(AsyncResult.error(result), (e) => e._tag === "OpinionNotFound")

export const OpinionWritePageNoDeps = Html.component({
  name: "OpinionWritePage",
  props: Schema.Struct({ id: Schema.NullOr(Schema.String) }),
  model: Schema.Struct({ form: Schema.NullOr(OpinionForm), tried: Schema.Boolean, preview: Schema.Boolean, status: Status }),
  message: OpinionWriteMessage,
  reads: { session: Session },
  queries: {
    detail: {
      query: OpinionArticle,
      args: ({ props, reads }) =>
        props.id === null || reads.session._tag !== "SignedIn" ? undefined : { params: { id: props.id } }
    }
  }
}).make({
  init: () => ({ form: null, tried: false, preview: false, status: Status.Idle() }),
  update: ($, message) => {
    const current = (): OpinionForm =>
      $.model.form ?? (AsyncResult.isSuccess($.queries.detail) ? formFromArticle($.queries.detail.value) : emptyOpinion)
    const mode = modeOf($.props.id, $.queries.detail)
    const catalogBody = AsyncResult.isSuccess($.queries.detail) && $.queries.detail.value.catalogArticle !== null
    const failed = (error: { readonly _tag: string; readonly message?: string; readonly problems?: ReadonlyArray<typeof OpinionProblem.Type> }) =>
      error._tag === "InvalidOpinion" && error.problems !== undefined
        ? OpinionWriteMessage.FailedSave({ problems: error.problems, reason: null })
        : OpinionWriteMessage.FailedSave({
          problems: [],
          reason: error.message !== undefined && error._tag !== "OpinionNotFound"
            ? error.message
            : error._tag === "OpinionNotFound"
            ? "This article isn't available any more."
            : trouble
        })
    return OpinionWriteMessage.match(message, {
      UpdatedText: ({ field, value }) => $.evolve({ form: { ...current(), [field]: value } }),
      ToggledCalibrate: ({ checked }) => $.evolve({ form: { ...current(), calibrate: checked } }),
      ToggledPreview: () => $.evolve({ form: current(), preview: !$.model.preview }),
      SubmittedOpinion: ({ publish }) => {
        const form = current()
        if ($.model.status._tag === "Sending" || mode === "none") return $.model
        if (formProblems(form, mode, catalogBody).length > 0) {
          return $.evolve({ form, tried: true, status: Status.Idle() }).run(focusSummary)
        }
        const payload = { ...form, publish }
        const send = mode === "new"
          ? CreateOpinion.make({ payload }).pipe(Command.match({
            onSuccess: ({ id }) => OpinionWriteMessage.SucceededSave({ id }),
            onFailure: failed
          }))
          : mode === "edit"
          ? UpdateOpinion.make({ params: { id: $.props.id! }, payload }).pipe(Command.match({
            onSuccess: ({ id }) => OpinionWriteMessage.SucceededSave({ id }),
            onFailure: failed
          }))
          : ProposeEdit.make({ params: { id: $.props.id! }, payload: { title: form.title, body: form.body } }).pipe(Command.match({
            onSuccess: () => OpinionWriteMessage.SucceededSave({ id: $.props.id! }),
            onFailure: failed
          }))
        return $.evolve({ form, tried: true, status: Status.Sending() }).run(send)
      },
      ClickedProblem: ({ field }) => $.run(focusField(field)),
      SucceededSave: ({ id }) =>
        $.evolve({ form: null, tried: false, status: Status.Idle() })
          .run(AppNavigation.OpinionArticle.push({ params: { id } }).pipe(Command.asNoop)),
      FailedSave: ({ problems, reason }) => $.evolve({ status: Status.Refused({ problems, reason }) }).run(focusSummary)
    })
  },
  head: ({ props, queries }) => {
    const mode = modeOf(props.id, queries.detail)
    return [Head.title(mode === "new" ? "Write an opinion article" : mode === "propose" ? "Propose an edit" : "Edit your article")]
  },
  view: (h, model) => {
    const session = h.reads.session
    const id = h.props.id
    const back = h.nav.attr("aria-label", "Archive").children(
      h.ul.class("archive-links").children(
        h.li(h.a.class("archive-chip").attr("href", AppRoute.Opinion.href({ search: {} })).children("All of Opinion")),
        id !== null &&
          h.li(h.a.class("archive-chip").attr("href", AppRoute.OpinionArticle.href({ params: { id } })).children("Back to the article"))
      )
    )
    const mode = modeOf(id, h.queries.detail)
    const heading = mode === "new" || id === null ? "Write an opinion article" : mode === "propose" ? "Propose an edit" : "Edit your article"
    const page = (...children: ReadonlyArray<unknown>) =>
      h.section.class("archive archive-reading").children(back, h.p.class("eyebrow").children("Opinion"), h.h1(heading), ...(children as Array<never>))
    if (session._tag !== "SignedIn") {
      return page(
        session._tag === "Loading"
          ? h.p.class("muted").attr("role", "status").children("Checking whether you're signed in…")
          : h.p.class("lede").children(
            "Sign in to write an article or propose an edit. Choose Sign in at the top of the page and we'll email you a link. No password needed."
          )
      )
    }
    if (id !== null && !AsyncResult.isSuccess(h.queries.detail)) {
      return page(
        AsyncResult.isInitial(h.queries.detail)
          ? h.p.class("muted").attr("role", "status").children("Loading the article…")
          : h.p.attr("role", "alert").children(
            isMissing(h.queries.detail) ? "That article isn't available." : "The article couldn't be loaded. Check your connection, then reload."
          )
      )
    }
    if (mode === "none") {
      return page(h.p.class("lede").children("This article can't be edited or take proposed edits right now."))
    }
    const detail = AsyncResult.isSuccess(h.queries.detail) ? h.queries.detail.value : null
    const catalogBody = detail?.catalogArticle != null
    const form = model.form ?? (detail === null ? emptyOpinion : formFromArticle(detail))
    const sending = model.status._tag === "Sending"
    const own = model.tried ? formProblems(form, mode, catalogBody) : []
    const refused = model.status._tag === "Refused" ? model.status : null
    const problems = [...own, ...(refused?.problems ?? []).filter((p) => !own.some((o) => o.field === p.field))]
    const reason = refused?.reason ?? null
    const problemOf = (field: Field) => problems.find((p) => p.field === field)?.message ?? null
    const errorLine = (field: Field) => {
      const problem = problemOf(field)
      return problem !== null && h.p.class("opinion-error").id(`opinion-${field}-error`).children(problem)
    }
    const describedBy = (field: Field, hint: boolean) =>
      [hint ? `opinion-${field}-hint` : null, problemOf(field) !== null ? `opinion-${field}-error` : null]
        .filter((x) => x !== null).join(" ") || undefined
    const invalid = (field: Field) => problemOf(field) !== null ? "true" : undefined

    return page(
      h.p.class("lede").children(
        mode === "new"
          ? "Say what you think, in your own words. Your article is shown with your public name."
          : mode === "propose"
          ? `Change the title or text below. Your edit is sealed and calibrated blind by ${EDIT_READINGS} other members; if calibration finds it improves the article, it replaces the text. Only you see it meanwhile.`
          : "Your changes show as soon as you save. Edits others proposed against the old text are set aside."
      ),
      (problems.length > 0 || reason !== null) &&
        h.div.class("opinion-summary").attr("aria-labelledby", "opinion-problems").children(
          h.h2.ref(Summary).id("opinion-problems").attr("tabindex", "-1").children("There's a problem with the article"),
          reason !== null && h.p.children(reason),
          problems.length > 0 && h.ul.children(
            problems.map((problem) =>
              h.li.key(problem.field).children(
                h.button.class("link-button").attr("type", "button")
                  .on("click", OpinionWriteMessage.ClickedProblem({ field: problem.field })).children(problem.message)
              )
            )
          )
        ),
      h.form.class("opinion-form").attr("novalidate", "").attr("aria-label", heading)
        .on("submit", OpinionWriteMessage.SubmittedOpinion({ publish: mode !== "edit" || detail?.status !== "draft" })).children(
          h.div.class("opinion-field").children(
            h.label.attr("for", "opinion-title").children("Title"),
            errorLine("title"),
            h.input.ref(refs.title).id("opinion-title").attrs({
              type: "text",
              autocomplete: "off",
              maxlength: String(OPINION_LIMITS.title),
              "aria-invalid": invalid("title"),
              "aria-describedby": describedBy("title", false)
            }).value(form.title).on("input", ({ value }) => OpinionWriteMessage.UpdatedText({ field: "title", value }))
          ),
          mode !== "propose" && h.div.class("opinion-field").children(
            h.label.attr("for", "opinion-subcategory").children("Subcategory"),
            errorLine("subcategory"),
            h.select.ref(refs.subcategory).id("opinion-subcategory").attrs({
              "aria-invalid": invalid("subcategory"),
              "aria-describedby": describedBy("subcategory", false)
            }).on("change", ({ value }) => OpinionWriteMessage.UpdatedText({ field: "subcategory", value })).children(
              h.option.attr("value", "").attr("selected", form.subcategory === "" ? "" : undefined).children("Choose one"),
              opinionSubcategories.map((s) =>
                h.option.key(s.slug).attr("value", s.slug).attr("selected", form.subcategory === s.slug ? "" : undefined).children(s.label)
              )
            )
          ),
          !catalogBody && h.div.class("opinion-field").children(
            h.label.attr("for", "opinion-body").children("Article"),
            h.p.class("opinion-hint").id("opinion-body-hint").children(
              `Leave a blank line between paragraphs. ## starts a heading, > a quotation, - a list item. *Emphasis*, **strong** and [links](https://…) work too. No pictures or HTML. Up to ${OPINION_LIMITS.body.toLocaleString("en-US")} characters.`
            ),
            errorLine("body"),
            h.textarea.ref(refs.body).id("opinion-body").attrs({
              rows: "18",
              maxlength: String(OPINION_LIMITS.body),
              "aria-invalid": invalid("body"),
              "aria-describedby": describedBy("body", true)
            }).value(form.body).on("input", ({ value }) => OpinionWriteMessage.UpdatedText({ field: "body", value })),
            h.div(
              h.button.class("link-button").attr("type", "button").attr("aria-expanded", model.preview ? "true" : "false")
                .attr("aria-controls", "opinion-preview")
                .on("click", OpinionWriteMessage.ToggledPreview()).children(model.preview ? "Hide the preview" : "Preview")
            ),
            h.div.id("opinion-preview").class("opinion-preview").attr("hidden", model.preview ? undefined : "").children(
              model.preview && OpinionBody(h, form.body)
            )
          ),
          catalogBody && h.p.class("muted").children("This article's text and figures come from the archive and can't be changed here."),
          mode !== "propose" && h.label.class("opinion-check").children(
            h.input.id("opinion-calibrate").attr("type", "checkbox").checked(form.calibrate)
              .on("change", ({ checked }) => OpinionWriteMessage.ToggledCalibrate({ checked })),
            h.span(
              h.strong("Have this article calibrated. "),
              "Members will calibrate it blind, sealed in an envelope like any item, and its readings show with the article once revealed."
            )
          ),
          h.div.class("opinion-actions").children(
            mode === "propose"
              ? h.button.class("button").attr("type", "submit").attr("aria-disabled", sending ? "true" : undefined)
                .children(sending ? "Proposing…" : "Propose this edit")
              : [
                h.button.key("publish").class("button").attr("type", "button").attr("aria-disabled", sending ? "true" : undefined)
                  .on("click", OpinionWriteMessage.SubmittedOpinion({ publish: true }))
                  .children(sending ? "Saving…" : detail?.status === "published" ? "Save changes" : "Publish"),
                detail?.status !== "removed" &&
                  h.button.key("draft").class("button secondary").attr("type", "button").attr("aria-disabled", sending ? "true" : undefined)
                    .on("click", OpinionWriteMessage.SubmittedOpinion({ publish: false }))
                    .children(detail?.status === "published" ? "Unpublish to a draft" : "Save as draft")
              ]
          ),
          h.p.class("muted").attr("role", "status").children(sending ? "Saving…" : "")
        )
    )
  }
})

export const OpinionWritePage = OpinionWritePageNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(OpinionArticle.layer, CreateOpinion.layer, UpdateOpinion.layer, ProposeEdit.layer)
      .pipe(Layer.provide(OpinionClient.layer))
  )
)
