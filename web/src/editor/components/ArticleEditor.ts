// Edits one article: its summary and the words, link targets, image
// descriptions and captions of each block, starting from its current
// description (the approved edit, or the original article). The structure
// and identity of the article stay as they are.
//
// Proposing sends the edit to the server as a proposed description, which
// real calibration sessions then read (step 8); it needs sign-in. A draft
// keeps work in progress in this browser, as before, and is cleared once
// the edit is proposed. A copy saved in this browser by the earlier editor
// still loads.
import { Effect, Layer, Schema } from "effect"
import { Command, Component, Router, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { ArticleView } from "#articles/components/articleViews"
import { Article } from "#domain/Article"
import {
  decodeStored,
  edit,
  EditRefused,
  type Field,
  fieldLabel,
  fields,
  isEditOf,
  pathKey,
  recoveryJson,
  SOURCE_REVISION,
  type StoredCopy,
  storageKey
} from "#domain/editor"
import { ProposeDescription } from "../queries/Descriptions.ts"
import { DescriptionsClient } from "../services/DescriptionsClient.ts"
import { LocalCopies } from "../services/LocalCopies.ts"

const SaveMode = Schema.Literals(["local", "draft"])
type SaveMode = typeof SaveMode.Type

const Unusable = Schema.Struct({ reason: Schema.String, raw: Schema.String })

export const ArticleEditorMessage = UiSchema.TaggedEnum({
  LoadedCopy: { saved: Schema.NullOr(Article), draft: Schema.NullOr(Article), revision: Schema.Int },
  FoundUnusableCopy: { reason: Schema.String, raw: Schema.String },
  FailedLoadCopy: {},
  EditedField: { key: Schema.String, value: Schema.String },
  ClickedSave: { mode: SaveMode },
  SavedCopy: { mode: SaveMode, revision: Schema.Int },
  FailedSave: { reason: Schema.String },
  ClickedPropose: {},
  ProposedEdit: {},
  FailedPropose: { reason: Schema.String },
  ClearedDraft: { revision: Schema.Int },
  AttemptedLeave: { attempt: Router.Attempt },
  ClickedLeaveAnyway: {},
  ClickedStay: {}
})
export type ArticleEditorMessage = typeof ArticleEditorMessage.Type

const storageRefused = "This browser isn't letting the editor keep copies (private browsing can do this). Copy the recovery JSON to keep your work."

// Reads the stored copy for an article, if there is one.
export class LoadCopy extends Command.Service<LoadCopy>()("editor/LoadCopy", {
  args: { original: Article, hash: Schema.String },
  success: ArticleEditorMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const copies = yield* LocalCopies
    return ({ hash, original }) =>
      copies.read(storageKey(original.id)).pipe(
        Effect.map((raw) => {
          if (raw === null) return ArticleEditorMessage.LoadedCopy({ saved: null, draft: null, revision: 0 })
          const decoded = decodeStored(raw, original, hash)
          return decoded.ok
            ? ArticleEditorMessage.LoadedCopy({ saved: decoded.copy.saved, draft: decoded.copy.draft, revision: decoded.copy.revision })
            : ArticleEditorMessage.FoundUnusableCopy({ reason: decoded.reason, raw })
        }),
        Effect.catch(() => Effect.succeed(ArticleEditorMessage.FailedLoadCopy()))
      )
  }))
}

// Saves the document, or a draft of it, as the next revision. Refuses when
// another tab saved since this one loaded, so nothing is overwritten
// unseen. With `replaceUnusable`, a stored copy that can't be read is
// replaced.
export class SaveCopy extends Command.Service<SaveCopy>()("editor/SaveCopy", {
  args: {
    original: Article,
    hash: Schema.String,
    document: Article,
    expected: Schema.Int,
    mode: SaveMode,
    replaceUnusable: Schema.Boolean
  },
  success: ArticleEditorMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const copies = yield* LocalCopies
    return ({ document, expected, hash, mode, original, replaceUnusable }) =>
      Effect.gen(function*() {
        const key = storageKey(original.id)
        const raw = yield* copies.read(key)
        const decoded = raw === null ? null : decodeStored(raw, original, hash)
        const current = decoded !== null && decoded.ok ? decoded.copy : null
        if (decoded !== null && !decoded.ok && !replaceUnusable) {
          return ArticleEditorMessage.FailedSave({ reason: decoded.reason })
        }
        if ((current?.revision ?? 0) !== expected) {
          return ArticleEditorMessage.FailedSave({
            reason: "This article's copy was saved in another tab. Copy the recovery JSON, then reload to see the newer copy."
          })
        }
        if (!isEditOf(document, original)) return ArticleEditorMessage.FailedSave({ reason: "The copy changes more than the editable text." })
        const revision = (current?.revision ?? 0) + 1
        const record: StoredCopy = {
          schema: 1,
          articleId: original.id,
          sourceRevision: SOURCE_REVISION,
          sourceHash: hash,
          revision,
          saved: mode === "local" ? document : current?.saved ?? null,
          draft: mode === "draft" ? document : null
        }
        yield* copies.write(key, JSON.stringify(record))
        return ArticleEditorMessage.SavedCopy({ mode, revision })
      }).pipe(Effect.catch(() => Effect.succeed(ArticleEditorMessage.FailedSave({ reason: storageRefused }))))
  }))
}

