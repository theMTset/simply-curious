import { describe, expect, it } from "vitest"
import {
  enterFullscreen,
  type FullscreenDocument,
  fullscreenSupported,
  type FullscreenTarget,
  isFullscreen,
  leaveFullscreen
} from "./fullscreen.ts"

// A stub document whose full screen the stub targets turn on and off.
const stubDocument = (enabled: boolean) => {
  const doc: { -readonly [K in keyof FullscreenDocument]: FullscreenDocument[K] } & { exits: number } = {
    fullscreenEnabled: enabled,
    fullscreenElement: null,
    exits: 0,
    exitFullscreen: () => {
      doc.exits += 1
      doc.fullscreenElement = null
      return Promise.resolve()
    }
  }
  return doc
}
const element = {} as Element

describe("the browser's full screen", () => {
  it("enters with the standard API, asking the browser to hide its bars", async () => {
    const doc = stubDocument(true)
    const asked: Array<unknown> = []
    const target: FullscreenTarget = {
      requestFullscreen: (options) => {
        asked.push(options)
        doc.fullscreenElement = element
        return Promise.resolve()
      }
    }
    expect(await enterFullscreen(target, doc)).toBe(true)
    expect(asked).toEqual([{ navigationUI: "hide" }])
    expect(isFullscreen(doc)).toBe(true)
  })

  it("falls back to the webkit-prefixed API (older Safari, iPad)", async () => {
    const doc = stubDocument(false)
    let called = 0
    expect(await enterFullscreen({ webkitRequestFullscreen: () => void called++ }, { ...doc, webkitFullscreenEnabled: true })).toBe(true)
    expect(called).toBe(1)
    expect(fullscreenSupported({ webkitFullscreenEnabled: true })).toBe(true)
  })

  it("reports false, never failing, when refused, throwing or missing (iPhone Safari)", async () => {
    const doc = stubDocument(true)
    expect(await enterFullscreen({ requestFullscreen: () => Promise.reject(new TypeError("Permissions check failed")) }, doc)).toBe(false)
    expect(await enterFullscreen({ requestFullscreen: () => { throw new Error("not allowed") } }, doc)).toBe(false)
    expect(await enterFullscreen({}, doc)).toBe(false)
    expect(await enterFullscreen(null, doc)).toBe(false)
    // Resolved, but the page isn't full screen after all.
    expect(await enterFullscreen({ requestFullscreen: () => Promise.resolve() }, doc)).toBe(false)
    expect(fullscreenSupported(stubDocument(false))).toBe(false)
    expect(fullscreenSupported(undefined)).toBe(false)
  })

  it("leaves only when the page is full screen, and never fails", async () => {
    const doc = stubDocument(true)
    await leaveFullscreen(doc)
    expect(doc.exits).toBe(0)
    doc.fullscreenElement = element
    await leaveFullscreen(doc)
    expect(doc.exits).toBe(1)
    expect(isFullscreen(doc)).toBe(false)
    // Already left by the browser in between: the rejection is swallowed.
    await leaveFullscreen({ fullscreenElement: element, exitFullscreen: () => Promise.reject(new TypeError("Not in fullscreen")) })
    let webkitExits = 0
    await leaveFullscreen({ webkitFullscreenElement: element, webkitExitFullscreen: () => void webkitExits++ })
    expect(webkitExits).toBe(1)
    await leaveFullscreen(undefined)
  })
})
