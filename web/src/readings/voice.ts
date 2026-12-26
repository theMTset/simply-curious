// The recognizer only sees microphone input. It receives no reading data.
export interface Recognizer {
  lang: string
  processLocally?: boolean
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

export const answerOf = (text: string) => {
  switch (text.toLowerCase().trim().replace(/[.!?]+$/, "")) {
    case "yes": case "strong": return true
    case "no": case "weak": return false
    default: return null
  }
}

export type Action = "Listen" | "Stop" | "Undo"

export const controller = (
  Engine: Engine,
  show: (message: string, action: Action) => void,
  submit: (strong: boolean) => void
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
      if ("processLocally" in mic && Engine.available) {
        const status = await Engine.available({ langs: [mic.lang], processLocally: true }).catch(() => "unknown")
        if (active !== mic) return
        mic.processLocally = status === "available"
      }
      mic.onerror = () => pause("Microphone unavailable. Check permission or tap your answer.")
      mic.onend = () => pause("No answer heard.")
      mic.onresult = ({ results }) => {
        if (active !== mic) return
        const strong = answerOf(results[0]?.[0]?.transcript ?? "")
        if (strong === null) return pause("Please say yes, no, strong or weak.")
        stop()
        show(strong ? "Heard: Yes (Strong)" : "Heard: No (Weak)", "Undo")
        timer = setTimeout(() => {
          if (!disposed) submit(strong)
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
