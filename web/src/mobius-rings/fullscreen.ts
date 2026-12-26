// The browser's Fullscreen API, for the Möbius rings' full-screen view
// (Matt, 2026-12-23: on his Pixel the browser bar stayed open). Asked for
// from a tap, it hides the browser's bars where the browser allows it; where
// it's refused or missing (iPhone Safari has none for elements) the view
// stays the CSS full screen it always was. The API is passed in, so a test
// can hand it a stub; the prefixed names are older Safari's (iPad).

export interface FullscreenTarget {
  readonly requestFullscreen?: ((options?: FullscreenOptions) => Promise<void>) | undefined
  readonly webkitRequestFullscreen?: (() => void) | undefined
}

export interface FullscreenDocument {
  readonly fullscreenEnabled?: boolean | undefined
  readonly webkitFullscreenEnabled?: boolean | undefined
  readonly fullscreenElement?: Element | null | undefined
  readonly webkitFullscreenElement?: Element | null | undefined
  readonly exitFullscreen?: (() => Promise<void>) | undefined
  readonly webkitExitFullscreen?: (() => void) | undefined
}

// Whether the browser offers element full screen at all.
export const fullscreenSupported = (doc: FullscreenDocument | undefined): boolean =>
  doc !== undefined && (doc.fullscreenEnabled === true || doc.webkitFullscreenEnabled === true)

export const isFullscreen = (doc: FullscreenDocument | undefined): boolean =>
  doc !== undefined && (doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null) !== null

// Asks for full screen on `target`: true once the browser went full screen,
// false when it refused, threw, or has no API. Never fails.
export const enterFullscreen = async (
  target: FullscreenTarget | null | undefined,
  doc: FullscreenDocument | undefined
): Promise<boolean> => {
  if (!target) return false
  try {
    if (typeof target.requestFullscreen === "function") {
      await target.requestFullscreen({ navigationUI: "hide" })
    } else if (typeof target.webkitRequestFullscreen === "function") {
      // Older Safari returns nothing: the change event says whether it worked.
      target.webkitRequestFullscreen()
      return true
    } else {
      return false
    }
  } catch {
    return false
  }
  return isFullscreen(doc) || doc === undefined
}

// Leaves full screen if the page is in it. Never fails.
export const leaveFullscreen = async (doc: FullscreenDocument | undefined): Promise<void> => {
  if (!isFullscreen(doc) || doc === undefined) return
  try {
    if (typeof doc.exitFullscreen === "function") await doc.exitFullscreen()
    else if (typeof doc.webkitExitFullscreen === "function") doc.webkitExitFullscreen()
  } catch {
    // Already left (the user pressed Escape or Back first).
  }
}

// The browser's own document, where there is one.
export const browserDocument = (): FullscreenDocument | undefined =>
  typeof document === "undefined" ? undefined : document as FullscreenDocument
