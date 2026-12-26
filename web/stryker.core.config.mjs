// @ts-check
// `npm run mutate:core`: the blindness and approval modules only, a quicker
// run of stryker.config.mjs. Target: 85% or more (PORT-PLAN, "Hill climbing").
//   Blindness: the sealed envelope (domain and server) and the shared
//   official/revealed rules. The session engine (engine.ts) is left to the
//   full run: its mutants are many and its tests slow.
//   Approval: description approval (APPROVAL_READINGS official readings and
//   a higher median) and thread proposals (sealed until `threshold` other
//   members have read them).
import base from "./stryker.config.mjs"

/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  ...base,
  mutate: [
    "src/domain/envelope.ts",
    "src/server/calibration/envelope.ts",
    "src/server/calibration/rules.ts",
    "src/server/calibration/descriptions.ts",
    "src/server/calibration/proposals.ts"
  ],
  incrementalFile: "reports/mutation/core/stryker-incremental.json",
  htmlReporter: { fileName: "reports/mutation/core/mutation.html" },
  jsonReporter: { fileName: "reports/mutation/core/mutation.json" }
}
