// Temporary palette preview for Matt (2026-12-16); remove after he picks.
import { describe, expect, it } from "vitest"
import {
  applyPreview,
  label,
  loadPreview,
  NO_PREVIEW,
  parseStored,
  type PreviewRoot,
  type PreviewStorage,
  resolvePreview,
  STORAGE_KEY,
  strictFaceHsl,
  stripParams
} from "./palettePreview.ts"

const fakeRoot = (initial: Record<string, string> = {}) => {
  const attributes: Record<string, string> = { ...initial }
  const root: PreviewRoot = {
    setAttribute: (name, value) => {
      attributes[name] = value
    },
    removeAttribute: (name) => {
      delete attributes[name]
    }
  }
  return { root, attributes }
}

const fakeStorage = (initial: Record<string, string> = {}) => {
  const items = new Map(Object.entries(initial))
  const storage: PreviewStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key)
  }
  return { storage, items }
}

describe("resolvePreview", () => {
  it("reads either parameter or both", () => {
    expect(resolvePreview("?palette=dark-green", NO_PREVIEW)).toEqual({ palette: "dark-green", faces: null })
    expect(resolvePreview("?faces=strict", NO_PREVIEW)).toEqual({ palette: null, faces: "strict" })
    expect(resolvePreview("?palette=dark-gold&faces=soft", NO_PREVIEW)).toEqual({ palette: "dark-gold", faces: "soft" })
  })

  it("changes nothing with no parameter", () => {
    expect(resolvePreview("", NO_PREVIEW)).toEqual(NO_PREVIEW)
    expect(resolvePreview("?other=1", NO_PREVIEW)).toEqual(NO_PREVIEW)
  })

  it("keeps what was stored when a parameter is absent, and replaces it when given", () => {
    const stored = { palette: "dark-green", faces: "strict" } as const
    expect(resolvePreview("", stored)).toEqual(stored)
    expect(resolvePreview("?palette=dark-gold", stored)).toEqual({ palette: "dark-gold", faces: "strict" })
  })

  it("clears one choice on reset", () => {
    const stored = { palette: "dark-green", faces: "strict" } as const
    expect(resolvePreview("?palette=reset", stored)).toEqual({ palette: null, faces: "strict" })
    expect(resolvePreview("?faces=reset", stored)).toEqual({ palette: "dark-green", faces: null })
    expect(resolvePreview("?palette=reset&faces=reset", stored)).toEqual(NO_PREVIEW)
  })

  it("ignores unknown values", () => {
    expect(resolvePreview("?palette=purple&faces=neon", NO_PREVIEW)).toEqual(NO_PREVIEW)
  })
})

describe("parseStored", () => {
  it("reads a stored preview and treats junk as none", () => {
    expect(parseStored(JSON.stringify({ palette: "dark-green", faces: "strict" }))).toEqual({
      palette: "dark-green",
      faces: "strict"
    })
    expect(parseStored(null)).toEqual(NO_PREVIEW)
    expect(parseStored("not json")).toEqual(NO_PREVIEW)
    expect(parseStored("null")).toEqual(NO_PREVIEW)
    expect(parseStored(JSON.stringify({ palette: "red", faces: 3 }))).toEqual(NO_PREVIEW)
  })
})

describe("applyPreview", () => {
  it("sets the attributes on <html>", () => {
    const { root, attributes } = fakeRoot()
    applyPreview(root, { palette: "dark-green", faces: "strict" })
    expect(attributes).toEqual({ "data-palette": "dark-green", "data-faces": "strict" })
  })

  it("removes them for no preview", () => {
    const { root, attributes } = fakeRoot({ "data-palette": "dark-green", "data-faces": "strict", "data-theme": "dark" })
    applyPreview(root, NO_PREVIEW)
    expect(attributes).toEqual({ "data-theme": "dark" })
  })
})

describe("loadPreview", () => {
  it("with no parameter and nothing stored, sets nothing and stores nothing", () => {
    const { root, attributes } = fakeRoot({ "data-theme": "dark" })
    const { storage, items } = fakeStorage()
    expect(loadPreview("", root, storage)).toEqual(NO_PREVIEW)
    expect(attributes).toEqual({ "data-theme": "dark" })
    expect(items.size).toBe(0)
  })

  it("stores the choice so it survives the next page", () => {
    const { storage, items } = fakeStorage()
    loadPreview("?palette=dark-green&faces=strict", fakeRoot().root, storage)
    expect(JSON.parse(items.get(STORAGE_KEY)!)).toEqual({ palette: "dark-green", faces: "strict" })
    const next = fakeRoot()
    expect(loadPreview("", next.root, storage)).toEqual({ palette: "dark-green", faces: "strict" })
    expect(next.attributes).toEqual({ "data-palette": "dark-green", "data-faces": "strict" })
  })

  it("clears the stored choice on reset", () => {
    const { storage, items } = fakeStorage({ [STORAGE_KEY]: JSON.stringify({ palette: "dark-green", faces: null }) })
    const { root, attributes } = fakeRoot()
    expect(loadPreview("?palette=reset", root, storage)).toEqual(NO_PREVIEW)
    expect(items.has(STORAGE_KEY)).toBe(false)
    expect(attributes).toEqual({})
  })

  it("still applies the parameters when storage throws or is missing", () => {
    const broken: PreviewStorage = {
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {
        throw new Error("blocked")
      },
      removeItem: () => {}
    }
    const a = fakeRoot()
    expect(loadPreview("?faces=strict", a.root, broken)).toEqual({ palette: null, faces: "strict" })
    expect(a.attributes).toEqual({ "data-faces": "strict" })
    const b = fakeRoot()
    loadPreview("?palette=dark-green", b.root, null)
    expect(b.attributes).toEqual({ "data-palette": "dark-green" })
  })
})

describe("stripParams and label", () => {
  it("drops only the preview's parameters", () => {
    expect(stripParams("?palette=dark-green&faces=strict")).toBe("")
    expect(stripParams("?q=shame&palette=dark-green")).toBe("?q=shame")
    expect(stripParams("")).toBe("")
  })

  it("names what is shown", () => {
    expect(label({ palette: "dark-green", faces: "strict" })).toBe("Dark: green accent · Möbius: gold and green faces")
    expect(label({ palette: null, faces: "soft" })).toBe("Möbius: soft faces")
  })
})

describe("strictFaceHsl", () => {
  const hue = (x: number, faces: number) => strictFaceHsl(x, faces)[0]
  const light = (x: number, faces: number) => strictFaceHsl(x, faces)[2]

  it("alternates gold and green faces", () => {
    const faces = 4
    const hues = [0, 1, 2, 3].map((i) => hue(i / faces, faces))
    expect(hues[0]).toBe(hues[2])
    expect(hues[1]).toBe(hues[3])
    expect(hues[0]).not.toBe(hues[1])
  })

  it("keeps neighbouring faces apart, the wrap of an odd count included", () => {
    for (let faces = 2; faces <= 12; faces++) {
      for (let i = 0; i < faces; i++) {
        const j = (i + 1) % faces
        const a = strictFaceHsl(i / faces, faces), b = strictFaceHsl(j / faces, faces)
        expect(a[0] !== b[0] || Math.abs(a[2] - b[2]) >= .05).toBe(true)
      }
    }
  })

  it("blends one face gold to green and back", () => {
    expect(hue(0, 1)).toBeCloseTo(hue(1, 1))
    expect(hue(.5, 1)).toBeGreaterThan(hue(0, 1))
    expect(light(.3, 1)).toBe(.4)
  })
})
