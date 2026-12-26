// The sealed envelope: the one picture every step of every reading shows,
// whatever the item. It replaces the blurred statement (phase 5b step 3).
//
// The file is a PNG of a fixed envelope drawing with one extra chunk, the
// seal (`seAl`, a private ancillary chunk that image viewers skip). The seal
// is always SEAL_BYTES long, so every envelope file is ENVELOPE_BYTES long,
// with the same width and height, for every item. What the seal holds is the
// server's business (server/calibration/envelope.ts): in version A it carries
// no item; in version B it is the item, encrypted with a key only the server
// has. Pure, no I/O: the Worker and the in-page demo both use it.

export const ENVELOPE_WIDTH = 200
export const ENVELOPE_HEIGHT = 128

// The item's words, padded to a fixed length before sealing: a two-byte
// length, the UTF-8 words, then zeros.
export const SEALED_TEXT_BYTES = 512
// AES-GCM's 12-byte nonce, the padded words, and its 16-byte tag.
export const SEAL_BYTES = 12 + SEALED_TEXT_BYTES + 16

const SEAL_CHUNK = "seAl"

// ---- The drawing: a gold envelope on the dark theme's background ----

// 16 shades from the background to gold, so a 4-bit palette PNG holds the
// smooth edges.
// --bg and --gold of the dark theme (#0f1115, #c9a84c), which .envelope-picture
// also uses, so the picture sits flush in its frame.
const BACKGROUND = [15, 17, 21] as const
const GOLD = [201, 168, 76] as const
const SHADES = 16

type Point = readonly [number, number]

// The envelope's lines, in pixels: its edge, the flap's V and the folds.
const left = 28, right = ENVELOPE_WIDTH - 28, top = 22, bottom = ENVELOPE_HEIGHT - 20
const flapTip: Point = [ENVELOPE_WIDTH / 2, 74]
const segments: ReadonlyArray<readonly [Point, Point]> = [
  [[left, top], [right, top]],
  [[right, top], [right, bottom]],
  [[right, bottom], [left, bottom]],
  [[left, bottom], [left, top]],
  [[left, top], flapTip],
  [[right, top], flapTip],
  [[left, bottom], [86, 66]],
  [[right, bottom], [ENVELOPE_WIDTH - 86, 66]]
]
const LINE = 1.6
const SEAL_RADIUS = 9

const distanceToSegment = ([px, py]: Point, [[ax, ay], [bx, by]]: readonly [Point, Point]) => {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

// How much gold each pixel gets, 0 to 1: the lines, and a round wax seal
// on the flap's tip.
const coverage = (x: number, y: number): number => {
  const p: Point = [x + 0.5, y + 0.5]
  const line = Math.min(...segments.map((s) => distanceToSegment(p, s)))
  const seal = Math.hypot(p[0] - flapTip[0], p[1] - flapTip[1]) - SEAL_RADIUS
  return Math.max(0, Math.min(1, Math.max(LINE / 2 + 0.5 - line, 0.5 - seal)))
}

// ---- A minimal PNG encoder ----

const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

const crc32 = (bytes: Uint8Array) => {
  let c = 0xffffffff
  for (const b of bytes) c = CRC[(c ^ b) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const chunk = (type: string, data: Uint8Array): Uint8Array => {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

// zlib with stored (uncompressed) blocks: the same bytes in every runtime,
// with nothing to compress, so the size never depends on the browser.
const storedZlib = (raw: Uint8Array): Uint8Array => {
  const blocks = Math.max(1, Math.ceil(raw.length / 0xffff))
  const out = new Uint8Array(2 + blocks * 5 + raw.length + 4)
  out[0] = 0x78
  out[1] = 0x01
  let o = 2
  for (let b = 0; b < blocks; b++) {
    const part = raw.subarray(b * 0xffff, (b + 1) * 0xffff)
    out[o] = b === blocks - 1 ? 1 : 0
    out[o + 1] = part.length & 0xff
    out[o + 2] = part.length >>> 8
    out[o + 3] = ~part.length & 0xff
    out[o + 4] = (~part.length >>> 8) & 0xff
    out.set(part, o + 5)
    o += 5 + part.length
  }
  let a = 1, s = 0
  for (const byte of raw) {
    a = (a + byte) % 65521
    s = (s + a) % 65521
  }
  new DataView(out.buffer).setUint32(o, ((s << 16) | a) >>> 0)
  return out
}

const concat = (parts: ReadonlyArray<Uint8Array>): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.length
  }
  return out
}

// Everything but the seal, drawn once.
let drawn: { readonly head: Uint8Array; readonly tail: Uint8Array } | undefined

const draw = () => {
  if (drawn !== undefined) return drawn
  const rowBytes = 1 + ENVELOPE_WIDTH / 2
  const raw = new Uint8Array(ENVELOPE_HEIGHT * rowBytes)
  for (let y = 0; y < ENVELOPE_HEIGHT; y++) {
    for (let x = 0; x < ENVELOPE_WIDTH; x++) {
      const shade = Math.round(coverage(x, y) * (SHADES - 1))
      raw[y * rowBytes + 1 + (x >> 1)]! |= x % 2 === 0 ? shade << 4 : shade
    }
  }
  const ihdr = new Uint8Array(13)
  const view = new DataView(ihdr.buffer)
  view.setUint32(0, ENVELOPE_WIDTH)
  view.setUint32(4, ENVELOPE_HEIGHT)
  ihdr[8] = 4 // bit depth
  ihdr[9] = 3 // palette
  const palette = new Uint8Array(SHADES * 3)
  for (let i = 0; i < SHADES; i++) {
    for (let c = 0; c < 3; c++) palette[i * 3 + c] = Math.round(BACKGROUND[c]! + (GOLD[c]! - BACKGROUND[c]!) * (i / (SHADES - 1)))
  }
  drawn = {
    head: concat([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("PLTE", palette)]),
    tail: concat([chunk("IDAT", storedZlib(raw)), chunk("IEND", new Uint8Array())])
  }
  return drawn
}

// The envelope file around a seal of exactly SEAL_BYTES.
export const envelopePng = (seal: Uint8Array): Uint8Array => {
  if (seal.length !== SEAL_BYTES) throw new RangeError(`A seal is ${SEAL_BYTES} bytes, not ${seal.length}.`)
  const { head, tail } = draw()
  return concat([head, chunk(SEAL_CHUNK, seal), tail])
}

// Every envelope file's length, in bytes: the signature, IHDR, PLTE, the
// seal, IDAT (stored zlib of every row) and IEND, each chunk with its 12
// bytes of length, type and CRC.
const RAW_BYTES = ENVELOPE_HEIGHT * (1 + ENVELOPE_WIDTH / 2)
export const ENVELOPE_BYTES = 8 + (12 + 13) + (12 + SHADES * 3) + (12 + SEAL_BYTES) +
  (12 + 2 + Math.ceil(RAW_BYTES / 0xffff) * 5 + RAW_BYTES + 4) + 12

// The seal inside an envelope file, or null if it has none.
export const sealOf = (png: Uint8Array): Uint8Array | null => {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  for (let o = 8; o + 12 <= png.length;) {
    const length = view.getUint32(o)
    const type = String.fromCharCode(...png.subarray(o + 4, o + 8))
    if (type === SEAL_CHUNK) return png.slice(o + 8, o + 8 + length)
    o += 12 + length
  }
  return null
}
