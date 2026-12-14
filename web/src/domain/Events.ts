import { Schema } from "effect"
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api"
import { Forbidden, SessionAuth } from "./Auth.ts"

// Gatherings: workshops, meetups and the like. Times are Unix seconds; the
// browser shows them in the viewer's own timezone. There's no location
// field: the creator says where in the description, or gives a link.
// Signed-in members add events (step 11 of phase 5b), change their own
// upcoming ones and remove their own; site admins can remove any event
// (Matt, 2026-12-13); members can say they're going. Who added an event is shown only by
// their public name; their user id never leaves the Worker.

// The old site's event types. Older rows may carry other labels; those are
// shown as they are.
export const eventTypes = ["Workshop", "Conference", "Meetup", "Retreat", "Other"] as const

export const EventSummary = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  description: Schema.String,
  type: Schema.String,
  isVirtual: Schema.Boolean,
  startsAt: Schema.Int,
  endsAt: Schema.NullOr(Schema.Int),
  // An http(s) link for joining or details, or null.
  link: Schema.NullOr(Schema.String)
})
export type EventSummary = typeof EventSummary.Type

export const EventList = Schema.Struct({ events: Schema.Array(EventSummary) })
export type EventList = typeof EventList.Type

export const EventDetail = Schema.Struct({
  event: EventSummary,
  // How many members are going.
  going: Schema.Int,
  // Whether the signed-in member is going; false when signed out.
  attending: Schema.Boolean,
  // The public name of the member who added it; null for events added
  // with SQL.
  addedBy: Schema.NullOr(Schema.String),
  // Whether the signed-in member added it.
  mine: Schema.Boolean,
  // Whether the signed-in member may change it: they added it and it
  // hasn't started.
  canEdit: Schema.Boolean,
  // Whether the signed-in member may remove it: they added it, or they're
  // a site admin. Says nothing about who else is an admin.
  canRemove: Schema.Boolean
})
export type EventDetail = typeof EventDetail.Type

export const Attendance = Schema.Struct({ going: Schema.Int, attending: Schema.Boolean })
export type Attendance = typeof Attendance.Type

export class EventNotFound extends Schema.TaggedError<EventNotFound>()(
  "EventNotFound",
  { id: Schema.String },
  { httpApiStatus: 404 }
) {}

// The event has already started, so the list of who's going is settled.
export class EventStarted extends Schema.TaggedError<EventStarted>()(
  "EventStarted",
  { message: Schema.String },
  { httpApiStatus: 409 }
) {}

// Limits on a new event. Times: it starts in the future, within
// `aheadSeconds`, and ends (if it says) after it starts, within
// `durationSeconds`.
export const EVENT_LIMITS = {
  minTitle: 3,
  title: 120,
  description: 2000,
  link: 500,
  aheadSeconds: 2 * 366 * 86400,
  durationSeconds: 14 * 86400
} as const
// A member's upcoming events, at most. Past and removed ones don't count.
export const MAX_UPCOMING_EVENTS = 5

export const NewEvent = Schema.Struct({
  title: Schema.String,
  description: Schema.String,
  type: Schema.String,
  isVirtual: Schema.Boolean,
  startsAt: Schema.Int,
  endsAt: Schema.NullOr(Schema.Int),
  // "" for none.
  link: Schema.String
})
export type NewEvent = typeof NewEvent.Type

export const EventField = Schema.Literals(["title", "type", "startsAt", "endsAt", "link", "description"])
export type EventField = typeof EventField.Type

export const EventProblem = Schema.Struct({ field: EventField, message: Schema.String })
export type EventProblem = typeof EventProblem.Type

// Characters no event text should carry: control characters other than tab
// and newline (C0, DEL and C1), the bidi embedding, override and isolate
// controls (which can make text read differently from what it says), line
// and paragraph separators, and unpaired surrogates.
const CONTROL =
  /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\u2028\u2029]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/
// Invisible formatting characters (zero-width spaces, joiners and the like):
// a title needs at least `minTitle` characters besides these.
const FORMAT = /\p{Cf}/gu

// The link as it will be stored and shown, when it's an http or https URL
// with a host and no user name or password; otherwise null.
export const safeLink = (link: string): string | null => {
  const text = link.trim()
  if (text === "" || text.length > EVENT_LIMITS.link || CONTROL.test(text)) return null
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return null
  }
  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.hostname === "") return null
  if (url.username !== "" || url.password !== "") return null
  // Percent-encoding and punycode can make the stored form much longer than
  // what was typed.
  return url.href.length > EVENT_LIMITS.link ? null : url.href
}

