// Temporary palette preview for Matt (2026-12-16); remove after he picks.
//
// `?palette=dark-gold|dark-green` and `?faces=soft|strict` (either or both)
// set `data-palette` / `data-faces` on <html>, kept in sessionStorage so the
// choice survives clicking round the site; `=reset` clears one. With no
// parameter and nothing stored, nothing changes. A small badge shows while a
// preview is on. The CSS is palettePreview.css; the Möbius scene reads the
// faces through `currentFaces` and `watchFaces`. See "Palette preview
// (temporary)" in web/AGENTS.md for how to remove it all.

export type Palette = "dark-gold" | "dark-green"
export type Faces = "soft" | "strict"

export interface Preview {
  readonly palette: Palette | null
  readonly faces: Faces | null
}

export const NO_PREVIEW: Preview = { palette: null, faces: null }
export const STORAGE_KEY = "sc-palette-preview"

const PALETTES: ReadonlyArray<Palette> = ["dark-gold", "dark-green"]
const FACES: ReadonlyArray<Faces> = ["soft", "strict"]

const pick = <A extends string>(options: ReadonlyArray<A>, value: string | null | undefined): A | null =>
  options.find((option) => option === value) ?? null

// One parameter: a value, "reset", or absent (null, also for an unknown value).
const param = <A extends string>(options: ReadonlyArray<A>, value: string | null): A | "reset" | null =>
  value === "reset" ? "reset" : pick(options, value)

// What is stored, or nothing for a missing or unreadable entry.
export const parseStored = (raw: string | null): Preview => {
  if (raw === null) return NO_PREVIEW
  try {
    const value = JSON.parse(raw) as { palette?: unknown; faces?: unknown } | null
    return {
      palette: pick(PALETTES, typeof value?.palette === "string" ? value.palette : null),
      faces: pick(FACES, typeof value?.faces === "string" ? value.faces : null)
    }
  } catch {
    return NO_PREVIEW
  }
}

// The preview in effect: each parameter replaces or clears what was stored;
// an absent one keeps it.
export const resolvePreview = (search: string, stored: Preview): Preview => {
  const query = new URLSearchParams(search)
  const palette = param(PALETTES, query.get("palette"))
  const faces = param(FACES, query.get("faces"))
  return {
    palette: palette === "reset" ? null : palette ?? stored.palette,
    faces: faces === "reset" ? null : faces ?? stored.faces
  }
}

export const isActive = (preview: Preview): boolean => preview.palette !== null || preview.faces !== null

// The search string without the preview's own parameters, so they don't
// linger in the address bar.
export const stripParams = (search: string): string => {
  const query = new URLSearchParams(search)
  query.delete("palette")
  query.delete("faces")
  const rest = query.toString()
  return rest === "" ? "" : `?${rest}`
}

export const label = (preview: Preview): string =>
  [
    preview.palette === "dark-green" ? "Dark: green accent" : preview.palette === "dark-gold" ? "Dark: gold accent" : null,
    preview.faces === "strict" ? "Möbius: gold and green faces" : preview.faces === "soft" ? "Möbius: soft faces" : null
  ].filter((part) => part !== null).join(" · ")

export interface PreviewRoot {
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
}
export interface PreviewStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

// Sets or removes the two attributes on <html>.
export const applyPreview = (root: PreviewRoot, preview: Preview): void => {
  if (preview.palette === null) root.removeAttribute("data-palette")
  else root.setAttribute("data-palette", preview.palette)
  if (preview.faces === null) root.removeAttribute("data-faces")
  else root.setAttribute("data-faces", preview.faces)
}

export const savePreview = (storage: PreviewStorage, preview: Preview): void => {
  if (isActive(preview)) storage.setItem(STORAGE_KEY, JSON.stringify(preview))
  else storage.removeItem(STORAGE_KEY)
}

// Reads the parameters and storage, then applies and stores the result.
// Storage that throws (private browsing, blocked) counts as empty.
export const loadPreview = (search: string, root: PreviewRoot, storage: PreviewStorage | null): Preview => {
  let stored = NO_PREVIEW
  try {
    stored = parseStored(storage?.getItem(STORAGE_KEY) ?? null)
  } catch {}
  const preview = resolvePreview(search, stored)
  try {
    if (storage) savePreview(storage, preview)
  } catch {}
  applyPreview(root, preview)
  return preview
}

// ---- Möbius faces ----

const GOLD_HUE = .11
const GREEN_HUE = .43
// Lightness steps for strict faces, so neighbouring faces of the same hue
// (a ring with an odd number of faces wraps gold onto gold) still differ.
const STRICT_LIGHTS = [.4, .52, .31, .46, .35, .56] as const

// A face's colour as [hue, saturation, lightness] in strict mode: faces
// alternate gold and green. `x` is the face's place round the ring (index /
// faces); with a single face it runs 0 to 1 along the one face, which blends
// gold to green and back.
export const strictFaceHsl = (x: number, faces: number): readonly [number, number, number] => {
  if (faces <= 1) {
    const blend = (1 - Math.cos(Math.PI * 2 * x)) / 2
    return [GOLD_HUE + (GREEN_HUE - GOLD_HUE) * blend, .38, .4]
  }
  const index = Math.round(x * faces) % faces
  return [index % 2 === 0 ? GOLD_HUE : GREEN_HUE, .38, STRICT_LIGHTS[Math.floor(index / 2) % STRICT_LIGHTS.length]!]
}

// The faces option on <html> now ("soft" without a preview, or outside a browser).
export const currentFaces = (): Faces =>
  typeof document === "undefined" ? "soft" : pick(FACES, document.documentElement.getAttribute("data-faces")) ?? "soft"

// Calls back when the faces option changes; returns a function that stops.
export const watchFaces = (f: (faces: Faces) => void): () => void => {
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return () => {}
  let last = currentFaces()
  const observer = new MutationObserver(() => {
    const next = currentFaces()
    if (next !== last) f(last = next)
  })
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-faces"] })
  return () => observer.disconnect()
}

// ---- In the browser ----

const showBadge = (preview: Preview, storage: PreviewStorage | null): void => {
  document.getElementById("palette-preview")?.remove()
  if (!isActive(preview)) return
  const badge = document.createElement("aside")
  badge.id = "palette-preview"
  badge.className = "palette-preview"
  badge.setAttribute("aria-label", "Palette preview")
  const text = document.createElement("span")
  text.textContent = `Preview: ${label(preview)}`
  const note = preview.palette !== null ? document.createElement("span") : null
  if (note) {
    note.className = "palette-preview-note"
    note.textContent = "(shows in the dark theme)"
  }
  const back = document.createElement("a")
  back.href = "?palette=reset&faces=reset"
  back.textContent = "Back to default"
  // Reset in place, so the router doesn't treat it as a page change.
  back.addEventListener("click", (event) => {
    event.preventDefault()
    try {
      if (storage) savePreview(storage, NO_PREVIEW)
    } catch {}
    applyPreview(document.documentElement, NO_PREVIEW)
    badge.remove()
  })
  badge.appendChild(text)
  if (note) badge.appendChild(note)
  badge.appendChild(back)
  document.body.appendChild(badge)
}

export const startPalettePreview = (): void => {
  let storage: PreviewStorage | null = null
  try {
    storage = window.sessionStorage
  } catch {}
  const preview = loadPreview(location.search, document.documentElement, storage)
  const search = stripParams(location.search)
  if (search !== location.search) history.replaceState(history.state, "", `${location.pathname}${search}${location.hash}`)
  showBadge(preview, storage)
}
