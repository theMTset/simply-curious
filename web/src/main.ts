// Browser entry. Provides platform Layers only.
import "./fonts.css"
import "./styles.css"
// Temporary palette preview for Matt (2026-12-16); remove after he picks.
import "./preview/palettePreview.css"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { Router } from "effect/ui"
import { BrowserHost, BrowserRouter } from "effect/ui/html"
import { App } from "./App.ts"
import { holdViewportHeight } from "./domain/canvasSize.ts"
import { legacyHashToPath } from "./domain/legacyRoutes.ts"
import { startPalettePreview } from "./preview/palettePreview.ts"
import { AppRoute } from "./routes.ts"

// Old `#/hash` links keep working: rewrite them to real paths before mounting.
const legacy = legacyHashToPath(location.hash)
if (legacy !== null) history.replaceState(null, "", legacy)

// Temporary palette preview for Matt (2026-12-16); remove after he picks.
startPalettePreview()

// Phones: the animations size by the large viewport, held while the browser
// toolbar slides (domain/canvasSize.ts).
holdViewportHeight()

// A browser can cache a failed chunk request; reload to fetch it afresh.
window.addEventListener("vite:preloadError", () => location.reload())

const Main = Layer.suspend(() =>
  BrowserHost.mount(App, Router.props(AppRoute), document.getElementById("app")!)
).pipe(Layer.provide([BrowserRouter.layer({ routes: AppRoute }), FetchHttpClient.layer]))

Layer.launch(Main).pipe(Effect.runFork)