// Once an edit is proposed, its draft in this browser has done its job:
// clears it, keeping any saved copy. Does nothing when another tab saved
// since, or the browser refuses.
export class ClearDraft extends Command.Service<ClearDraft>()("editor/ClearDraft", {
  args: { original: Article, hash: Schema.String, expected: Schema.Int },
  success: ArticleEditorMessage
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const copies = yield* LocalCopies
    return ({ expected, hash, original }) =>
      Effect.gen(function*() {
        const key = storageKey(original.id)
        const raw = yield* copies.read(key)
        const decoded = raw === null ? null : decodeStored(raw, original, hash)
        if (decoded === null || !decoded.ok || decoded.copy.revision !== expected || decoded.copy.draft === null) {
          return ArticleEditorMessage.ClearedDraft({ revision: expected })
        }
        const revision = expected + 1
        yield* copies.write(key, JSON.stringify({ ...decoded.copy, revision, draft: null } satisfies StoredCopy))
        return ArticleEditorMessage.ClearedDraft({ revision })
      }).pipe(Effect.catch(() => Effect.succeed(ArticleEditorMessage.ClearedDraft({ revision: expected }))))
  }))
}

const proposeFailed = "Your edit couldn't be proposed. Check your connection, then try again. Your work is still here."

const Phase = Schema.Literals(["loading", "ready", "saving"])

export const ArticleEditorModel = Schema.Struct({
  phase: Phase,
  document: Article,
  saved: Schema.NullOr(Article),
  revision: Schema.Int,
  // Changes since the last save or draft.
  dirty: Schema.Boolean,
  // Typed values that aren't valid yet, and why, by field.
  pending: Schema.Record(Schema.String, Schema.String),
  errors: Schema.Record(Schema.String, Schema.String),
  notice: Schema.String,
  unusable: Schema.NullOr(Unusable),
  leaving: Schema.NullOr(Router.Attempt)
})
export type ArticleEditorModel = typeof ArticleEditorModel.Type

// The question about leaving takes focus when it appears, so keyboard and
// screen reader users meet it; staying returns focus to "Save a draft",
// which works signed in or out (proposing needs sign-in).
const StayButton = Html.ref("ArticleEditor.stay", "button")
const DraftButton = Html.ref("ArticleEditor.saveDraft", "button")
const focusStay = HtmlCommand.focus(StayButton, () => Component.noop)
const focusDraft = HtmlCommand.focus(DraftButton, () => Component.noop)

const omit = (record: Readonly<Record<string, string>>, key: string) => {
  const { [key]: _gone, ...rest } = record
  return rest
}

