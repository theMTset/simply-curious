// Every figure an article can show, by its key: a reviewed remote image with
// its credit and license, or a vector diagram. The records in data/ are the
// old site's, unchanged. Only pages loaded on demand import this module, so
// none of it is in the entry chunk.
import { type Diagram, diagrams as articleDiagrams } from "./data/article-diagrams-data.ts"
import { cloudDiagrams } from "./data/cloud-diagrams-data.ts"
import { cloudRemoteDimensions } from "./data/cloud-remote-dimensions.ts"
import { cloudRemoteMedia as cloudMedia } from "./data/cloud-remote-data.ts"
import { cloudDiagrams as cloud37Diagrams } from "./data/cloud37-diagrams-data.ts"
import { cloudRemoteMedia as cloud37Media } from "./data/cloud37-remote-data.ts"
import { cloudDiagrams as cloudI20Diagrams } from "./data/cloudI20-diagrams-data.ts"
import { cloudRemoteMedia as cloudI20Media } from "./data/cloudI20-remote-data.ts"
import jklEvidence from "./data/cloudJKL60-intrinsic-evidence.json" with { type: "json" }
import { cloudRemoteDimensions as jklDimensions } from "./data/cloudJKL60-remote-dimensions.ts"
import { cloudRemoteMedia as jklMedia } from "./data/cloudJKL60-remote-data.ts"
import txrEvidence from "./data/cloudTXR41-intrinsic-evidence.json" with { type: "json" }
import { cloudRemoteMedia as txrMedia } from "./data/cloudTXR41-remote-data.ts"
import uvwsEvidence from "./data/cloudUVWS78-intrinsic-evidence.json" with { type: "json" }
import { cloudRemoteMedia as uvwsMedia } from "./data/cloudUVWS78-remote-data.ts"
import evidence from "./data/remote-intrinsic-evidence.json" with { type: "json" }
import { reviewedDiagrams } from "./data/reviewed-diagrams-data.ts"
import { rollingDiagrams } from "./data/rolling-diagrams-data.ts"

export type { Diagram }
export type VectorNode = Diagram["nodes"][number]

export interface Size {
  readonly width: number
  readonly height: number
}

interface MediaRecord {
  readonly title: string
  readonly url: string
  readonly sourceURL: string
  readonly licenseURL: string
  readonly licenseLabel: string
  readonly credit: string
}

export interface RemoteImage extends MediaRecord {
  // Shown above the image for the cohorts whose layout had one.
  readonly showTitle: boolean
  readonly size: Size | undefined
}

export type Figure =
  | { readonly _tag: "Remote"; readonly image: RemoteImage }
  | { readonly _tag: "Diagram"; readonly diagram: Diagram & { readonly attrs?: Readonly<Record<string, string>> } }

// An observed size is used only when it was measured for this exact image:
// the same URL and source, a SHA-256 of the image, and positive whole numbers.
// Anything else leaves the size out, as the old site did.
const fields = ["url", "sourceURL", "width", "height", "observedImageSHA256"]
const admit = (candidate: unknown, record: MediaRecord): Size | undefined => {
  if (candidate === null || typeof candidate !== "object") return undefined
  const row = candidate as Record<string, unknown>
  if (Object.keys(row).length !== fields.length || !fields.every((k) => Object.hasOwn(row, k))) return undefined
  if (row.url !== record.url || row.sourceURL !== record.sourceURL) return undefined
  if (typeof row.observedImageSHA256 !== "string" || !/^[a-f0-9]{64}$/.test(row.observedImageSHA256)) return undefined
  const { width, height } = row
  return Number.isInteger(width) && Number.isInteger(height) && (width as number) > 0 && (height as number) > 0
    ? { width: width as number, height: height as number }
    : undefined
}
const observed = (images: Readonly<Record<string, unknown>>, key: string, record: MediaRecord) =>
  Object.hasOwn(images, key) ? admit(images[key], record) : undefined

interface Cohort {
  readonly media: Readonly<Record<string, MediaRecord>>
  readonly showTitle: boolean
  readonly size: (key: string, record: MediaRecord) => Size | undefined
}

// In the old site's lookup order.
const cohorts: ReadonlyArray<Cohort> = [
  { media: uvwsMedia, showTitle: true, size: (key, record) => observed(uvwsEvidence.images, key, record) },
  { media: txrMedia, showTitle: true, size: (key, record) => observed(txrEvidence.images, key, record) },
  {
    media: jklMedia,
    showTitle: true,
    size: (key, record) => jklDimensions[key] ?? observed(jklEvidence.images, key, record)
  },
  { media: cloudI20Media, showTitle: false, size: (key, record) => observed(evidence.cohorts.cloudI20.images, key, record) },
  { media: cloud37Media, showTitle: false, size: (key, record) => observed(evidence.cohorts.cloud37.images, key, record) },
  { media: cloudMedia, showTitle: false, size: (key) => cloudRemoteDimensions[key] }
]

const allDiagrams: Readonly<Record<string, Diagram & { readonly attrs?: Readonly<Record<string, string>> }>> = {
  ...articleDiagrams,
  ...rollingDiagrams,
  ...reviewedDiagrams,
  ...cloudDiagrams,
  ...cloud37Diagrams,
  ...cloudI20Diagrams
}

export const figureFor = (key: string): Figure | undefined => {
  for (const cohort of cohorts) {
    if (!Object.hasOwn(cohort.media, key)) continue
    const record = cohort.media[key]!
    const { title, url, sourceURL, licenseURL, licenseLabel, credit } = record
    return {
      _tag: "Remote",
      image: { title, url, sourceURL, licenseURL, licenseLabel, credit, showTitle: cohort.showTitle, size: cohort.size(key, record) }
    }
  }
  return Object.hasOwn(allDiagrams, key) ? { _tag: "Diagram", diagram: allDiagrams[key]! } : undefined
}
