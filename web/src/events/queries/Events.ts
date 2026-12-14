import { Query, UiHttpApi } from "effect/ui"
import { EventsApi } from "#domain/Events"
import { SessionTag } from "#session/queries/Me"
import { EventsClient } from "../services/EventsClient.ts"

// Saying you're going invalidates this tag, so the event refetches.
export const EventsTag = Query.Tag("events")

export class EventList extends UiHttpApi.QueryService<EventList>()("events/EventList", {
  api: EventsApi,
  client: EventsClient,
  group: "events",
  endpoint: "list",
  staleTime: "1 minute",
  tags: [EventsTag]
}) {}

// Whether you're going depends on who's signed in.
export class EventDetail extends UiHttpApi.QueryService<EventDetail>()("events/EventDetail", {
  api: EventsApi,
  client: EventsClient,
  group: "events",
  endpoint: "get",
  staleTime: "30 seconds",
  tags: [EventsTag, SessionTag]
}) {}

export class Attend extends UiHttpApi.CommandService<Attend>()("events/Attend", {
  api: EventsApi,
  client: EventsClient,
  group: "events",
  endpoint: "attend",
  invalidates: () => [EventsTag]
}) {}

// A new event shows on the list, so the list refetches.
export class CreateEvent extends UiHttpApi.CommandService<CreateEvent>()("events/CreateEvent", {
  api: EventsApi,
  client: EventsClient,
  group: "events",
  endpoint: "create",
  invalidates: () => [EventsTag]
}) {}

// A changed event shows changed on the list and its page.
export class UpdateEvent extends UiHttpApi.CommandService<UpdateEvent>()("events/UpdateEvent", {
  api: EventsApi,
  client: EventsClient,
  group: "events",
  endpoint: "update",
  invalidates: () => [EventsTag]
}) {}

export class RemoveEvent extends UiHttpApi.CommandService<RemoveEvent>()("events/RemoveEvent", {
  api: EventsApi,
  client: EventsClient,
  group: "events",
  endpoint: "remove",
  invalidates: () => [EventsTag]
}) {}