export const ArticleEditorNoDeps = Html.component({
  name: "ArticleEditor",
  // `article` is the original; `current` the approved edit, when there is
  // one, which editing starts from.
  props: Schema.Struct({ article: Article, hash: Schema.String, current: Schema.NullOr(Article), signedIn: Schema.Boolean }),
  model: ArticleEditorModel,
  message: ArticleEditorMessage
}).make({
  init: ($) =>
    $.set({
      phase: "loading",
      document: $.props.current ?? $.props.article,
      saved: null,
      revision: 0,
      dirty: false,
      pending: {},
      errors: {},
      notice: "Looking for a copy kept in this browser…",
      unusable: null,
      leaving: null
    }).run(LoadCopy.make({ original: $.props.article, hash: $.props.hash })),
  update: ($, message) =>
    ArticleEditorMessage.match(message, {
      LoadedCopy: ({ draft, revision, saved }) =>
        $.evolve({
          phase: "ready",
          document: draft ?? saved ?? $.props.current ?? $.props.article,
          saved,
          revision,
          dirty: draft !== null,
          notice: draft !== null
            ? "Your draft is back. Propose it when it's ready, or keep editing."
            : saved !== null
            ? "Your saved copy is loaded."
            : "Ready. Save a draft to keep work in this browser; propose your edit to have it calibrated."
        }),
      FoundUnusableCopy: ({ raw, reason }) =>
        $.evolve({
          phase: "ready",
          unusable: { reason, raw },
          notice: `${reason} It's shown below so you can copy it; saving here replaces it.`
        }),
      FailedLoadCopy: () => $.evolve({ phase: "ready", notice: storageRefused }),
      EditedField: ({ key, value }) => {
        if ($.model.phase === "loading") return $.model
        const path = JSON.parse(key) as Field["path"]
        try {
          const document = edit($.model.document, path, value)
          return $.evolve({
            document,
            dirty: true,
            pending: omit($.model.pending, key),
            errors: omit($.model.errors, key),
            notice: "Unsaved changes. Save a draft or propose your edit before you leave."
          })
        } catch (error) {
          // Keep what was typed, outside the document, until it's valid.
          return $.evolve({
            dirty: true,
            pending: { ...$.model.pending, [key]: value },
            errors: { ...$.model.errors, [key]: error instanceof EditRefused ? error.message : "That value can't be used." },
            notice: "A field needs attention. What you typed is kept; saving waits until it's fixed."
          })
        }
      },
      ClickedSave: ({ mode }) => {
        if ($.model.phase !== "ready") return $.model
        if (Object.keys($.model.errors).length > 0) return $.evolve({ notice: "Fix the highlighted fields, then save." })
        return $.evolve({ phase: "saving", notice: mode === "local" ? "Saving…" : "Saving a draft…" }).run(
          SaveCopy.make({
            original: $.props.article,
            hash: $.props.hash,
            document: $.model.document,
            expected: $.model.revision,
            mode,
            replaceUnusable: $.model.unusable !== null
          })
        )
      },
      SavedCopy: ({ mode, revision }) =>
        $.evolve({
          phase: "ready",
          revision,
          unusable: null,
          dirty: false,
          saved: mode === "local" ? $.model.document : $.model.saved,
          notice: mode === "local"
            ? "Saved in this browser."
            : "Draft saved in this browser. Your saved copy is unchanged."
        }),
      FailedSave: ({ reason }) => $.evolve({ phase: "ready", notice: reason }),
      ClickedPropose: () => {
        if ($.model.phase !== "ready" || !$.props.signedIn) return $.model
        if (Object.keys($.model.errors).length > 0) return $.evolve({ notice: "Fix the highlighted fields, then propose your edit." })
        return $.evolve({ phase: "saving", notice: "Proposing your edit…" }).run(
          ProposeDescription.make({ params: { topic: $.props.article.id }, payload: { body: $.model.document } }).pipe(
            Command.match({
              onSuccess: () => ArticleEditorMessage.ProposedEdit(),
              onFailure: (error) =>
                ArticleEditorMessage.FailedPropose({
                  reason: error._tag === "InvalidDescription" || error._tag === "TooManyProposals" ||
                      error._tag === "DescriptionUnavailable" || error._tag === "Unauthorized"
                    ? error.message
                    : proposeFailed
                })
            })
          )
        )
      },
      ProposedEdit: () =>
        $.evolve({
          phase: "ready",
          dirty: false,
          notice: "Proposed. Real calibration sessions will read your edit; see where it stands below."
        }).run(ClearDraft.make({ original: $.props.article, hash: $.props.hash, expected: $.model.revision })),
      FailedPropose: ({ reason }) => $.evolve({ phase: "ready", notice: reason }),
      ClearedDraft: ({ revision }) => $.evolve({ revision }),
      AttemptedLeave: ({ attempt }) => $.evolve({ leaving: attempt }).run(focusStay),
      ClickedStay: () => $.evolve({ leaving: null }).run(focusDraft),
      ClickedLeaveAnyway: () =>
        $.model.leaving === null
          ? $.model
          : $.evolve({ dirty: false, leaving: null }).run(Router.Retry.make({ attempt: $.model.leaving }).pipe(Command.asNoop))
    }),
  // Unsaved work holds navigation, and asks before leaving.
  subscriptions: ({ model }) => [
    model.dirty && Router.blocked("topic-editor", (attempt) => ArticleEditorMessage.AttemptedLeave({ attempt }))
  ],
  view: (h, model) => {
    const article = model.document
    const all = fields(article)
    const indexed = all.map((field, index) => ({ field, index }))
    const busy = model.phase !== "ready"
    const invalid = Object.keys(model.errors).length > 0
    return h.div.class("editor").children(
      h.div.class("editor-actions").attr("role", "group").attr("aria-label", "Save").children(
        h.button.class("button").attr("type", "button").disabled(busy || invalid || !h.props.signedIn)
          .attr("aria-describedby", h.props.signedIn ? undefined : "editor-sign-in")
          .on("click", ArticleEditorMessage.ClickedPropose()).children("Propose this edit"),
        h.button.class("link-button").ref(DraftButton).attr("type", "button").disabled(busy || invalid)
          .on("click", ArticleEditorMessage.ClickedSave({ mode: "draft" })).children("Save a draft"),
        h.p.class("editor-status").attr("role", "status").children(model.notice),
        !h.props.signedIn && h.p.id("editor-sign-in").class("muted").children(
          "Sign in to propose your edit. Drafts stay in this browser either way, and calibrating is open to everyone."
        )
      ),
      model.leaving !== null && h.div.class("editor-leaving").attr("role", "alertdialog").attr("aria-labelledby", "editor-leaving-title")
        .children(
          h.p.id("editor-leaving-title").children("You have unsaved changes. Leave without saving them?"),
          h.div.class("answer-row").children(
            h.button.class("button").ref(StayButton).attr("type", "button").on("click", ArticleEditorMessage.ClickedStay())
              .children("Stay and save"),
            h.button.class("link-button").attr("type", "button").on("click", ArticleEditorMessage.ClickedLeaveAnyway())
              .children("Leave without saving")
          )
        ),
      model.unusable !== null && h.div.class("editor-unusable").children(
        h.label.attr("for", "editor-stored").children("The copy kept in this browser, as it is"),
        h.textarea.id("editor-stored").attr("readonly", "").attr("rows", "5").value(model.unusable.raw)
      ),
      h.section.class("editor-fields").attr("aria-labelledby", "editor-fields-title").children(
        h.h2.id("editor-fields-title").children("Article text"),
        h.p.class("muted").children("Edit the summary, then the words of each block, in reading order."),
        FieldView(h, model, indexed[0]!.field, 0, busy),
        article.blocks.map((block, i) => {
          const own = indexed.filter(({ field }) => field.path[0] === "blocks" && field.path[1] === i)
          const kind = block.kind === "heading" ? "Heading" : block.kind === "list" ? "List" : block.kind === "figure" ? "Figure" : "Paragraph"
          return h.fieldset.key(String(i)).class("editor-block").children(
            h.legend(`Block ${i + 1} · ${kind}`),
            block.kind === "figure" && h.p.class("muted").children("The figure itself stays as it is; its description and caption are yours to edit."),
            own.map(({ field, index }) => FieldView(h, model, field, index, busy))
          )
        })
      ),
      h.details.class("editor-panel").children(
        h.summary("Preview your changes"),
        h.p.class("lede").children(article.summary),
        ArticleView(h, article)
      ),
      h.details.class("editor-panel").children(
        h.summary("Copy recovery JSON"),
        h.p("Copy this before clearing your browser's storage. Values still being fixed are included."),
        h.textarea.attr("readonly", "").attr("rows", "8").attr("aria-label", "Recovery JSON").value(
          recoveryJson({ hash: h.props.hash, revision: model.revision, document: article, pending: model.pending })
        )
      )
    )
  }
})

