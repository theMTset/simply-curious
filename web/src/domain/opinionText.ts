// The article format of an opinion article: a small, safe subset of
// Markdown, parsed into plain data that the page draws as elements (never
// as HTML, so nothing in an article can become markup, a script or an
// image). Shared by the page and the Worker (excerpts).
//
// Blocks, separated by blank lines:
//   ## Heading, ### Smaller heading (a single # reads as ##)
//   > A quotation
//   - or * list items; 1. numbered items
//   --- a dividing line
//   anything else is a paragraph (its lines joined with spaces)
// Inline: **strong**, *emphasis* or _emphasis_, [text](https://link)
// (http and https only, shown with rel="nofollow ugc"), \* for a literal *.

export type Inline =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "em"; readonly children: ReadonlyArray<Inline> }
  | { readonly type: "strong"; readonly children: ReadonlyArray<Inline> }
  | { readonly type: "link"; readonly href: string; readonly text: string }

export type Block =
  | { readonly type: "p" | "h2" | "h3" | "quote"; readonly inlines: ReadonlyArray<Inline> }
  | { readonly type: "ul" | "ol"; readonly items: ReadonlyArray<ReadonlyArray<Inline>> }
  | { readonly type: "hr" }

// An http(s) link with a host and no user name or password, as stored;
// otherwise null.
export const safeHref = (text: string): string | null => {
  if (text.length > 500) return null
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return null
  }
  if ((url.protocol !== "http:" && url.protocol !== "https:") || url.hostname === "") return null
  if (url.username !== "" || url.password !== "") return null
  return url.href
}

const pushText = (out: Array<Inline>, text: string) => {
  if (text === "") return
  const last = out[out.length - 1]
  if (last !== undefined && last.type === "text") out[out.length - 1] = { type: "text", text: last.text + text }
  else out.push({ type: "text", text })
}

// Inline markup in one block's text.
export const parseInline = (text: string): ReadonlyArray<Inline> => {
  const out: Array<Inline> = []
  let i = 0
  while (i < text.length) {
    const c = text[i]!
    if (c === "\\" && i + 1 < text.length && "\\*_[]()".includes(text[i + 1]!)) {
      pushText(out, text[i + 1]!)
      i += 2
      continue
    }
    if (c === "*" && text[i + 1] === "*") {
      const end = text.indexOf("**", i + 2)
      if (end > i + 2) {
        out.push({ type: "strong", children: parseInline(text.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    }
    if ((c === "*" || c === "_") && text[i + 1] !== c && text[i + 1] !== " " && text[i + 1] !== undefined) {
      // An underscore inside a word (snake_case) stays text.
      const wordBefore = c === "_" && i > 0 && /\w/.test(text[i - 1]!)
      const end = text.indexOf(c, i + 1)
      if (!wordBefore && end > i + 1 && text[end - 1] !== " ") {
        out.push({ type: "em", children: parseInline(text.slice(i + 1, end)) })
        i = end + 1
        continue
      }
    }
    if (c === "[") {
      const close = text.indexOf("](", i + 1)
      const end = close === -1 ? -1 : text.indexOf(")", close + 2)
      if (close > i + 1 && end > close + 2) {
        const href = safeHref(text.slice(close + 2, end).trim())
        const label = text.slice(i + 1, close)
        if (href !== null && !label.includes("[")) {
          out.push({ type: "link", href, text: label })
          i = end + 1
          continue
        }
      }
    }
    pushText(out, c)
    i += 1
  }
  return out
}

const LIST = /^[-*]\s+(.*)$/
const NUMBERED = /^\d{1,3}[.)]\s+(.*)$/

// The article's blocks.
export const parseOpinion = (source: string): ReadonlyArray<Block> => {
  const lines = source.replace(/\r\n?/g, "\n").split("\n")
  const blocks: Array<Block> = []
  let para: Array<string> = []
  let quote: Array<string> = []
  let list: { type: "ul" | "ol"; items: Array<string> } | null = null
  const flush = () => {
    if (para.length > 0) blocks.push({ type: "p", inlines: parseInline(para.join(" ")) })
    if (quote.length > 0) blocks.push({ type: "quote", inlines: parseInline(quote.join(" ")) })
    if (list !== null) blocks.push({ type: list.type, items: list.items.map(parseInline) })
    para = []
    quote = []
    list = null
  }
  for (const raw of lines) {
    const line = raw.trim()
    if (line === "") {
      flush()
      continue
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line)
    if (heading !== null) {
      flush()
      blocks.push({ type: heading[1]!.length === 3 ? "h3" : "h2", inlines: parseInline(heading[2]!) })
      continue
    }
    if (/^(-{3,}|\*{3,})$/.test(line)) {
      flush()
      blocks.push({ type: "hr" })
      continue
    }
    if (line.startsWith(">")) {
      if (para.length > 0 || list !== null) flush()
      quote.push(line.replace(/^>\s?/, ""))
      continue
    }
    const bullet = LIST.exec(line)
    const numbered = bullet === null ? NUMBERED.exec(line) : null
    const item = bullet ?? numbered
    if (item !== null) {
      const type = bullet !== null ? "ul" : "ol"
      if (para.length > 0 || quote.length > 0 || (list !== null && list.type !== type)) flush()
      list ??= { type, items: [] }
      list.items.push(item[1]!)
      continue
    }
    if (list !== null) {
      // A line under a list item continues it.
      const items: Array<string> = list.items
      items[items.length - 1] += ` ${line}`
      continue
    }
    if (quote.length > 0) flush()
    para.push(line)
  }
  flush()
  return blocks
}

export const inlineText = (inlines: ReadonlyArray<Inline>): string =>
  inlines.map((i) => i.type === "text" || i.type === "link" ? i.text : inlineText(i.children)).join("")

// The article's opening words, as plain text, for listings.
export const excerptOf = (source: string, max = 220): string => {
  const first = parseOpinion(source).find((b) => b.type === "p" || b.type === "quote")
  const text = first === undefined || !("inlines" in first) ? "" : inlineText(first.inlines)
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(" ")
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.–—-]+$/, "")}…`
}
