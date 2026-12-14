// Change an event (Matt, 2026-12-13): the member who added it can, until it
// starts, with the form and checks of the add page (`eventFormView`,
// `checkForm`) and its focused problem summary. The Worker applies the same
// rules (`eventProblems`), the origin check, creator only and not started,
// so a change can't get round the cap on upcoming events. Opens the event
// once it's saved. Loaded on demand.
import "./Events.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router } from "effect/ui"
import { Html } from "effect/ui/html"
import type { EventDetail as Detail } from "#domain/Events"
import { EventDetail, UpdateEvent } from "#events/queries/Events"
import { EventsClient } from "#events/services/EventsClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"
import {
  checkForm,
  EventForm,
  eventFormView,
  focusField,
  focusSummary,
  formFromEvent,
  NewEventMessage,
  SubmitStatus
} from "./NewEventPage.ts"

const AppNavigation = Router.navigable(AppRoute)

type DetailResult = AsyncResult.AsyncResult<Detail, { readonly _tag: string }>
const isMissing = (result: DetailResult) => Option.exists(AsyncResult.error(result), (error) => error._tag === "EventNotFound")

const connectionTrouble = "Your changes couldn't be saved. Check your connection, then try again."

export const EditEventModel = Schema.Struct({
  // Null until the member changes something: until then the form shows the
  // event as loaded.
  form: Schema.NullOr(EventForm),
  tried: Schema.Boolean,
  status: SubmitStatus
})

export const EditEventPageNoDeps = Html.component({
  name: "EditEventPage",
  props: Schema.Struct({ id: Schema.String }),
  model: EditEventModel,
  message: NewEventMessage,
  reads: { session: Session },
  queries: { event: { query: EventDetail, args: ({ props }) => ({ params: { id: props.id } }) } }
}).make({
  init: () => ({ form: null, tried: false, status: SubmitStatus.Idle() }),
  update: ($, message) => {
    // The form as it stands: the member's changes, else the loaded event.
    const current = () =>
      $.model.form ?? (AsyncResult.isSuccess($.queries.event) ? formFromEvent($.queries.event.value.event) : null)
    return NewEventMessage.match(message, {
      UpdatedField: ({ field, value }) => {
        const form = current()
        return form === null ? $.model : $.evolve({ form: { ...form, [field]: value } })
      },
      ToggledVirtual: ({ checked }) => {
        const form = current()
        return form === null ? $.model : $.evolve({ form: { ...form, isVirtual: checked } })
      },
      SubmittedEventForm: () => {
        const form = current()
        if (form === null || $.model.status._tag === "Sending") return $.model
        const { payload, problems } = checkForm(form, Math.floor(Date.now() / 1000))
        if (problems.length > 0) return $.evolve({ form, tried: true, status: SubmitStatus.Idle() }).run(focusSummary)
        return $.evolve({ form, tried: true, status: SubmitStatus.Sending() }).run(
          UpdateEvent.make({ params: { id: $.props.id }, payload }).pipe(Command.match({
            onSuccess: ({ id }) => NewEventMessage.SucceededUpdateEvent({ id }),
            onFailure: (error) =>
              error._tag === "InvalidEvent"
                ? NewEventMessage.FailedUpdateEvent({ problems: error.problems, reason: null })
                : NewEventMessage.FailedUpdateEvent({
                  problems: [],
                  reason: error._tag === "EventStarted" || error._tag === "NotYourEvent" || error._tag === "Unauthorized" ||
                      error._tag === "Forbidden"
                    ? error.message
                    : error._tag === "EventNotFound"
                    ? "This event has been removed."
                    : connectionTrouble
                })
          }))
        )
      },
      ClickedProblem: ({ field }) => $.run(focusField(field)),
      SucceededUpdateEvent: ({ id }) =>
        $.evolve({ form: null, tried: false, status: SubmitStatus.Idle() })
          .run(AppNavigation.EventDetail.push({ params: { id } }).pipe(Command.asNoop)),
      FailedUpdateEvent: ({ problems, reason }) =>
        $.evolve({ status: SubmitStatus.Refused({ problems, reason }) }).run(focusSummary),
      SucceededCreateEvent: () => $.model,
      FailedCreateEvent: () => $.model
    })
  },
  subscriptions: ({ queries }) => [AsyncResult.isInitial(queries.event) && Router.unsettled],
  head: ({ queries }) => [
    Head.title(
      AsyncResult.isSuccess(queries.event)
        ? `Change ${queries.event.value.event.title}`
        : isMissing(queries.event)
        ? "Event not found"
        : "Change an event"
    )
  ],
  view: (h, model) => {
    const session = h.reads.session
    const back = (id: string) =>
      h.p.class("events-back").children(h.a.attr("href", AppRoute.EventDetail.href({ params: { id } })).children("Back to the event"))
    if (session._tag !== "SignedIn") {
      return h.section.class("page events").children(
        back(h.props.id),
        h.h1("Change an event"),
        session._tag === "Loading"
          ? h.p.class("muted").attr("role", "status").children("Checking whether you're signed in…")
          : h.p.class("events-invite").children(
            "Sign in to change an event you added. Choose Sign in at the top of the page and we'll email you a link."
          )
      )
    }
    return AsyncResult.match(h.queries.event, {
      onInitial: () => h.section.class("page events").children(back(h.props.id), h.h1("Change an event"), h.p.class("muted").attr("role", "status").children("Loading…")),
      onFailure: () =>
        h.section.class("page events").children(
          h.p.class("events-back").children(h.a.attr("href", AppRoute.Events.href({ search: {} })).children("All events")),
          h.h1(isMissing(h.queries.event) ? "Event not found" : "Change an event"),
          h.p.attr("role", "alert").children(
            isMissing(h.queries.event)
              ? "That event isn't listed. The events page has everything coming up."
              : "The event couldn't be loaded. Check your connection, then reload."
          )
        ),
      onSuccess: ({ value: { canEdit, event, mine } }) => {
        // Once a change is under way, the form stays, even if the event
        // refetches meanwhile.
        if (!canEdit && model.form === null) {
          return h.section.class("page events").children(
            back(event.id),
            h.h1("Change an event"),
            h.p.attr("role", "alert").children(
              mine
                ? "This event has started, so it can't be changed."
                : "Only the member who added this event can change it."
            )
          )
        }
        const form = model.form ?? formFromEvent(event)
        return h.section.class("page events").children(
          back(event.id),
          h.h1("Change this event"),
          eventFormView(h, { form, tried: model.tried, status: model.status }, {
            label: "Change event",
            footnote: "Everyone who can see the event sees the changes. Members who said they're going stay on the list.",
            submit: "Save changes",
            sending: "Saving…",
            sendingNote: "Saving your changes…"
          })
        )
      }
    })
  }
})

export const EditEventPage = EditEventPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(EventDetail.layer, UpdateEvent.layer).pipe(Layer.provide(EventsClient.layer)))
)
