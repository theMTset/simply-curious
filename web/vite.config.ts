/// <reference types="vitest/config" />
import { defineConfig } from "vite"

// `npm run dev` serves the UI; the Worker API runs separately with wrangler
// and is proxied under /api.
export default defineConfig({
  server: { proxy: { "/api": "http://localhost:8787" } },
  build: { outDir: "dist", rolldownOptions: { input: ["index.html", "signal.html"] } },
  test: {
    // Vitest's own defaults, plus the grading tools' scratch copies of the
    // repo (Stryker's sandboxes), so their tests never run twice.
    exclude: ["**/node_modules/**", "**/.git/**", ".stryker-tmp/**", ".wrangler-grade/**"],
    // `npm run test:coverage` (a grading tool, see AGENTS.md "Grading
    // tools"). No thresholds yet: the numbers are reported, not enforced.
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/**/*.d.ts", "src/testing/**", "src/server/testing.ts"],
      reporter: ["json-summary", "json", "text-summary"],
      reportsDirectory: "coverage"
    }
  }
})
