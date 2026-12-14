// Add an event. Any signed-in member can; signed-out visitors are asked to
// sign in. The form checks every field with the rules the Worker uses
// (`eventProblems`), lists the problems in a summary that takes focus, and
// opens the new event once it's added. Loaded on demand. The form itself
// (`eventFormView`, its messages and checks) is shared with the page that
// changes an event (EditEventPage.ts).
import "./Events.css"
import { Layer, Schema } from "effect"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import {
  EVENT_LIMITS,
  type EventField,
  EventField as EventFieldSchema,
  type EventProblem,
  EventProblem as EventProblemSchema,
  eventProblems,
  type EventSummary,
  eventTypes,
  MAX_UPCOMING_EVENTS,
  type NewEvent
} from "#domain/Events"
import { CreateEvent } from "#events/queries/Events"
import { EventsClient } from "#events/services/EventsClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"
import { localZone } from "./EventsPage.ts"

const AppNavigation = Router.navigable(AppRoute)

// The form as typed. Times are `datetime-local` values ("2026-12-20T18:30"),
// read in the browser's timezone.
export const EventForm = Schema.Struct({
  title: Schema.String,
  type: Schema.String,
  isVirtual: Schema.Boolean,
  starts: Schema.String,
  ends: Schema.String,
  link: Schema.String,
  description: Schema.String
})
export type EventForm = typeof EventForm.Type

export const emptyForm: EventForm = {
  title: "",
  type: "Meetup",
  isVirtual: false,
  starts: "",
  ends: "",
  link: "",
  description: ""
}

const TextField = Schema.Literals(["title", "type", "starts", "ends", "link", "description"])
type TextField = typeof TextField.Type

// A `datetime-local` value as Unix seconds in the browser's timezone, or
// null when it isn't one.
export const localTimeToSeconds = (value: string): number | null => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000)
}

