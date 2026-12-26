import { afterAll, describe, expect, it, vi } from "vitest"
import { makeTestApi } from "../testing.ts"

// A catalog of only a few topics, so every one is in the pool and a session
// that didn't skip the items it has finished would very likely repeat one.
const FEW = 5
vi.mock("../catalog/catalog.ts", async (importOriginal) => {
  const catalog = await importOriginal<typeof import("../catalog/catalog.ts")>()
  return { ...catalog, topics: catalog.topics.slice(0, FEW) }
})

type Answer = { _tag: "Next"; step: number } | { _tag: "Finished" }

// Topics only: signed-in testers leave the members' pool (members.test.ts).
const api = await makeTestApi({ statements: true, memberPool: false })
afterAll(() => api.dispose())

let ip = 0
// Real calibration needs sign-in (Matt, 2026-12-18).
const cookie = await api.signIn("tester@skip.example")
const post = (path: string, body: unknown) => api.send("POST", path, body, { "cf-connecting-ip": `192.0.2.${ip++}`, cookie })

describe("a real session skips the items it has finished", () => {
  it("reads each item once until it has read them all", async () => {
    // Drawing 5 from 5 without skipping repeats one about 96% of the time;
    // three sessions in a row without a repeat would be chance once in ~17,000.
    for (let s = 0; s < 3; s++) {
      const opened = await post("/api/calibration-sessions", { kind: "real", mode: "calibration", precision: 100, itemCount: FEW, reveal: "each" })
      const session = (await opened.json() as { id: string }).id
      const refs: Array<string> = []
      for (let i = 0; i < FEW; i++) {
        const id = (await (await post(`/api/calibration-sessions/${session}/readings`, {})).json() as { id: string }).id
        const row = await api.db.prepare("SELECT item_ref FROM readings WHERE id = ?").bind(id).first<{ item_ref: string }>()
        refs.push(row!.item_ref)
        for (let step = 0; ; step++) {
          const result = await (await post(`/api/readings/${id}/answer`, { step, strong: true })).json() as Answer
          if (result._tag === "Finished") break
        }
      }
      expect(new Set(refs).size).toBe(FEW)
    }
  })
})
