// The community calibration histogram, loaded from its own chunk when a page
// shows it, so neither the entry chunk nor the pages carry its code.
import { Component } from "effect/ui"

export const LazyCalibrationHistogram = Component.lazy(
  "CalibrationHistogram",
  () => import("./CalibrationHistogram.ts").then((module) => module.CalibrationHistogram)
)
