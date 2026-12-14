// The sealed envelope's two versions, an A/B test (PORT-PLAN phase 5b step
// 3). Every session is one or the other, chosen at random when it opens,
// and every reading is tagged with its session's version:
//
//  - Version A: the envelope only points to the item held on the server.
//    The picture is fetched by its reading's id; its seal is filler drawn
//    from that id and step, carrying nothing of the item.
//  - Version B: the item is sealed inside the envelope file. Its words, padded
//    to a fixed length, are encrypted with AES-GCM under a key only the
//    Worker holds (the ENVELOPE_KEY secret), so nothing in the browser can
//    read them.
//
// Both seals are SEAL_BYTES long, so every envelope file has the same size,
// width, height and headers, in both versions and for every item. The work
// is the same for every item too: each picture looks up its words (which
// checks the item still exists) and seals a fixed-length block.
import { Effect } from "effect"
import { envelopePng, SEAL_BYTES, SEALED_TEXT_BYTES } from "#domain/envelope"
import { type Env, isLocalOrigin } from "../Env.ts"

export type EnvelopeVersion = "A" | "B"
export const ENVELOPE_VERSIONS: ReadonlyArray<EnvelopeVersion> = ["A", "B"]

// The key local development and tests use, in place of ENVELOPE_KEY:
// base64 of the 32 ASCII bytes below. It is not secret and must never seal
// anything in production, so it is honoured only on a localhost APP_ORIGIN.
export const DEV_ENVELOPE_KEY = btoa("dev-only-NOT-SECRET-envelope-key")

const keyBytes = (base64: string): Uint8Array | null => {
  try {
    const bytes = Uint8Array.from(atob(base64.trim()), (c) => c.charCodeAt(0))
    return bytes.length === 32 ? bytes : null
  } catch {
    return null
  }
}

// The key version B seals with: ENVELOPE_KEY when it's set to a real
// 256-bit key, else the dev key on a localhost APP_ORIGIN, else none. With
// none, no session starts in version B.
export const envelopeKey = (env: Pick<Env["Service"], "envelopeKey" | "origin">): Uint8Array | null => {
  const configured = env.envelopeKey === null ? null : keyBytes(env.envelopeKey)
  if (configured !== null && env.envelopeKey?.trim() !== DEV_ENVELOPE_KEY) return configured
  return isLocalOrigin(env.origin) ? keyBytes(DEV_ENVELOPE_KEY) : null
}

// The version a new session reads in: A or B at random, half and half.
// Version B needs the key, so without one every session is A.
export const chooseVersion = (env: Pick<Env["Service"], "envelopeKey" | "origin">): EnvelopeVersion =>
  envelopeKey(env) === null ? "A" : (crypto.getRandomValues(new Uint8Array(1))[0]! & 1) === 0 ? "A" : "B"

// The words padded to SEALED_TEXT_BYTES: a two-byte length, the UTF-8
// words, then zeros. The same length for every item.
export const padWords = (words: string): Uint8Array => {
  const bytes = new TextEncoder().encode(words)
  if (bytes.length > SEALED_TEXT_BYTES - 2) throw new RangeError(`Too long to seal: ${bytes.length} bytes.`)
  const out = new Uint8Array(SEALED_TEXT_BYTES)
  out[0] = bytes.length >>> 8
  out[1] = bytes.length & 0xff
  out.set(bytes, 2)
  return out
}

const sha256 = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))

// SEAL_BYTES drawn from `label`: the same for the same label.
const filler = async (label: string): Promise<Uint8Array> => {
  const out = new Uint8Array(SEAL_BYTES)
  for (let i = 0; i * 32 < SEAL_BYTES; i++) out.set((await sha256(`${label}:${i}`)).subarray(0, Math.min(32, SEAL_BYTES - i * 32)), i * 32)
  return out
}

// Two subkeys from the one secret, with HKDF, so each use has its own key:
// one seals (AES-GCM), the other picks each seal's nonce (HMAC-SHA256).
const subkey = async (key: Uint8Array, use: "seal" | "nonce") => {
  const master = await crypto.subtle.importKey("raw", key as Uint8Array<ArrayBuffer>, "HKDF", false, ["deriveKey"])
  const params = { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: new TextEncoder().encode(`simply-curious envelope ${use}`) }
  return use === "seal"
    ? crypto.subtle.deriveKey(params, master, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"])
    : crypto.subtle.deriveKey(params, master, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"])
}

// What every seal is bound to: its reading and step (the AES-GCM
// additional data), so a seal opens only as the step it was made for.
const boundTo = (readingId: string, step: number) => new TextEncoder().encode(`envelope-B:${readingId}:${step}`)

// The seal of one reading's step. Its nonce is a keyed hash of the reading,
// the step and the padded words (a synthetic nonce): the same picture
// however often it's fetched, and a new nonce whenever the words differ, so
// no nonce ever seals two different texts under one key, even if an item's
// wording changes while it's being read. Without the key, the nonce can't be
// worked out from the reading id.
const sealFor = async (version: EnvelopeVersion, readingId: string, step: number, words: string, key: Uint8Array | null) => {
  const padded = padWords(words)
  if (version === "A") return filler(`envelope-A:${readingId}:${step}`)
  if (key === null) throw new Error("Version B needs the envelope key.")
  const bound = boundTo(readingId, step)
  const nonceInput = new Uint8Array(bound.length + 1 + padded.length)
  nonceInput.set(bound)
  nonceInput.set(padded, bound.length + 1)
  const iv = new Uint8Array(await crypto.subtle.sign("HMAC", await subkey(key, "nonce"), nonceInput)).slice(0, 12)
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bound }, await subkey(key, "seal"), padded as Uint8Array<ArrayBuffer>)
  )
  const out = new Uint8Array(SEAL_BYTES)
  out.set(iv)
  out.set(sealed, 12)
  return out
}

// The envelope file for a reading's step, in its version.
export const envelopeFor = (version: EnvelopeVersion, readingId: string, step: number, words: string, key: Uint8Array | null) =>
  Effect.promise(async () => envelopePng(await sealFor(version, readingId, step, words, key)))

// Opens a version B seal of a reading's step with the key; it fails (the
// promise rejects) for a seal that isn't that step's, or under another key.
// Server-only, for tests and checks: nothing in the app ever sends the words
// this way.
export const unseal = async (seal: Uint8Array, key: Uint8Array, readingId: string, step: number): Promise<string> => {
  const padded = new Uint8Array(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: seal.slice(0, 12), additionalData: boundTo(readingId, step) },
      await subkey(key, "seal"),
      seal.subarray(12) as Uint8Array<ArrayBuffer>
    )
  )
  return new TextDecoder().decode(padded.subarray(2, 2 + ((padded[0]! << 8) | padded[1]!)))
}