// Unix seconds as a `datetime-local` value in the browser's timezone, to
// the minute (the form's precision).
export const secondsToLocalTime = (seconds: number): string => {
  const d = new Date(seconds * 1000)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// An event as the form shows it, to change it.
export const formFromEvent = (event: EventSummary): EventForm => ({
  title: event.title,
  type: event.type,
  isVirtual: event.isVirtual,
  starts: secondsToLocalTime(event.startsAt),
  ends: event.endsAt === null ? "" : secondsToLocalTime(event.endsAt),
  link: event.link ?? "",
  description: event.description
})

const fieldOrder: ReadonlyArray<EventField> = ["title", "type", "startsAt", "endsAt", "link", "description"]

// The payload the form would send, and every problem with it, in form order.
export const checkForm = (form: EventForm, now: number): { readonly payload: NewEvent; readonly problems: ReadonlyArray<EventProblem> } => {
  const startsAt = localTimeToSeconds(form.starts)
  const endsBlank = form.ends.trim() === ""
  const endsAt = endsBlank ? null : localTimeToSeconds(form.ends)
  const payload: NewEvent = {
    title: form.title,
    description: form.description,
    type: form.type,
    isVirtual: form.isVirtual,
    startsAt: startsAt ?? 0,
    endsAt,
    link: form.link
  }
  const problems = eventProblems(payload, now).filter((p) =>
    !(startsAt === null && (p.field === "startsAt" || p.field === "endsAt"))
  )
  const extra: Array<EventProblem> = []
  if (startsAt === null) {
    extra.push({ field: "startsAt", message: form.starts === "" ? "Choose the date and time it starts." : "Enter the start as a date and time." })
  }
  if (!endsBlank && endsAt === null) extra.push({ field: "endsAt", message: "Enter the end as a date and time, or leave it empty." })
  const all = [...problems.filter((p) => !extra.some((e) => e.field === p.field)), ...extra]
  return { payload, problems: fieldOrder.flatMap((field) => all.filter((p) => p.field === field).slice(0, 1)) }
}

export const SubmitStatus = UiSchema.TaggedEnum({
  Idle: {},
  Sending: {},
  // The Worker refused the event: its problems by field, or a reason for
  // the whole form.
  Refused: { problems: Schema.Array(EventProblemSchema), reason: Schema.NullOr(Schema.String) }
})

export const NewEventMessage = UiSchema.TaggedEnum({
  UpdatedField: { field: TextField, value: Schema.String },
  ToggledVirtual: { checked: Schema.Boolean },
  SubmittedEventForm: {},
  ClickedProblem: { field: EventFieldSchema },
  SucceededCreateEvent: { id: Schema.String },
  FailedCreateEvent: { problems: Schema.Array(EventProblemSchema), reason: Schema.NullOr(Schema.String) },
  // The page that changes an event (EditEventPage.ts) shares these messages.
  SucceededUpdateEvent: { id: Schema.String },
  FailedUpdateEvent: { problems: Schema.Array(EventProblemSchema), reason: Schema.NullOr(Schema.String) }
})
export type NewEventMessage = typeof NewEventMessage.Type

export const NewEventModel = Schema.Struct({
  form: EventForm,
  // Whether a submit was tried: from then on each field shows its problem.
  tried: Schema.Boolean,
  status: SubmitStatus
})

const Summary = Html.ref("NewEvent.summary", "h2")
export const focusSummary = HtmlCommand.focus(Summary, () => Component.noop)
const refs = {
  title: Html.ref("NewEvent.title", "input"),
  // On the chosen type's radio button.
  type: Html.ref("NewEvent.type", "input"),
  startsAt: Html.ref("NewEvent.startsAt", "input"),
  endsAt: Html.ref("NewEvent.endsAt", "input"),
  link: Html.ref("NewEvent.link", "input"),
  description: Html.ref("NewEvent.description", "textarea")
}
export const focusField = (field: EventField) => {
  switch (field) {
    case "description":
      return HtmlCommand.focus(refs.description, () => Component.noop)
    default:
      return HtmlCommand.focus(refs[field], () => Component.noop)
  }
}

const connectionTrouble = "Your event couldn't be added. Check your connection, then try again."

export const NewEventPageNoDeps = Html.component({
  name: "NewEventPage",
  model: NewEventModel,
  message: NewEventMessage,
  reads: { session: Session }
}).make({
  init: () => ({ form: emptyForm, tried: false, status: SubmitStatus.Idle() }),
  update: ($, message) =>
    NewEventMessage.match(message, {
      UpdatedField: ({ field, value }) => $.evolve({ form: { ...$.model.form, [field]: value } }),
      ToggledVirtual: ({ checked }) => $.evolve({ form: { ...$.model.form, isVirtual: checked } }),
      SubmittedEventForm: () => {
        if ($.model.status._tag === "Sending") return $.model
        const { payload, problems } = checkForm($.model.form, Math.floor(Date.now() / 1000))
        if (problems.length > 0) return $.evolve({ tried: true, status: SubmitStatus.Idle() }).run(focusSummary)
        return $.evolve({ tried: true, status: SubmitStatus.Sending() }).run(
          CreateEvent.make({ payload }).pipe(Command.match({
            onSuccess: ({ id }) => NewEventMessage.SucceededCreateEvent({ id }),
            onFailure: (error) =>
              error._tag === "InvalidEvent"
                ? NewEventMessage.FailedCreateEvent({ problems: error.problems, reason: null })
                : NewEventMessage.FailedCreateEvent({
                  problems: [],
                  reason: error._tag === "TooManyEvents" || error._tag === "Unauthorized" || error._tag === "Forbidden"
                    ? error.message
                    : connectionTrouble
                })
          }))
        )
      },
      ClickedProblem: ({ field }) => $.run(focusField(field)),
      SucceededCreateEvent: ({ id }) =>
        $.evolve({ form: emptyForm, tried: false, status: SubmitStatus.Idle() })
          .run(AppNavigation.EventDetail.push({ params: { id } }).pipe(Command.asNoop)),
      FailedCreateEvent: ({ problems, reason }) =>
        $.evolve({ status: SubmitStatus.Refused({ problems, reason }) }).run(focusSummary),
      SucceededUpdateEvent: () => $.model,
      FailedUpdateEvent: () => $.model
    }),
  head: () => [Head.title("Add an event")],
  view: (h, model) => {
    const session = h.reads.session
    const back = h.p.class("events-back").children(h.a.attr("href", AppRoute.Events.href({ search: {} })).children("All events"))
    if (session._tag !== "SignedIn") {
      return h.section.class("page events").children(
        back,
        h.h1("Add an event"),
        session._tag === "Loading"
          ? h.p.class("muted").attr("role", "status").children("Checking whether you're signed in…")
          : h.p.class("events-invite").children(
            "Sign in to add an event. Choose Sign in at the top of the page and we'll email you a link. No password needed."
          )
      )
    }
    return h.section.class("page events").children(
      back,
      h.h1("Add an event"),
      h.p.class("lede").children("A workshop, meetup or gathering curious people might like. Everyone can see it."),
      eventFormView(h, model, {
        label: "New event",
        footnote:
          `Your public name is shown as the one who added it. You can change or remove it later. You can have ${MAX_UPCOMING_EVENTS} upcoming events listed at a time.`,
        submit: "Add event",
        sending: "Adding…",
        sendingNote: "Adding your event…"
      })
    )
  }
})

// The words that differ between adding and changing an event.
export interface EventFormText {
  readonly label: string
  readonly footnote: string
  readonly submit: string
  readonly sending: string
  readonly sendingNote: string
}

// The event form, with its problem summary: shared by the pages that add
// and change an event.
export const eventFormView = (
  h: Html.H<NewEventMessage>,
  model: { readonly form: EventForm; readonly tried: boolean; readonly status: typeof SubmitStatus.Type },
  text: EventFormText
) => {
    const zone = localZone()
    const sending = model.status._tag === "Sending"
    // The form's own problems once a submit was tried, then any the Worker
    // found for fields the form passed.
    const own = model.tried ? checkForm(model.form, Math.floor(Date.now() / 1000)).problems : []
    const refused = model.status._tag === "Refused" ? model.status : null
    const problems = [
      ...own,
      ...(refused?.problems ?? []).filter((p) => !own.some((o) => o.field === p.field))
    ]
    const reason = refused?.reason ?? null
    const problemOf = (field: EventField) => problems.find((p) => p.field === field)?.message ?? null

    const describedBy = (field: EventField, hint: boolean) =>
      [hint ? `event-${field}-hint` : null, problemOf(field) !== null ? `event-${field}-error` : null].filter((x) => x !== null).join(" ") ||
      undefined
    const errorLine = (field: EventField) => {
      const problem = problemOf(field)
      return problem !== null && h.p.class("events-error").id(`event-${field}-error`).children(problem)
    }
    const hintLine = (field: EventField, text: string) => h.p.class("events-hint").id(`event-${field}-hint`).children(text)
    const invalid = (field: EventField) => problemOf(field) !== null ? "true" : undefined

    return [
      (problems.length > 0 || reason !== null) &&
        // Takes focus when it appears, so it's read out first.
        h.div.class("events-summary").attr("aria-labelledby", "event-problems").children(
          h.h2.ref(Summary).id("event-problems").attr("tabindex", "-1").children("There's a problem with the event"),
          reason !== null && h.p.children(reason),
          problems.length > 0 && h.ul.children(
            problems.map((problem) =>
              h.li.key(problem.field).children(
                h.button.class("link-button").attr("type", "button")
                  .on("click", NewEventMessage.ClickedProblem({ field: problem.field }))
                  .children(problem.message)
              )
            )
          )
        ),
      h.form.class("events-form").attr("novalidate", "").attr("aria-label", text.label)
        .on("submit", NewEventMessage.SubmittedEventForm())
        .children(
          h.div.class("events-field").children(
            h.label.attr("for", "event-title").children("Title"),
            errorLine("title"),
            h.input.ref(refs.title).id("event-title").attrs({
              type: "text",
              required: "",
              autocomplete: "off",
              maxlength: String(EVENT_LIMITS.title),
              "aria-invalid": invalid("title"),
              "aria-describedby": describedBy("title", false)
            }).value(model.form.title).on("input", ({ value }) => NewEventMessage.UpdatedField({ field: "title", value }))
          ),
          h.fieldset.class("events-field events-types").attr("aria-describedby", describedBy("type", false)).children(
            h.legend("Type"),
            errorLine("type"),
            eventTypes.map((type, i) => {
              const chosen = model.form.type === type ||
                (i === 0 && !(eventTypes as ReadonlyArray<string>).includes(model.form.type))
              const radio = h.input.id(`event-type-${type}`).attrs({ type: "radio", name: "event-type", value: type })
                .checked(model.form.type === type)
                .on("change", () => NewEventMessage.UpdatedField({ field: "type", value: type }))
              return h.label.key(type).class("events-checkbox").children(chosen ? radio.ref(refs.type) : radio, type)
            })
          ),
          h.label.class("events-checkbox").children(
            h.input.id("event-virtual").attr("type", "checkbox").checked(model.form.isVirtual)
              .on("change", ({ checked }) => NewEventMessage.ToggledVirtual({ checked })),
            "It's online (virtual)"
          ),
          h.div.class("events-field").children(
            h.label.attr("for", "event-startsAt").children("Starts"),
            hintLine("startsAt", `In your timezone, ${zone}.`),
            errorLine("startsAt"),
            h.input.ref(refs.startsAt).id("event-startsAt").attrs({
              type: "datetime-local",
              required: "",
              "aria-invalid": invalid("startsAt"),
              "aria-describedby": describedBy("startsAt", true)
            }).value(model.form.starts).on("input", ({ value }) => NewEventMessage.UpdatedField({ field: "starts", value }))
          ),
          h.div.class("events-field").children(
            h.label.attr("for", "event-endsAt").children("Ends (optional)"),
            hintLine("endsAt", "Up to 14 days after it starts."),
            errorLine("endsAt"),
            h.input.ref(refs.endsAt).id("event-endsAt").attrs({
              type: "datetime-local",
              "aria-invalid": invalid("endsAt"),
              "aria-describedby": describedBy("endsAt", true)
            }).value(model.form.ends).on("input", ({ value }) => NewEventMessage.UpdatedField({ field: "ends", value }))
          ),
          h.div.class("events-field").children(
            h.label.attr("for", "event-link").children("Link (optional)"),
            hintLine("link", "Where to join or read more, starting with https://."),
            errorLine("link"),
            h.input.ref(refs.link).id("event-link").attrs({
              type: "url",
              inputmode: "url",
              autocomplete: "url",
              maxlength: String(EVENT_LIMITS.link),
              "aria-invalid": invalid("link"),
              "aria-describedby": describedBy("link", true)
            }).value(model.form.link).on("input", ({ value }) => NewEventMessage.UpdatedField({ field: "link", value }))
          ),
          h.div.class("events-field").children(
            h.label.attr("for", "event-description").children("Description (optional)"),
            hintLine(
              "description",
              `What to expect, and where, if it's in person. Up to ${EVENT_LIMITS.description} characters.`
            ),
            errorLine("description"),
            h.textarea.ref(refs.description).id("event-description").attrs({
              rows: "6",
              maxlength: String(EVENT_LIMITS.description),
              "aria-invalid": invalid("description"),
              "aria-describedby": describedBy("description", true)
            }).value(model.form.description).on("input", ({ value }) => NewEventMessage.UpdatedField({ field: "description", value }))
          ),
          h.p.class("muted").children(text.footnote),
          // Not disabled while it sends, so keyboard focus stays on it.
          h.button.class("button").attr("type", "submit").attr("aria-disabled", sending ? "true" : undefined)
            .children(sending ? text.sending : text.submit),
          h.p.class("muted").attr("role", "status").children(sending ? text.sendingNote : "")
        )
    ]

}

export const NewEventPage = NewEventPageNoDeps.pipe(
  Component.provide(CreateEvent.layer.pipe(Layer.provide(EventsClient.layer)))
)
