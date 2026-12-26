// The Foldkit site used `#/hash` URLs. Map them to real paths so old links
// keep working. Returns null when the hash is not an old route.
const aliases: Record<string, string> = {
  "home": "/",
  "iching": "/archive/featured/i-ching",
  "i-ching": "/archive/featured/i-ching",
  "mobius": "/archive/featured/mobius",
  "conversations": "/talk-with-matt",
  "dashboard/admin": "/dashboard"
}

export const legacyHashToPath = (hash: string): string | null => {
  if (!hash.startsWith("#/")) return null
  const rest = hash.slice(2).replace(/\/+$/, "")
  if (rest === "") return "/"
  // The old threads used their own hash forms: conversations about an
  // archive topic, a reply within a thread, and drafts kept for one visit.
  const about = /^threads-archive\/([^/]+)$/.exec(rest)
  if (about !== null) return `/threads?about=${about[1]}`
  const reply = /^threads\/([^/]+)\/reply\/([^/]+)$/.exec(rest)
  if (reply !== null) return `/threads/${reply[1]}#reply-${reply[2]}`
  if (/^threads-(compose|preview|preview-draft)\/[^/]+$/.test(rest)) return "/threads"
  return aliases[rest] ?? "/" + rest
}
