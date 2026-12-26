// @ts-check
import { availableParallelism } from "node:os"
// Mutation testing, a grading tool (AGENTS.md, "Grading tools"):
// `npm run mutate` mutates the domain rules and the Worker; `npm run
// mutate:core` (stryker.core.config.mjs) only the blindness and approval
// modules. Score = killed ÷ (killed + survived), with timeouts counted as
// killed (Stryker's own "mutation score"). Reports go to reports/mutation
// (gitignored). Incremental: a rerun tests only mutants whose code or tests
// changed since the last run (the incremental file is kept with the reports).
/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  // The same vite.config.ts as `npm test`, so the node:sqlite D1 fake
  // (src/server/testing.ts) reads db/ and scripts/ from the sandbox copy.
  // Only the tests under src/: scripts/check-blind.test.mjs reads
  // server/calibration/envelope.ts as text, which Stryker's instrumented
  // copy no longer matches, and nothing in scripts/ is mutated.
  vitest: { configFile: "vite.config.ts", dir: "src" },
  // Stryker rewrites tsconfig.json in its sandbox with the TypeScript 5
  // compiler API, which TypeScript 7 (this repo's) doesn't have. This
  // tsconfig has no extends, references or paths outside web/, so nothing
  // needs rewriting: point the step at a file that doesn't exist to skip it.
  tsconfigFile: "tsconfig.stryker-none.json",
  // Scratch output Stryker shouldn't copy into its sandboxes (a running
  // serve:local changes files under .wrangler-grade as it copies).
  ignorePatterns: [".wrangler", ".wrangler-grade", "coverage", "reports"],
  mutate: [
    "src/domain/**/*.ts",
    "src/server/**/*.ts",
    "!src/**/*.test.ts",
    "!src/server/testing.ts"
  ],
  // Static mutants (module-level values, mostly Schema definitions) would
  // need every test run again for each one; they're left out.
  ignoreStatic: true,
  coverageAnalysis: "perTest",
  incremental: true,
  incrementalFile: "reports/mutation/stryker-incremental.json",
  reporters: ["html", "json", "clear-text", "progress"],
  htmlReporter: { fileName: "reports/mutation/mutation.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  clearTextReporter: { allowEmojis: false, reportScoreTable: true, reportMutants: false },
  tempDirName: ".stryker-tmp",
  // Some engine tests wait on real timers; give mutants room before calling
  // them a timeout.
  timeoutMS: 15000,
  // Most of a test's time is spent waiting (the D1 fake waits a macrotask
  // per query), not computing, so run more test processes than cores.
  concurrency: Math.min(8, availableParallelism() * 2),
  thresholds: { high: 85, low: 70, break: null }
}
