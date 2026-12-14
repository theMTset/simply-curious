// Upcoming events, soonest first. The type and "virtual only" filters live in
// the URL. Times show in the viewer's own timezone. Loaded on demand.
import "./Events.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { type EventSummary, eventTypes, formatEventTime, isoTime, viewerZone } from "#domain/Events"
import { EventList } from "#events/queries/Events"
import { EventsClient } from "#events/services/EventsClient"
import { AppRoute } from "#routes"

export const EventsRoute = AppRoute.subset(["Events"])
export type EventsRoute = typeof EventsRoute.Type

// The browser's timezone, or UTC when it doesn't say.
export const localZone = (): string => viewerZone(Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC")

// The events that pass the filters.
export const visibleEvents = (
  events: ReadonlyArray<EventSummary>,
  filters: { readonly type: string | undefined; readonly virtualOnly: boolean }
): ReadonlyArray<EventSummary> =>
  events.filter((event) =>
    (filters.type === undefined || filters.type === "" || event.type === filters.type) &&
    (!filters.virtualOnly || event.isVirtual)
  )

// The usual types, then any others the events carry, then the chosen one.
export const typeOptions = (events: ReadonlyArray<EventSummary>, chosen: string | undefined): ReadonlyArray<string> => [
  ...new Set<string>([
    ...eventTypes,
    ...events.map((event) => event.type),
    ...(chosen === undefined || chosen === "" ? [] : [chosen])
  ])
]

export const EventsMessage = UiSchema.TaggedEnum({
  ChangedType: { type: Schema.String },
  ToggledVirtual: { checked: Schema.Boolean }
})
export type EventsMessage = typeof EventsMessage.Type

export const EventsPageNoDeps = Html.component({
  name: "EventsPage",
  props: Schema.Struct({ route: EventsRoute }),
  model: Schema.Struct({}),
  message: EventsMessage,
  queries: { events: { query: EventList, args: () => ({}) } }
}).make({
  init: () => ({}),
  update: ($, message) => {
    const route = $.props.route
    return EventsMessage.match(message, {
      ChangedType: ({ type }) =>
        $.run(Router.patchSearch(AppRoute, route, { type: type === "" ? undefined : type }).pipe(Command.asNoop)),
      ToggledVirtual: ({ checked }) =>
        $.run(Router.patchSearch(AppRoute, route, { virtual: checked ? "1" : undefined }).pipe(Command.asNoop))
    })
  },
  subscriptions: ({ queries }) => [AsyncResult.isInitial(queries.events) && Router.unsettled],
  head: () => [Head.title("Events")],
  view: (h) => {
    const route = h.props.route
    const virtualOnly = route.search.virtual === "1"
    const zone = localZone()
    const events = AsyncResult.isSuccess(h.queries.events) ? h.queries.events.value.events : []
    return h.section.class("page events").children(
      h.h1("Upcoming events"),
      h.p.class("lede").children("Workshops, meetups and gatherings for curious people. Come along, online or in person."),
      h.p.class("muted").children(`Times are shown in your timezone, ${zone}.`),
      h.p.children(h.a.class("button").attr("href", AppRoute.EventNew.href()).children("Add an event")),
      h.div.class("events-filters").attr("role", "group").attr("aria-label", "Filter events").children(
        h.div.children(
          h.label.attr("for", "events-type").children("Event type"),
          h.select.id("events-type").on("change", ({ value }) => EventsMessage.ChangedType({ type: value })).children(
            h.option.key("").attr("value", "").selected(route.search.type === undefined).children("All types"),
            typeOptions(events, route.search.type).map((type) =>
              h.option.key(type).attr("value", type).selected(route.search.type === type).children(type)
            )
          )
        ),
        h.label.class("events-checkbox").children(
          h.input.id("events-virtual").attr("type", "checkbox").checked(virtualOnly)
            .on("change", ({ checked }) => EventsMessage.ToggledVirtual({ checked })),
          "Virtual only"
        )
      ),
      AsyncResult.match(h.queries.events, {
        onInitial: () => h.p.class("muted").attr("role", "status").children("Loading events…"),
        onFailure: () => h.p.attr("role", "alert").children("The events couldn't be loaded. Check your connection, then reload."),
        onSuccess: ({ value }) => {
          const shown = visibleEvents(value.events, { type: route.search.type, virtualOnly })
          return h.div.children(
            h.p.class("muted").attr("role", "status").children(
              value.events.length === 0
                ? "No upcoming events yet. New ones will appear here."
                : shown.length === 0
                ? "No events match. Try another type, or include in-person events."
                : `${shown.length} ${shown.length === 1 ? "event" : "events"}`
            ),
            h.ul.class("events-list").attr("aria-label", "Upcoming events").children(
              shown.map((event) => EventCard(h, event, zone))
            )
          )
        }
      })
    )
  }
})

type H = Html.H<EventsMessage>

const EventCard = (h: H, event: EventSummary, zone: string) =>
  h.li.key(event.id).class("events-card").children(
    h.h2.class("events-card-title").children(
      h.a.attr("href", AppRoute.EventDetail.href({ params: { id: event.id } })).children(event.title)
    ),
    h.p.class("events-badges").children(
      h.span.class("events-badge").children(event.isVirtual ? "Virtual" : "In person"),
      h.span.class("events-badge").children(event.type)
    ),
    h.p.class("events-time").children(
      h.time.attr("datetime", isoTime(event.startsAt)).children(formatEventTime(event.startsAt, zone)),
      event.endsAt !== null && " – ",
      event.endsAt !== null && h.time.attr("datetime", isoTime(event.endsAt)).children(formatEventTime(event.endsAt, zone))
    ),
    event.description !== "" && h.p.class("events-description").children(event.description)
  )

export const EventsPage = EventsPageNoDeps.pipe(
  Component.provide(EventList.layer.pipe(Layer.provide(EventsClient.layer)))
)