type H = Html.H<ArticleEditorMessage>

const FieldView = (h: H, model: ArticleEditorModel, field: Field, index: number, busy: boolean) => {
  const key = pathKey(field.path)
  const id = `editor-field-${field.path.join("-")}`
  const error = model.errors[key]
  const value = model.pending[key] ?? field.value
  const label = h.label.attr("for", id).children(fieldLabel(field, index))
  const control = field.choices !== undefined
    ? h.select.id(id).disabled(busy).attr("aria-invalid", error !== undefined ? "true" : "false")
      .on("change", ({ value }) => ArticleEditorMessage.EditedField({ key, value }))
      .children(field.choices.map((choice) =>
        h.option.key(choice).attr("value", choice).selected(choice === value)
          .children(choice === "absent" ? "Default" : choice === "true" ? "Numbered" : choice === "false" ? "Bulleted" : choice)
      ))
    : h.textarea.id(id).disabled(busy).attr("rows", field.path[0] === "summary" ? "3" : "2").value(value)
      .attr("aria-invalid", error !== undefined ? "true" : "false")
      .attr("aria-describedby", error !== undefined ? `${id}-error` : undefined)
      .on("input", ({ value }) => ArticleEditorMessage.EditedField({ key, value }))
  return h.div.key(key).class("editor-field").children(
    label,
    control,
    error !== undefined && h.p.id(`${id}-error`).class("editor-error").attr("role", "alert").children(error)
  )
}

export const ArticleEditor = ArticleEditorNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      Layer.mergeAll(LoadCopy.layer, SaveCopy.layer, ClearDraft.layer).pipe(Layer.provide(LocalCopies.layer)),
      ProposeDescription.layer.pipe(Layer.provide(DescriptionsClient.layer))
    )
  )
)
