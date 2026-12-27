import { afterEach, describe, expect, it, vi } from "vitest"
import { answerOf, answerOfAny, controller, type Recognizer } from "./voice.ts"

class Fake implements Recognizer {
  static latest: Fake
  static available = async () => "available"
  lang = ""
  processLocally = false
  onresult: Recognizer["onresult"] = null
  onerror: Recognizer["onerror"] = null
  onend: Recognizer["onend"] = null
  start = vi.fn()
  abort = vi.fn()
  constructor() { Fake.latest = this }
  maxAlternatives = 1
  say(...guesses: string[]) { this.onresult?.({ results: [guesses.map((transcript) => ({ transcript }))] }) }
}

describe("voice answers", () => {
  afterEach(() => { vi.useRealTimers() })
  it("recognizes only a single answer", () => {
    expect([" YES. ", "Strong", "No!", "weak", "yes no", "not strong", ""].map(answerOf))
      .toEqual([true, true, false, false, null, null, null])
  })
  it("counts the usual mishearings, and checks every guess the recognizer offers", async () => {
    expect(["week", "Weeks.", "wheat", "Yeah", "nope"].map(answerOf)).toEqual([false, false, false, true, false])
    expect(answerOfAny(["Wiki", "week"])).toBe(false)
    expect(answerOfAny(["hello", "there"])).toBe(null)
    vi.useFakeTimers()
    const show = vi.fn(), submit = vi.fn()
    const mic = controller(Fake, show, submit)
    await mic.start()
    expect(Fake.latest.maxAlternatives).toBe(5)
    Fake.latest.say("wiki", "week")
    expect(show).toHaveBeenLastCalledWith("Heard: No (Weak)", "Undo")
    await vi.advanceTimersByTimeAsync(3000)
    expect(submit).toHaveBeenCalledWith(false, expect.any(Number))
    await mic.start()
    Fake.latest.say("hello")
    expect(show).toHaveBeenLastCalledWith("Heard “hello”. Please say yes, no, strong or weak.", "Listen")
  })
  it("prefers local recognition, stops listening and waits for undo before counting", async () => {
    vi.useFakeTimers()
    const show = vi.fn(), submit = vi.fn()
    const mic = controller(Fake, show, submit)
    await mic.start()
    expect(Fake.latest.processLocally).toBe(true)
    Fake.latest.say("yes")
    expect(Fake.latest.abort).toHaveBeenCalledOnce()
    expect(show).toHaveBeenLastCalledWith("Heard: Yes (Strong)", "Undo")
    vi.advanceTimersByTime(2999)
    expect(submit).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(submit).toHaveBeenCalledWith(true, expect.any(Number))
    mic.dispose()
  })
  it("cancels on undo, tab hide or leaving a step, including pending setup", async () => {
    vi.useFakeTimers()
    const submit = vi.fn()
    const mic = controller(Fake, vi.fn(), submit)
    await mic.start()
    Fake.latest.say("weak")
    mic.pause()
    vi.runAllTimers()
    await mic.start()
    Fake.latest.say("no")
    mic.dispose()
    vi.runAllTimers()
    expect(submit).not.toHaveBeenCalled()
    const next = controller(Fake, vi.fn(), submit)
    const pending = next.start()
    next.dispose()
    await pending
    expect(Fake.latest.start).not.toHaveBeenCalled()
  })
  it("never submits uncertain speech or a failed attempt", async () => {
    vi.useFakeTimers()
    const submit = vi.fn()
    const mic = controller(Fake, vi.fn(), submit)
    await mic.start()
    Fake.latest.say("maybe yes")
    await mic.start()
    Fake.latest.onerror?.()
    vi.runAllTimers()
    expect(submit).not.toHaveBeenCalled()
    mic.dispose()
  })
})
