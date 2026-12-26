import { Effect, Queue, Stream } from "effect"
import { Mount } from "effect/ui"
import type { Html } from "effect/ui/html"
import { type Action, controller, type Engine } from "./voice.ts"

const key = "sc-voice-answers"
const engine = () => {
  const host = window as unknown as { SpeechRecognition?: Engine; webkitSpeechRecognition?: Engine }
  return /Firefox|FxiOS/.test(navigator.userAgent) ? undefined : host.SpeechRecognition ?? host.webkitSpeechRecognition
}
const enabled = () => {
  try { return localStorage.getItem(key) === "on" } catch { return false }
}

export const VoiceSetting = Mount.makeStream("readings/VoiceSetting", {}, (node: HTMLElement) =>
  typeof window === "undefined" ? Stream.never : Stream.callback<never>(() => Effect.acquireRelease(
    Effect.sync(() => {
      const input = node.querySelector("input")
      const note = node.querySelector("[role=status]")
      if (!input || !note) return () => {}
      input.disabled = !engine()
      input.checked = !input.disabled && enabled()
      note.textContent = input.disabled ? "Voice answers need Chrome, Edge or Safari." : ""
      const change = () => {
        try {
          localStorage.setItem(key, input.checked ? "on" : "off")
          note.textContent = input.checked ? "Voice answers on." : "Voice answers off."
        } catch {
          input.checked = enabled()
          note.textContent = "This browser couldn't save your choice."
        }
      }
      input.addEventListener("change", change)
      return () => input.removeEventListener("change", change)
    }),
    (cleanup) => Effect.sync(cleanup)
  )))

export const Listen = Mount.makeStream("readings/Listen", {}, (node: HTMLElement) =>
  typeof window === "undefined" ? Stream.never : Stream.callback<boolean>((queue) => Effect.acquireRelease(
    Effect.sync(() => {
      const Engine = engine()
      if (!Engine || !enabled()) return () => {}
      const status = document.createElement("span")
      status.setAttribute("role", "status")
      const button = document.createElement("button")
      button.type = "button"
      button.className = "link-button"
      node.appendChild(status)
      node.appendChild(document.createTextNode(" "))
      node.appendChild(button)
      let action: Action = "Listen"
      const mic = controller(Engine, (text, next) => {
        action = next
        status.textContent = text
        button.textContent = next
      }, (strong) => {
        if (node.isConnected && !document.hidden && enabled()) Queue.offerUnsafe(queue, strong)
      })
      button.onclick = () => {
        if (action === "Listen" && !document.hidden && enabled()) void mic.start()
        else mic.pause()
      }
      const changed = () => { if (document.hidden || !enabled()) mic.pause() }
      document.addEventListener("visibilitychange", changed)
      window.addEventListener("storage", changed)
      if (document.hidden) mic.pause()
      else void mic.start()
      return () => {
        mic.dispose()
        document.removeEventListener("visibilitychange", changed)
        window.removeEventListener("storage", changed)
        node.replaceChildren()
      }
    }),
    (cleanup) => Effect.sync(cleanup)
  )))

export const VoiceAnswers = <M>(h: Html.H<M>, step: number, yes: M, no: M) =>
  h.div.key("voice-" + step).class("tester-note").onMount(Listen().pipe(Mount.map((strong) => strong ? yes : no)))
