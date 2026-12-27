// The recognizer only sees microphone input. It receives no reading data.
export interface Recognizer {
  lang: string
  processLocally?: boolean
  maxAlternatives?: number
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start(): void
  abort(): void
}
export interface Engine {
  new(): Recognizer
  available?(options: { langs: string[]; processLocally: true }): Promise<string>
}

// The whole utterance must be one answer. Phones often hear "weak" as
// "week" and the like, so common mishearings count too.
const STRONG = new Set(["yes", "yeah", "yep", "yup", "strong", "strung", "strongs"])
const WEAK = new Set(["no", "nope", "know", "weak", "week", "weeks", "weaks", "wheat", "weed", "we", "wee", "wiik"])
export const answerOf = (text: string) => {
  const said = text.toLowerCase().trim().replace(/[.!?,]+$/, "")
  return STRONG.has(said) ? true : WEAK.has(said) ? false : null
}

// The recognizer offers its best guesses in order; the first that is an answer counts.
export const answerOfAny = (guesses: ReadonlyArray<string>) => {
  for (const guess of guesses) {
    const strong = answerOf(guess)
    if (strong !== null) return strong
  }
  return null
}

export type Action = "Listen" | "Stop" | "Undo"

export const controller = (
  Engine: Engine,
  show: (message: string, action: Action) => void,
  submit: (strong: boolean, heardAt: number) => void
) => {
  let active: Recognizer | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let disposed = false
  const stop = () => {
    clearTimeout(timer)
    const mic = active
    active = null
    if (mic) {
      mic.onresult = mic.onerror = mic.onend = null
      try { mic.abort() } catch { /* already closed */ }
    }
  }
  const pause = (message = "Microphone off.") => {
    stop()
    if (!disposed) show(message, "Listen")
  }
  const start = async () => {
    if (disposed) return
    stop()
    show("Starting microphone…", "Stop")
    try {
      const mic = new Engine()
      active = mic
      mic.lang = "en-US"
      mic.maxAlternatives = 5
      if ("processLocally" in mic && Engine.available) {
        const status = await Engine.available({ langs: [mic.lang], processLocally: true }).catch(() => "unknown")
        if (active !== mic) return
        mic.processLocally = status === "available"
      }
      mic.onerror = () => pause("Microphone unavailable. Check permission or tap your answer.")
      mic.onend = () => pause("No answer heard.")
      mic.onresult = ({ results }) => {
        if (active !== mic) return
        // When the answer was spoken, before the three seconds to undo.
        const heardAt = Date.now()
        const guesses = Array.from(results[0] ?? [], (guess) => guess.transcript)
        const strong = answerOfAny(guesses)
        if (strong === null) {
          const heard = guesses[0]?.trim()
          return pause(heard ? `Heard “${heard}”. Please say yes, no, strong or weak.` : "Please say yes, no, strong or weak.")
        }
        stop()
        show(strong ? "Heard: Yes (Strong)" : "Heard: No (Weak)", "Undo")
        timer = setTimeout(() => {
          if (!disposed) submit(strong, heardAt)
        }, 3000)
      }
      show("Listening for yes, no, strong or weak.", "Stop")
      mic.start()
    } catch {
      pause("Voice unavailable. Tap your answer.")
    }
  }
  return { start, pause, dispose: () => { disposed = true; stop() } }
}
