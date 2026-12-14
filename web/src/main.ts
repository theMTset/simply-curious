// Browser entry. Provides platform Layers only.
import "./styles.css"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { Router } from "effect/ui"
import { BrowserHost, BrowserRouter } from "effect/ui/html"
import { App } from "./App.ts"
import { legacyHashToPath } from "./domain/legacyRoutes.ts"
import { AppRoute } from "./routes.ts"

// Old `#/hash` links keep working: rewrite them to real paths before mounting.
const legacy = legacyHashToPath(location.hash)
if (legacy !== null) history.replaceState(null, "", legacy)

// A browser can cache a failed chunk request; reload to fetch it afresh.
window.addEventListener("vite:preloadError", () => location.reload())

const Main = Layer.suspend(() =>
  BrowserHost.mount(App, Router.props(AppRoute), document.getElementById("app")!)
).pipe(Layer.provide([BrowserRouter.layer({ routes: AppRoute }), FetchHttpClient.layer]))

Layer.launch(Main).pipe(Effect.runFork)
