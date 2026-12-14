import { readdirSync, readFileSync } from "node:fs"
import { assert, describe, it } from "vitest"
import { figureFor } from "./figures.ts"

const folder = new URL("../../public/article-data/", import.meta.url)
const figureIds = readdirSync(folder).flatMap((name) => {
  const article = JSON.parse(readFileSync(new URL(name, folder), "utf8")) as {
    blocks: ReadonlyArray<{ kind: string; id?: string }>
  }
  return article.blocks.flatMap((block) => block.kind === "figure" && block.id !== undefined ? [block.id] : [])
})

describe("figureFor", () => {
  it("finds a figure for every figure in every article", () => {
    assert.isAbove(figureIds.length, 100)
    const missing = figureIds.filter((id) => figureFor(`iw-${id}`) === undefined)
    assert.deepStrictEqual(missing, [])
  })

  it("has the BodyGraph diagram for the Human Design page", () => {
    assert.strictEqual(figureFor("bodygraph")?._tag, "Diagram")
  })

  it("gives a remote image its credit, and its size only when measured for that exact image", () => {
    const lacemaker = figureFor("iw-cloud20-diligent-lacemaker")
    assert.strictEqual(lacemaker?._tag, "Remote")
    if (lacemaker?._tag !== "Remote") return
    assert.strictEqual(lacemaker.image.licenseLabel, "Public domain")
    assert.deepStrictEqual(lacemaker.image.size, { width: 500, height: 573 })
    assert.isFalse(lacemaker.image.showTitle)
    const keller = figureFor("iw-cloudJKL60-sc-helen-keller-context-image")
    assert.isTrue(keller?._tag === "Remote" && keller.image.showTitle)
    assert.deepStrictEqual(keller?._tag === "Remote" ? keller.image.size : null, { width: 500, height: 650 })
  })

  it("knows nothing of other keys", () => {
    assert.isUndefined(figureFor("toString"))
    assert.isUndefined(figureFor("iw-nothing"))
  })
})
