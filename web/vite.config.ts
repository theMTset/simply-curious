import { defineConfig } from "vite"

// `npm run dev` serves the UI; the Worker API runs separately with wrangler
// and is proxied under /api.
export default defineConfig({
  server: { proxy: { "/api": "http://localhost:8787" } },
  build: { outDir: "dist" }
})
