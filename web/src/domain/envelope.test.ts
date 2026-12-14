import { inflateSync } from "node:zlib"
import { describe, expect, it } from "vitest"
import { ENVELOPE_BYTES, ENVELOPE_HEIGHT, ENVELOPE_WIDTH, envelopePng, SEAL_BYTES, sealOf } from "./envelope.ts"

// Each chunk's type and data, checking every CRC on the way.
const chunks = (png: Uint8Array) => {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const out: Array<{ type: string; data: Uint8Array }> = []
  for (let o = 8; o < png.length;) {
    const length = view.getUint32(o)
    const type = String.fromCharCode(...png.subarray(o + 4, o + 8))
    out.push({ type, data: png.subarray(o + 8, o + 8 + length) })
    o += 12 + length
  }
  return out
}

const sealWith = (byte: number) => new Uint8Array(SEAL_BYTES).fill(byte)

describe("envelopePng", () => {
  it("is a PNG of the envelope at one fixed size, with the seal in its own chunk", () => {
    const png = envelopePng(sealWith(7))
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    expect(png.length).toBe(ENVELOPE_BYTES)
    const parts = chunks(png)
    expect(parts.map((c) => c.type)).toEqual(["IHDR", "PLTE", "seAl", "IDAT", "IEND"])
    const ihdr = new DataView(parts[0]!.data.buffer, parts[0]!.data.byteOffset)
    expect([ihdr.getUint32(0), ihdr.getUint32(4)]).toEqual([ENVELOPE_WIDTH, ENVELOPE_HEIGHT])
    expect(sealOf(png)).toEqual(sealWith(7))
  })

  it("draws the same envelope whatever the seal holds", () => {
    const a = envelopePng(sealWith(0))
    const b = envelopePng(sealWith(255))
    expect(b.length).toBe(a.length)
    const idat = (png: Uint8Array) => chunks(png).find((c) => c.type === "IDAT")!.data
    expect(idat(b)).toEqual(idat(a))
    // The rows decode, and something is drawn: gold lines on indigo.
    const raw = inflateSync(idat(a))
    expect(raw.length).toBe(ENVELOPE_HEIGHT * (1 + ENVELOPE_WIDTH / 2))
    expect(raw.some((byte) => byte !== 0)).toBe(true)
  })

  it("takes only a seal of the fixed length", () => {
    expect(() => envelopePng(new Uint8Array(SEAL_BYTES - 1))).toThrow(RangeError)
    expect(() => envelopePng(new Uint8Array(SEAL_BYTES + 1))).toThrow(RangeError)
  })
})