// Every problem with a new event, one per field at most, in form order.
// Shared by the form and the Worker; `now` is Unix seconds.
export const eventProblems = (event: NewEvent, now: number): ReadonlyArray<EventProblem> => {
  const problems: Array<EventProblem> = []
  const add = (field: EventField, message: string) => problems.push({ field, message })
  const title = event.title.trim()
  if (title.replace(FORMAT, "").trim().length < EVENT_LIMITS.minTitle) add("title", "Give the event a title of at least 3 characters.")
  else if (title.length > EVENT_LIMITS.title) add("title", `Keep the title to ${EVENT_LIMITS.title} characters.`)
  else if (title.includes("\n") || title.includes("\t")) add("title", "Keep the title to one line of text.")
  else if (CONTROL.test(title)) add("title", "Remove the unusual characters from the title.")
  if (!(eventTypes as ReadonlyArray<string>).includes(event.type)) add("type", "Choose a type of event.")
  const { endsAt, startsAt } = event
  if (!Number.isSafeInteger(startsAt) || startsAt <= now) add("startsAt", "Choose a start time in the future.")
  else if (startsAt > now + EVENT_LIMITS.aheadSeconds) add("startsAt", "Choose a start time within the next two years.")
  if (endsAt !== null) {
    if (!Number.isSafeInteger(endsAt) || (Number.isSafeInteger(startsAt) && endsAt <= startsAt)) {
      add("endsAt", "Choose an end time after the start, or leave it empty.")
    } else if (Number.isSafeInteger(startsAt) && endsAt - startsAt > EVENT_LIMITS.durationSeconds) {
      add("endsAt", "An event can last up to 14 days.")
    }
  }
  if (event.link.trim() !== "" && safeLink(event.link) === null) {
    add("link", "Give a full web address starting with https:// or http://, or leave it empty.")
  }
  if (event.description.length > EVENT_LIMITS.description) {
    add("description", `Keep the description to ${EVENT_LIMITS.description} characters.`)
  } else if (CONTROL.test(event.description)) add("description", "Remove the unusual characters from the description.")
  return problems
}

// The event isn't valid: every problem found, by field.
export class InvalidEvent extends Schema.TaggedError<InvalidEvent>()(
  "InvalidEvent",
  { message: Schema.String, problems: Schema.Array(EventProblem) },
  { httpApiStatus: 400 }
) {}

export class TooManyEvents extends Schema.TaggedError<TooManyEvents>()(
  "TooManyEvents",
  { message: Schema.String },
  { httpApiStatus: 429 }
) {}

// Only the member who added an event can change it, and only they or a
// site admin can remove it.
export class NotYourEvent extends Schema.TaggedError<NotYourEvent>()(
  "NotYourEvent",
  { message: Schema.String },
  { httpApiStatus: 403 }
) {}

// Anyone can read upcoming events; saying you're going, adding an event,
// changing your own and removing one need a session.
export const EventsGroup = HttpApiGroup.make("events").add(
  HttpApiEndpoint.get("list", "/events", { success: EventList }),
  HttpApiEndpoint.get("get", "/events/:id", {
    params: { id: Schema.String },
    success: EventDetail,
    error: EventNotFound
  }),
  HttpApiEndpoint.put("attend", "/events/:id/attendance", {
    params: { id: Schema.String },
    payload: Schema.Struct({ attending: Schema.Boolean }),
    success: Attendance,
    error: [EventNotFound, EventStarted, Forbidden]
  }).middleware(SessionAuth),
  HttpApiEndpoint.post("create", "/events", {
    payload: NewEvent,
    success: Schema.Struct({ id: Schema.String }),
    error: [InvalidEvent, TooManyEvents, Forbidden]
  }).middleware(SessionAuth),
  // The member who added an upcoming event changes it, by the same rules
  // as a new one.
  HttpApiEndpoint.patch("update", "/events/:id", {
    params: { id: Schema.String },
    payload: NewEvent,
    success: Schema.Struct({ id: Schema.String }),
    error: [EventNotFound, EventStarted, InvalidEvent, NotYourEvent, Forbidden]
  }).middleware(SessionAuth),
  HttpApiEndpoint.delete("remove", "/events/:id", {
    params: { id: Schema.String },
    success: Schema.Struct({}),
    error: [EventNotFound, NotYourEvent, Forbidden]
  }).middleware(SessionAuth)
)

// "Sat, 12 Dec 2026, 18:00 GMT" style, in the given timezone, falling back to
// UTC when the browser doesn't know it.
export const viewerZone = (zone: string): string => {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone }).resolvedOptions().timeZone
  } catch {
    return "UTC"
  }
}
export const formatEventTime = (seconds: number, zone: string): string =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: viewerZone(zone),
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short"
  }).format(new Date(seconds * 1000))
export const isoTime = (seconds: number): string => new Date(seconds * 1000).toISOString()

// The events endpoints alone, for the browser: the slice's client covers only
// these, and pages that don't use them don't load them. Same paths as `Api`.
export class EventsApi extends HttpApi.make("simply-curious-events").add(EventsGroup).prefix("/api") {}
