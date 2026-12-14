import { assert, describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { Router } from "effect/ui"
import { HtmlCommand } from "effect/ui/html"
import { Story } from "effect/ui/testing"
import { CreateEvent } from "#events/queries/Events"
import { checkForm, emptyForm, formFromEvent, localTimeToSeconds, NewEventMessage, NewEventPageNoDeps, secondsToLocalTime } from "./NewEventPage.ts"

// A `datetime-local` value `hours` from now, in this machine's timezone.
const localIn = (hours: number) => {
  const d = new Date(Date.now() + hours * 3600_000)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

describe("NewEventPage", () => {
  it("reads datetime-local values in the browser's timezone", () => {
    const value = "2030-06-01T18:30"
    expect(localTimeToSeconds(value)).toBe(new Date(2030, 5, 1, 18, 30).getTime() / 1000)
    expect(localTimeToSeconds("")).toBeNull()
    expect(localTimeToSeconds("tomorrow")).toBeNull()
    expect(localTimeToSeconds("2030-13-45T99:99")).toBeNull()
  })

  it("shows an event's times as datetime-local values, and reads them back to the minute", () => {
    const seconds = new Date(2030, 5, 1, 18, 30).getTime() / 1000
    expect(secondsToLocalTime(seconds)).toBe("2030-06-01T18:30")
    expect(localTimeToSeconds(secondsToLocalTime(seconds + 42))).toBe(seconds)
  })

  it("fills the form from an event, to change it", () => {
    const startsAt = new Date(2030, 0, 2, 9, 5).getTime() / 1000
    expect(formFromEvent({
      id: "e",
      title: "Walk",
      description: "Bring a friend.",
      type: "Retreat",
      isVirtual: true,
      startsAt,
      endsAt: null,
      link: null
    })).toEqual({ title: "Walk", type: "Retreat", isVirtual: true, starts: "2030-01-02T09:05", ends: "", link: "", description: "Bring a friend." })
    expect(formFromEvent({
      id: "e",
      title: "Walk",
      description: "",
      type: "Meetup",
      isVirtual: false,
      startsAt,
      endsAt: startsAt + 3600,
      link: "https://example.org/"
    })).toMatchObject({ ends: "2030-01-02T10:05", link: "https://example.org/" })
  })

  it("lists one problem per field, in form order", () => {
    const now = Math.floor(Date.now() / 1000)
    expect(checkForm(emptyForm, now).problems).toEqual([
      { field: "title", message: "Give the event a title of at least 3 characters." },
      { field: "startsAt", message: "Choose the date and time it starts." }
    ])
    const later = checkForm({ ...emptyForm, title: "Walk", starts: localIn(5), ends: localIn(4), link: "javascript:alert(1)" }, now)
    expect(later.problems.map((p) => p.field)).toEqual(["endsAt", "link"])
    expect(checkForm({ ...emptyForm, title: "Walk", starts: localIn(-1) }, now).problems)
      .toEqual([{ field: "startsAt", message: "Choose a start time in the future." }])
  })

  it.effect("shows the problems and focuses the summary, then sends the event and opens it", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(NewEventPageNoDeps, {})
      s.send(NewEventMessage.SubmittedEventForm()).expectExact(HtmlCommand.Focus)
      assert.strictEqual(s.model.tried, true)
      assert.strictEqual(s.model.status._tag, "Idle")
      s.resolve(HtmlCommand.Focus, { found: true })
      // A problem in the summary moves focus to its field.
      s.send(NewEventMessage.ClickedProblem({ field: "startsAt" })).expectExact(HtmlCommand.Focus)
      s.resolve(HtmlCommand.Focus, { found: true })

      const starts = localIn(48)
      s.send(NewEventMessage.UpdatedField({ field: "title", value: "A curious walk" }))
        .send(NewEventMessage.UpdatedField({ field: "type", value: "Workshop" }))
        .send(NewEventMessage.ToggledVirtual({ checked: true }))
        .send(NewEventMessage.UpdatedField({ field: "starts", value: starts }))
        .send(NewEventMessage.UpdatedField({ field: "link", value: "https://example.org/walk" }))
        .send(NewEventMessage.UpdatedField({ field: "description", value: "Bring a friend." }))
        .send(NewEventMessage.SubmittedEventForm())
      assert.strictEqual(s.model.status._tag, "Sending")
      assert.deepStrictEqual(s.pending[0]!.command.args, {
        payload: {
          title: "A curious walk",
          description: "Bring a friend.",
          type: "Workshop",
          isVirtual: true,
          startsAt: localTimeToSeconds(starts),
          endsAt: null,
          link: "https://example.org/walk"
        }
      })
      // A second submit while it sends does nothing.
      s.keepPending(CreateEvent).send(NewEventMessage.SubmittedEventForm())
      assert.strictEqual(s.pending.length, 1)
      s.resolve(CreateEvent, { id: "e1" })
      // Then the new event opens.
      assert.deepStrictEqual(s.pending[0]!.command.args, { route: { _tag: "EventDetail", params: { id: "e1" }, search: {} } })
      s.resolve(Router.Push, "navigated")
      assert.deepStrictEqual(s.model.form, emptyForm)
      assert.strictEqual(s.model.tried, false)
    }))

  it.effect("shows the Worker's problems and reasons in the summary", () =>
    Effect.gen(function*() {
      const s = yield* Story.make(NewEventPageNoDeps, {})
      s.send(NewEventMessage.FailedCreateEvent({ problems: [{ field: "link", message: "Bad link." }], reason: null }))
        .expectExact(HtmlCommand.Focus)
      s.resolve(HtmlCommand.Focus, { found: true })
      assert.deepStrictEqual(s.model.status, { _tag: "Refused", problems: [{ field: "link", message: "Bad link." }], reason: null })
    }))
})
