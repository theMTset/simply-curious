// One event. A signed-in member can say they're going; the member who added
// it can change it until it starts (EditEventPage.ts) and remove it, once
// they confirm; a site admin can remove it too. The page knows only what
// the viewer may do (`canEdit`, `canRemove`), never who is an admin.
// Loaded on demand.
import "./Events.css"
import { Layer, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { type EventDetail as Detail, formatEventTime, isoTime, safeLink } from "#domain/Events"
import { Attend, EventDetail, RemoveEvent } from "#events/queries/Events"
import { EventsClient } from "#events/services/EventsClient"
import { AppRoute } from "#routes"
import { Session } from "#session/components/Session"
import { localZone } from "./EventsPage.ts"

type DetailResult = AsyncResult.AsyncResult<Detail, { readonly _tag: string }>
const isMissing = (result: DetailResult) => Option.exists(AsyncResult.error(result), (error) => error._tag === "EventNotFound")

const AppNavigation = Router.navigable(AppRoute)

const AttendStatus = UiSchema.TaggedEnum({ Idle: {}, Sending: {}, Saved: {}, Failed: { reason: Schema.String } })

// Removing your own event: asked, confirmed and sending, or refused.
export const RemoveStatus = UiSchema.TaggedEnum({ Idle: {}, Asking: {}, Sending: {}, Failed: { reason: Schema.String } })

export const EventMessage = UiSchema.TaggedEnum({
  ClickedAttend: { attending: Schema.Boolean },
  SucceededAttend: {},
  FailedAttend: { reason: Schema.String },
  ClickedRemoveEvent: {},
  ClickedKeepEvent: {},
  ConfirmedRemoveEvent: {},
  SucceededRemoveEvent: {},
  FailedRemoveEvent: { reason: Schema.String }
})

const RemoveButton = Html.ref("Event.remove", "button")
const ConfirmRemove = Html.ref("Event.confirmRemove", "button")
const focusRemove = HtmlCommand.focus(RemoveButton, () => Component.noop)
const focusConfirmRemove = HtmlCommand.focus(ConfirmRemove, () => Component.noop)

export const EventPageNoDeps = Html.component({
  name: "EventPage",
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Struct({ status: AttendStatus, removal: RemoveStatus }),
  message: EventMessage,
  reads: { session: Session },
  queries: { event: { query: EventDetail, args: ({ props }) => ({ params: { id: props.id } }) } }
}).make({
  init: () => ({ status: AttendStatus.Idle(), removal: RemoveStatus.Idle() }),
  update: ($, message) =>
    EventMessage.match(message, {
      ClickedAttend: ({ attending }) =>
        $.model.status._tag === "Sending"
          ? $.model
          : $.evolve({ status: AttendStatus.Sending() }).run(
            Attend.make({ params: { id: $.props.id }, payload: { attending } }).pipe(Command.match({
              onSuccess: () => EventMessage.SucceededAttend(),
              onFailure: (error) =>
                EventMessage.FailedAttend({
                  reason: error._tag === "EventStarted" || error._tag === "Unauthorized"
                    ? error.message
                    : "That didn't go through. Check your connection, then try again."
                })
            }))
          ),
      SucceededAttend: () => $.evolve({ status: AttendStatus.Saved() }),
      FailedAttend: ({ reason }) => $.evolve({ status: AttendStatus.Failed({ reason }) }),
      ClickedRemoveEvent: () =>
        $.model.removal._tag === "Sending" ? $.model : $.evolve({ removal: RemoveStatus.Asking() }).run(focusConfirmRemove),
      ClickedKeepEvent: () => $.evolve({ removal: RemoveStatus.Idle() }).run(focusRemove),
      ConfirmedRemoveEvent: () =>
        $.model.removal._tag !== "Asking" ? $.model : $.evolve({ removal: RemoveStatus.Sending() }).run(
          RemoveEvent.make({ params: { id: $.props.id } }).pipe(Command.match({
            onSuccess: () => EventMessage.SucceededRemoveEvent(),
            onFailure: (error) =>
              EventMessage.FailedRemoveEvent({
                reason: error._tag === "NotYourEvent" || error._tag === "Unauthorized" || error._tag === "Forbidden"
                  ? error.message
                  : error._tag === "EventNotFound"
                  ? "This event has already been removed."
                  : "The event couldn't be removed. Check your connection, then try again."
              })
          }))
        ),
      SucceededRemoveEvent: () =>
        $.evolve({ removal: RemoveStatus.Idle() }).run(AppNavigation.Events.push({ search: {} }).pipe(Command.asNoop)),
      FailedRemoveEvent: ({ reason }) => $.evolve({ removal: RemoveStatus.Failed({ reason }) }).run(focusRemove)
    }),
  subscriptions: ({ queries }) => [AsyncResult.isInitial(queries.event) && Router.unsettled],
  head: ({ queries }) => [
    Head.title(
      AsyncResult.isSuccess(queries.event) ? queries.event.value.event.title : isMissing(queries.event) ? "Event not found" : "Event"
    )
  ],
  view: (h, model) => {
    const back = h.p.class("events-back").children(h.a.attr("href", AppRoute.Events.href({ search: {} })).children("All events"))
    return AsyncResult.match(h.queries.event, {
      onInitial: () => h.section.class("page events").children(back, h.h1("Event"), h.p.class("muted").attr("role", "status").children("Loading…")),
      onFailure: () =>
        h.section.class("page events").children(
          back,
          h.h1(isMissing(h.queries.event) ? "Event not found" : "Event"),
          h.p.attr("role", "alert").children(
            isMissing(h.queries.event)
              ? "That event isn't listed. The events page has everything coming up."
              : "The event couldn't be loaded. Check your connection, then reload."
          )
        ),
      onSuccess: ({ value: { addedBy, attending, canEdit, canRemove, event, going, mine }, waiting }) => {
        const zone = localZone()
        const signedIn = h.reads.session._tag === "SignedIn"
        const busy = model.status._tag === "Sending" || waiting
        const started = event.startsAt * 1000 <= Date.now()
        // The Worker sends only http(s) links; checked again before it
        // becomes an href.
        const link = event.link === null ? null : safeLink(event.link)
        return h.section.class("page events").children(
          back,
          h.article.class("events-detail").attr("aria-labelledby", "event-title").children(
            h.h1.id("event-title").children(event.title),
            h.p.class("events-badges").children(
              h.span.class("events-badge").children(event.isVirtual ? "Virtual" : "In person"),
              h.span.class("events-badge").children(event.type)
            ),
            h.p.class("events-time").children(
              h.time.attr("datetime", isoTime(event.startsAt)).children(formatEventTime(event.startsAt, zone)),
              event.endsAt !== null && " – ",
              event.endsAt !== null && h.time.attr("datetime", isoTime(event.endsAt)).children(formatEventTime(event.endsAt, zone))
            ),
            h.p.class("muted").children(`Times are shown in your timezone, ${zone}.`),
            event.description !== "" && h.p.class("events-description").children(event.description),
            link !== null && h.p.children(
              h.a.attr("href", link).attr("rel", "noopener noreferrer nofollow ugc").children(`Join or read more on ${new URL(link).host}`)
            ),
            addedBy !== null && h.p.class("muted").children(mine ? "You added this event." : `Added by ${addedBy}.`)
          ),
          signedIn && (canEdit || canRemove) && h.section.class("events-attend").attr("aria-labelledby", "manage-title").children(
            h.h2.id("manage-title").children(mine ? "Your event" : "Manage this event"),
            canEdit && h.p.children(
              h.a.class("button secondary").attr("href", AppRoute.EventEdit.href({ params: { id: event.id } })).children("Change this event")
            ),
            canRemove && (model.removal._tag === "Asking" || model.removal._tag === "Sending"
              ? h.div.attr("role", "group").attr("aria-label", "Remove this event?").children(
                h.p("Remove this event for everyone? This can't be undone."),
                h.div.class("answer-row").children(
                  h.button.ref(ConfirmRemove).class("button").attr("type", "button")
                    .attr("aria-disabled", model.removal._tag === "Sending" ? "true" : undefined)
                    .on("click", EventMessage.ConfirmedRemoveEvent())
                    .children(model.removal._tag === "Sending" ? "Removing…" : "Yes, remove it"),
                  h.button.class("link-button").attr("type", "button").disabled(model.removal._tag === "Sending")
                    .on("click", EventMessage.ClickedKeepEvent()).children("Keep it")
                )
              )
              : h.button.ref(RemoveButton).class("button secondary").attr("type", "button")
                .on("click", EventMessage.ClickedRemoveEvent()).children("Remove this event")),
            model.removal._tag === "Failed" && h.p.attr("role", "alert").children(model.removal.reason)
          ),
          h.section.class("events-attend").attr("aria-labelledby", "attend-title").children(
            h.h2.id("attend-title").children(started ? "Who came along" : "Coming along?"),
            h.p.attr("role", "status").children(
              started
                ? `${going} ${going === 1 ? "member" : "members"} said they'd come.`
                : attending
                ? going === 1 ? "You're going." : `You're going, with ${going - 1} ${going === 2 ? "other" : "others"}.`
                : going === 0
                ? "Be the first to say you're going."
                : `${going} ${going === 1 ? "member is" : "members are"} going.`
            ),
            started
              ? h.p.class("events-invite").children("This event has begun, so the guest list is settled. The events page has what's next.")
              : !signedIn
              ? h.p.class("events-invite").children("Sign in to say you're going.")
              : h.button.class("button").attr("type", "button").attr("aria-pressed", attending ? "true" : "false").disabled(busy)
                .on("click", EventMessage.ClickedAttend({ attending: !attending }))
                .children(attending ? "I'm going" : "I'll be there"),
            !started && signedIn && attending && h.p.class("muted").children("Changed your plans? Press the button again."),
            model.status._tag === "Failed" && h.p.attr("role", "alert").children(model.status.reason)
          )
        )
      }
    })
  }
})

export const EventPage = EventPageNoDeps.pipe(
  Component.provide(Layer.mergeAll(EventDetail.layer, Attend.layer, RemoveEvent.layer).pipe(Layer.provide(EventsClient.layer)))
)
