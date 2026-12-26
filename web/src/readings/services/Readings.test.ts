import { FIRST_CUT, FIRST_THRESHOLD } from "#domain/narrowing"
import { assert, layer } from "@effect/vitest"
import { Effect, Exit } from "effect"
import { isMemberReading, type LevelReading, type Reading } from "#domain/Reading"
import { Readings } from "./Readings.ts"

// The demo deck holds statements only, never a member.
const level = (reading: Reading): LevelReading => {
  assert.isFalse(isMemberReading(reading))
  return reading as LevelReading
}

layer(Readings.layerDemo)("Readings (demo)", (it) => {
  it.effect("narrows to the precision, one image per step, then reveals", () =>
    Effect.gen(function*() {
      const readings = yield* Readings
      const session = yield* readings.openSession({ kind: "practice", mode: "calibration", precision: 100, itemCount: 1, reveal: "each", blind: true, baseline: "skipped", permission: null })
      const { id } = yield* readings.start({ session: session.id })
      let step = 0
      for (;;) {
        const image = yield* readings.image({ id, step })
        assert.match(image, /^data:image\/png;base64,/)
        const result = yield* readings.answer({ id, step, strong: step % 2 === 0 })
        if (result._tag === "Finished") {
          const reading = level(result.reading)
          assert.isAtMost(reading.hi - (reading.lo === FIRST_CUT ? FIRST_THRESHOLD : reading.lo), 100)
          assert.strictEqual(reading.answered, step + 1)
          assert.isNull(reading.reference)
          break
        }
        assert.strictEqual(result._tag, "Next")
        if (result._tag !== "Next") break
        assert.strictEqual(result.step, step + 1)
        step = result.step
      }
      // A finished reading shows nothing more, not even at the step that
      // would come next.
      assert.isTrue(Exit.isFailure(yield* Effect.exit(readings.image({ id, step: step + 1 }))))
      assert.isTrue(Exit.isFailure(yield* Effect.exit(readings.answer({ id, step: step + 1, strong: true }))))
    }))

  it.effect("keeps a reading sealed until the session ends, in a session revealed at the end", () =>
    Effect.gen(function*() {
      const readings = yield* Readings
      const session = yield* readings.openSession({ kind: "practice", mode: "calibration", precision: 100, itemCount: 1, reveal: "end", blind: true, baseline: "skipped", permission: null })
      const { id } = yield* readings.start({ session: session.id })
      let result = yield* readings.answer({ id, step: 0, strong: true })
      for (let step = 1; result._tag === "Next"; step++) result = yield* readings.answer({ id, step, strong: true })
      assert.deepStrictEqual(result, { _tag: "Sealed" })
      const revealed = yield* readings.endSession({ session: session.id })
      assert.strictEqual(revealed.length, 1)
      const reading = level(revealed[0]!)
      assert.isAtMost(reading.hi - (reading.lo === FIRST_CUT ? FIRST_THRESHOLD : reading.lo), 100)
    }))

  it.effect("refuses an answer out of step and an unknown session", () =>
    Effect.gen(function*() {
      const readings = yield* Readings
      const session = yield* readings.openSession({ kind: "practice", mode: "calibration", precision: 50, itemCount: 1, reveal: "each", blind: true, baseline: "skipped", permission: null })
      const { id } = yield* readings.start({ session: session.id })
      assert.isTrue(Exit.isFailure(yield* Effect.exit(readings.answer({ id, step: 3, strong: true }))))
      assert.isTrue(Exit.isFailure(yield* Effect.exit(readings.start({ session: "unknown" }))))
    }))
})
