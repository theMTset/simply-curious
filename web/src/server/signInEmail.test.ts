import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { BREVO_URL, brevoSender, emailSender, mailFrom, mailProvider, mailReplyTo, pickMailer, redact, signInEmail } from "./signInEmail.ts"
import { makeTestDb } from "./testing.ts"

const LINK = "https://iamsimplycurious.com/api/auth/verify?token=" + "ab".repeat(32)

describe("MAIL_FROM", () => {
  it("accepts a plain address on iamsimplycurious.com", () => {
    expect(mailFrom("hello@iamsimplycurious.com")).toBe("hello@iamsimplycurious.com")
    expect(mailFrom("  Sign-In@IAmSimplyCurious.com ")).toBe("sign-in@iamsimplycurious.com")
  })

  it("refuses other domains, subdomains, look-alikes and display names", () => {
    for (
      const value of [
        undefined,
        "",
        "hello@simplycurious.com",
        "hello@mail.iamsimplycurious.com",
        "hello@iamsimplycurious.com.evil.example",
        "hello@evil-iamsimplycurious.com",
        "Simply Curious <hello@iamsimplycurious.com>",
        "hello@iamsimplycurious.com, x@evil.example",
        ".hello@iamsimplycurious.com",
        "hello",
        "@iamsimplycurious.com"
      ]
    ) expect(mailFrom(value)).toBeNull()
  })
})

describe("MAIL_REPLY_TO", () => {
  it("accepts one plain ASCII address on any domain, trimmed and lowercased", () => {
    expect(mailReplyTo("matt@example.com")).toBe("matt@example.com")
    expect(mailReplyTo("  Matt.Smith+site@Mail.Example.co.uk ")).toBe("matt.smith+site@mail.example.co.uk")
  })

  it("is unset when missing or blank, and refuses display names, lists, header breaks and non-ASCII", () => {
    for (
      const value of [
        undefined,
        "",
        "   ",
        "Matt <matt@example.com>",
        "matt@example.com, x@evil.example",
        "matt@example.com\r\nBcc: x@evil.example",
        "matt@example.com\nx",
        "\"matt\"@example.com",
        "matt@localhost",
        "mätt@example.com",
        "matt@exämple.com",
        "matt",
        "@example.com"
      ]
    ) expect(mailReplyTo(value)).toBeNull()
  })
})

describe("the sign-in email", () => {
  const mail = signInEmail(LINK, 15)

  it("has a subject, and a plain-text body with the link, its expiry and an ignore line", () => {
    expect(mail.subject).toBe("Your Simply Curious sign-in link")
    expect(mail.text).toContain(`\n${LINK}\n`)
    expect(mail.text).toContain("It works once and expires in 15 minutes.")
    expect(mail.text).toContain("Didn't ask for this? You can ignore this email")
  })

  it("has an HTML body with the same, no images, no remote resources and no other URL", () => {
    expect(mail.html).toContain(`href="${LINK}"`)
    expect(mail.html).toContain("expires in 15 minutes")
    expect(mail.html).toContain("Didn&#39;t ask for this?")
    expect(mail.html).not.toMatch(/<img|<link|<script|url\(|@import/i)
    const urls = [...mail.html.matchAll(/https?:\/\/[^\s"<]+/g)].map((m) => m[0])
    expect(new Set(urls)).toEqual(new Set([LINK]))
  })

  it("escapes the link in the HTML", () => {
    const html = signInEmail(`https://x.example/"><script>&`, 15).html
    expect(html).not.toContain("<script>")
    expect(html).toContain("&quot;&gt;&lt;script&gt;&amp;")
  })
})

describe("the sender over a send_email binding", () => {
  it("sends the builder message, from MAIL_FROM as Simply Curious, with no Reply-To or extra headers", async () => {
    const calls: Array<unknown> = []
    const binding = { send: async (message: unknown) => (calls.push(message), { messageId: "m1" }) }
    await emailSender(binding as Pick<SendEmail, "send">, "hello@iamsimplycurious.com")
      .send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
    expect(calls).toEqual([{
      from: { email: "hello@iamsimplycurious.com", name: "Simply Curious" },
      to: "ada@example.com",
      ...signInEmail(LINK, 15)
    }])
    expect(Object.keys(calls[0] as object)).not.toContain("replyTo")
  })

  it("adds MAIL_REPLY_TO as the builder's replyTo when it's set", async () => {
    const calls: Array<unknown> = []
    const binding = { send: async (message: unknown) => (calls.push(message), { messageId: "m1" }) }
    await emailSender(binding as Pick<SendEmail, "send">, "hello@iamsimplycurious.com", "matt@example.com")
      .send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
    expect(calls).toEqual([{
      from: { email: "hello@iamsimplycurious.com", name: "Simply Curious" },
      to: "ada@example.com",
      replyTo: "matt@example.com",
      ...signInEmail(LINK, 15)
    }])
  })
})

const KEY = "xkeysib-" + "0f".repeat(32) + "-FakeKeyForTests"

// A stand-in for Brevo's API: records each request and answers as told.
const fakeBrevo = (answer: () => Promise<Response> = async () => new Response(JSON.stringify({ messageId: "<m@brevo>" }), { status: 201 })) => {
  const calls: Array<{ url: string; init: RequestInit }> = []
  const fetcher = async (url: string, init: RequestInit) => (calls.push({ url, init }), answer())
  return { calls, fetcher }
}

describe("the sender over Brevo's API", () => {
  it("posts the exact request: key header, JSON, sender as Simply Curious, one recipient, subject, text and HTML", async () => {
    const brevo = fakeBrevo()
    await brevoSender(KEY, "hello@iamsimplycurious.com", null, brevo.fetcher)
      .send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
    expect(brevo.calls).toHaveLength(1)
    const { init, url } = brevo.calls[0]!
    expect(url).toBe("https://api.brevo.com/v3/smtp/email")
    expect(BREVO_URL).toBe(url)
    expect(init.method).toBe("POST")
    expect(init.headers).toEqual({ "api-key": KEY, "content-type": "application/json", accept: "application/json" })
    const mail = signInEmail(LINK, 15)
    expect(JSON.parse(String(init.body))).toEqual({
      sender: { name: "Simply Curious", email: "hello@iamsimplycurious.com" },
      to: [{ email: "ada@example.com" }],
      subject: mail.subject,
      textContent: mail.text,
      htmlContent: mail.html
    })
    expect(String(init.body)).not.toContain(KEY)
  })

  it("adds replyTo only when MAIL_REPLY_TO is set", async () => {
    const brevo = fakeBrevo()
    await brevoSender(KEY, "hello@iamsimplycurious.com", "matt@example.com", brevo.fetcher)
      .send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
    expect(JSON.parse(String(brevo.calls[0]!.init.body)).replyTo).toEqual({ email: "matt@example.com" })
  })

  it("succeeds on any 2xx", async () => {
    for (const status of [200, 201, 202]) {
      const brevo = fakeBrevo(async () => new Response(null, { status }))
      await expect(brevoSender(KEY, "hello@iamsimplycurious.com", null, brevo.fetcher).send({ to: "a@example.com", ...signInEmail(LINK, 15) }))
        .resolves.toEqual({ status })
    }
  })

  it("fails on any other status with only the status code, never the body, key, address or link", async () => {
    for (const status of [400, 401, 403, 429, 500, 503]) {
      const brevo = fakeBrevo(async () =>
        new Response(JSON.stringify({ code: "unauthorized", message: `Key ${KEY} not valid for ada@example.com ${LINK}` }), { status })
      )
      const error = await brevoSender(KEY, "hello@iamsimplycurious.com", null, brevo.fetcher)
        .send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
        .then(() => null, (e: unknown) => e as Error)
      expect(error?.message).toBe(`Brevo answered ${status}`)
    }
  })

  it("fails on a network error with \"network error\", not the underlying message", async () => {
    const brevo = fakeBrevo(async () => Promise.reject(new TypeError(`fetch failed for ${KEY} ada@example.com`)))
    const error = await brevoSender(KEY, "hello@iamsimplycurious.com", null, brevo.fetcher)
      .send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
      .then(() => null, (e: unknown) => e as Error)
    expect(error?.message).toBe("Brevo: network error")
  })
})

describe("MAIL_PROVIDER", () => {
  it("is brevo or cloudflare, any case; unset or blank means cloudflare; anything else is refused", () => {
    expect(mailProvider("brevo")).toBe("brevo")
    expect(mailProvider(" Brevo ")).toBe("brevo")
    expect(mailProvider("cloudflare")).toBe("cloudflare")
    expect(mailProvider(undefined)).toBe("cloudflare")
    expect(mailProvider("")).toBe("cloudflare")
    for (const value of ["sendgrid", "brevo,cloudflare", "smtp"]) expect(mailProvider(value)).toBeNull()
  })
})

describe("choosing the sender", () => {
  const FROM = "hello@iamsimplycurious.com"
  const binding = () => {
    const sent: Array<unknown> = []
    return { sent, EMAIL: { send: async (m: unknown) => (sent.push(m), { messageId: "m" }) } as Pick<SendEmail, "send"> }
  }
  // Which provider a mailer uses, found by sending through it.
  const whichSends = async (settings: Parameters<typeof pickMailer>[0]) => {
    const fetchSpy = vi.fn(async () => new Response(null, { status: 201 }))
    vi.stubGlobal("fetch", fetchSpy)
    const b = binding()
    const lines: Array<string> = []
    const mail = pickMailer({ ...settings, ...(settings.EMAIL ? { EMAIL: b.EMAIL } : {}) }, (line) => void lines.push(line))
    if (mail !== null) await mail.send({ to: "ada@example.com", ...signInEmail(LINK, 15) })
    vi.unstubAllGlobals()
    const used = mail === null ? null : fetchSpy.mock.calls.length > 0 ? "brevo" : b.sent.length > 0 ? "cloudflare" : "?"
    return { used, lines }
  }
  const E = binding().EMAIL

  const cases: Array<[string, Parameters<typeof pickMailer>[0], "brevo" | "cloudflare" | null]> = [
    ["brevo with key and MAIL_FROM", { MAIL_PROVIDER: "brevo", BREVO_API_KEY: KEY, MAIL_FROM: FROM }, "brevo"],
    ["brevo, even with EMAIL bound too", { MAIL_PROVIDER: "brevo", BREVO_API_KEY: KEY, MAIL_FROM: FROM, EMAIL: E }, "brevo"],
    ["brevo without the key (no fallback to EMAIL)", { MAIL_PROVIDER: "brevo", MAIL_FROM: FROM, EMAIL: E }, null],
    ["brevo with a blank key", { MAIL_PROVIDER: "brevo", BREVO_API_KEY: "  ", MAIL_FROM: FROM }, null],
    ["brevo without MAIL_FROM", { MAIL_PROVIDER: "brevo", BREVO_API_KEY: KEY }, null],
    ["brevo with MAIL_FROM off the domain", { MAIL_PROVIDER: "brevo", BREVO_API_KEY: KEY, MAIL_FROM: "hello@simplycurious.com" }, null],
    ["cloudflare with EMAIL and MAIL_FROM", { MAIL_PROVIDER: "cloudflare", EMAIL: E, MAIL_FROM: FROM }, "cloudflare"],
    ["cloudflare, even with a Brevo key too", { MAIL_PROVIDER: "cloudflare", EMAIL: E, MAIL_FROM: FROM, BREVO_API_KEY: KEY }, "cloudflare"],
    ["cloudflare without EMAIL (no fallback to Brevo)", { MAIL_PROVIDER: "cloudflare", MAIL_FROM: FROM, BREVO_API_KEY: KEY }, null],
    ["cloudflare without MAIL_FROM", { MAIL_PROVIDER: "cloudflare", EMAIL: E }, null],
    ["unset with EMAIL and MAIL_FROM (today's behaviour)", { EMAIL: E, MAIL_FROM: FROM }, "cloudflare"],
    ["unset with only a Brevo key", { BREVO_API_KEY: KEY, MAIL_FROM: FROM }, null],
    ["unknown provider", { MAIL_PROVIDER: "sendgrid", BREVO_API_KEY: KEY, EMAIL: E, MAIL_FROM: FROM }, null],
    ["nothing at all", {}, null]
  ]
  for (const [name, settings, expected] of cases) {
    it(`${name}: ${expected ?? "no sender"}`, async () => {
      const { lines, used } = await whichSends(settings)
      expect(used).toBe(expected)
      for (const line of lines) expect(line).not.toContain(KEY)
    })
  }

  it("says why in the log, without any value", async () => {
    expect((await whichSends({ MAIL_PROVIDER: "brevo", MAIL_FROM: FROM })).lines).toEqual([
      "Sign-in email is off: MAIL_PROVIDER is brevo but the BREVO_API_KEY secret isn't set."
    ])
    expect((await whichSends({ MAIL_PROVIDER: "nope" })).lines[0]).toContain("MAIL_PROVIDER must be")
    expect((await whichSends({ MAIL_PROVIDER: "brevo", BREVO_API_KEY: KEY, MAIL_FROM: "x@evil.example" })).lines[0])
      .toContain("MAIL_FROM must be an address on iamsimplycurious.com")
    expect((await whichSends({})).lines).toEqual([])
    expect((await whichSends({ BREVO_API_KEY: KEY, MAIL_FROM: FROM })).lines).toEqual([
      "Sign-in email is off: BREVO_API_KEY is set but MAIL_PROVIDER isn't \"brevo\" (unset means cloudflare), and there's no EMAIL binding."
    ])
    expect((await whichSends({ MAIL_PROVIDER: "cloudflare", MAIL_FROM: FROM })).lines).toEqual([
      "Sign-in email is off: MAIL_PROVIDER is cloudflare but there's no EMAIL send_email binding."
    ])
    expect((await whichSends({ MAIL_FROM: FROM })).lines).toEqual([])
  })
})

describe("redact", () => {
  it("cuts out each secret, whatever its case", () => {
    expect(redact("bad recipient ADA@Example.com (token abc)", ["ada@example.com", "abc"]))
      .toBe("bad recipient [redacted] (token [redacted])")
  })
})

// The Worker entry, with fake Cloudflare bindings. It builds its handler once
// per isolate, so each case loads a fresh copy of the module.
describe("the Worker's mail binding", () => {
  afterEach(() => vi.resetModules())

  const load = async (bindings: Record<string, unknown>) => {
    const { default: worker } = await import("./worker.ts")
    const sent: Array<Record<string, unknown>> = []
    const env = {
      DB: makeTestDb(),
      ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
      APP_ORIGIN: "https://iamsimplycurious.com",
      EMAIL: { send: async (message: Record<string, unknown>) => (sent.push(message), { messageId: "m" }) },
      ...bindings
    }
    const ask = (email: string) =>
      worker.fetch(
        new Request("https://iamsimplycurious.com/api/auth/request", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "https://iamsimplycurious.com" },
          body: JSON.stringify({ email })
        }),
        env as never
      )
    return { sent, ask }
  }

  it("emails a well-formed message from MAIL_FROM and returns no link", async () => {
    const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com" })
    const res = await w.ask("ada@example.com")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ sent: true, testLink: null })
    expect(w.sent).toHaveLength(1)
    const message = w.sent[0]!
    expect(Object.keys(message).sort()).toEqual(["from", "html", "subject", "text", "to"])
    expect(message.from).toEqual({ email: "hello@iamsimplycurious.com", name: "Simply Curious" })
    expect(message.to).toBe("ada@example.com")
    expect(message.subject).toBe("Your Simply Curious sign-in link")
    expect(String(message.text)).toMatch(/https:\/\/iamsimplycurious\.com\/api\/auth\/verify\?token=[a-f0-9]{64}/)
    expect(String(message.html)).toMatch(/href="https:\/\/iamsimplycurious\.com\/api\/auth\/verify\?token=[a-f0-9]{64}"/)
  })

  it("sets Reply-To from MAIL_REPLY_TO", async () => {
    const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com", MAIL_REPLY_TO: " Matt@Example.com " })
    expect((await w.ask("ada@example.com")).status).toBe(200)
    expect(Object.keys(w.sent[0]!).sort()).toEqual(["from", "html", "replyTo", "subject", "text", "to"])
    expect(w.sent[0]!.replyTo).toBe("matt@example.com")
  })

  it("still sends, with no Reply-To, when MAIL_REPLY_TO isn't one plain address, and logs why", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com", MAIL_REPLY_TO: "Matt <matt@example.com>" })
    expect((await w.ask("ada@example.com")).status).toBe(200)
    expect(Object.keys(w.sent[0]!)).not.toContain("replyTo")
    expect(error).toHaveBeenCalledWith(expect.stringContaining("MAIL_REPLY_TO"))
    error.mockRestore()
  })

  for (const MAIL_FROM of [undefined, "hello@simplycurious.com"]) {
    it(`sends nothing and says sign-in isn't available with MAIL_FROM ${MAIL_FROM ?? "unset"}`, async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {})
      const w = await load(MAIL_FROM === undefined ? {} : { MAIL_FROM })
      const res = await w.ask("ada@example.com")
      expect(res.status).toBe(503)
      const body = await res.text()
      expect(body).toContain("Email sign-in isn't available yet.")
      expect(body).not.toContain("token")
      expect(w.sent).toHaveLength(0)
      error.mockRestore()
    })
  }

  it("builds links from APP_ORIGIN's origin, ignoring a trailing slash or path", async () => {
    const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com", APP_ORIGIN: " https://iamsimplycurious.com/app/ " })
    expect((await w.ask("ada@example.com")).status).toBe(200)
    expect(String(w.sent[0]!.text)).toMatch(/\nhttps:\/\/iamsimplycurious\.com\/api\/auth\/verify\?token=[a-f0-9]{64}\n/)
  })

  for (const APP_ORIGIN of ["http://iamsimplycurious.com", "iamsimplycurious.com", "javascript:alert(1)", "http://localhost.evil.example"]) {
    it(`refuses to build links from APP_ORIGIN ${APP_ORIGIN}`, async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {})
      const w = await load({ MAIL_FROM: "hello@iamsimplycurious.com", APP_ORIGIN })
      expect((await w.ask("ada@example.com")).status).toBe(503)
      expect(w.sent).toHaveLength(0)
      error.mockRestore()
    })
  }

  it("never returns a link without a mail binding, even with AUTH_TEST_LINKS on a public origin", async () => {
    const w = await load({ EMAIL: undefined, AUTH_TEST_LINKS: "1" })
    const res = await w.ask("ada@example.com")
    expect(res.status).toBe(503)
    expect(await res.text()).not.toContain("verify")
  })
})

// The Worker entry with MAIL_PROVIDER: availability, the Brevo path end to
// end over a stubbed fetch, failures, and a sweep that the key never
// reaches a response or a log line.
describe("the Worker's mail provider", () => {
  const ORIGIN = "https://iamsimplycurious.com"
  const FROM = "hello@iamsimplycurious.com"
  const logged: Array<string> = []
  let brevo: ReturnType<typeof fakeBrevo>

  beforeEach(() => {
    logged.length = 0
    for (const level of ["log", "error", "warn", "info", "debug"] as const) {
      vi.spyOn(console, level).mockImplementation((...args: Array<unknown>) => void logged.push(args.map(String).join(" ")))
    }
    brevo = fakeBrevo()
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => brevo.fetcher(url, init))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.resetModules()
  })

  const load = async (bindings: Record<string, unknown>) => {
    const { default: worker } = await import("./worker.ts")
    const sent: Array<Record<string, unknown>> = []
    const env: Record<string, unknown> = {
      DB: makeTestDb(),
      ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
      APP_ORIGIN: ORIGIN,
      ...bindings
    }
    if (env.EMAIL === true) env.EMAIL = { send: async (m: Record<string, unknown>) => (sent.push(m), { messageId: "m" }) }
    const call = (path: string, init?: RequestInit) => worker.fetch(new Request(`${ORIGIN}${path}`, init), env as never)
    const ask = (email: string) =>
      call("/api/auth/request", {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN },
        body: JSON.stringify({ email })
      })
    const available = async () => ((await (await call("/api/auth/status")).json()) as { available: boolean }).available
    const statusText = async () => (await call("/api/auth/status")).text()
    return { sent, ask, available, statusText }
  }

  const brevoReady = { MAIL_PROVIDER: "brevo", BREVO_API_KEY: KEY, MAIL_FROM: FROM }

  const availability: Array<[string, Record<string, unknown>, boolean]> = [
    ["brevo with key, MAIL_FROM and APP_ORIGIN", brevoReady, true],
    ["brevo without the key, even with EMAIL bound", { MAIL_PROVIDER: "brevo", MAIL_FROM: FROM, EMAIL: true }, false],
    ["brevo without MAIL_FROM", { MAIL_PROVIDER: "brevo", BREVO_API_KEY: KEY }, false],
    ["brevo with MAIL_FROM off the domain", { ...brevoReady, MAIL_FROM: "hello@simplycurious.com" }, false],
    ["brevo without APP_ORIGIN", { ...brevoReady, APP_ORIGIN: undefined }, false],
    ["brevo with an http APP_ORIGIN", { ...brevoReady, APP_ORIGIN: "http://iamsimplycurious.com" }, false],
    ["cloudflare with EMAIL, MAIL_FROM and APP_ORIGIN", { MAIL_PROVIDER: "cloudflare", EMAIL: true, MAIL_FROM: FROM }, true],
    ["cloudflare without EMAIL, even with a Brevo key", { MAIL_PROVIDER: "cloudflare", BREVO_API_KEY: KEY, MAIL_FROM: FROM }, false],
    ["cloudflare without APP_ORIGIN", { MAIL_PROVIDER: "cloudflare", EMAIL: true, MAIL_FROM: FROM, APP_ORIGIN: undefined }, false],
    ["unset with EMAIL and MAIL_FROM", { EMAIL: true, MAIL_FROM: FROM }, true],
    ["unset with only a Brevo key", { BREVO_API_KEY: KEY, MAIL_FROM: FROM }, false],
    ["an unknown provider", { MAIL_PROVIDER: "smtp", BREVO_API_KEY: KEY, EMAIL: true, MAIL_FROM: FROM }, false]
  ]
  for (const [name, bindings, expected] of availability) {
    it(`status says available: ${expected} for ${name}, and request agrees`, async () => {
      const w = await load(bindings)
      expect(await w.available()).toBe(expected)
      const res = await w.ask("ada@example.com")
      expect(res.status).toBe(expected ? 200 : 503)
      if (!expected) expect((await res.json() as { message: string }).message).toBe("Email sign-in isn't available yet.")
    })
  }

  it("sends through Brevo only, returns no link, and the link goes in the email", async () => {
    const w = await load({ ...brevoReady, EMAIL: true, MAIL_REPLY_TO: "matt@example.com" })
    const res = await w.ask("Ada@Example.com")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ sent: true, testLink: null })
    expect(w.sent).toHaveLength(0)
    expect(brevo.calls).toHaveLength(1)
    const body = JSON.parse(String(brevo.calls[0]!.init.body)) as Record<string, unknown>
    expect(Object.keys(body).sort()).toEqual(["htmlContent", "replyTo", "sender", "subject", "textContent", "to"])
    expect(body.to).toEqual([{ email: "ada@example.com" }])
    expect(body.replyTo).toEqual({ email: "matt@example.com" })
    expect(String(body.textContent)).toMatch(/\nhttps:\/\/iamsimplycurious\.com\/api\/auth\/verify\?token=[a-f0-9]{64}\n/)
  })

  it("sends through the EMAIL binding only with MAIL_PROVIDER=cloudflare", async () => {
    const w = await load({ MAIL_PROVIDER: "cloudflare", EMAIL: true, MAIL_FROM: FROM, BREVO_API_KEY: KEY })
    expect((await w.ask("ada@example.com")).status).toBe(200)
    expect(w.sent).toHaveLength(1)
    expect(brevo.calls).toHaveLength(0)
  })

  const failures: Array<[string, () => Promise<Response>, string]> = [
    ["a 401", async () => new Response(JSON.stringify({ message: `Key not found ${KEY}` }), { status: 401 }), "Brevo answered 401"],
    ["a 500", async () => new Response("upstream ada@example.com", { status: 500 }), "Brevo answered 500"],
    ["a network error", async () => Promise.reject(new TypeError(`connect failed ${KEY}`)), "Brevo: network error"]
  ]
  for (const [name, answer, line] of failures) {
    it(`answers ${name} from Brevo with the same "couldn't send", logging only ${JSON.stringify(line)}`, async () => {
      const w = await load(brevoReady)
      brevo = fakeBrevo(answer)
      const res = await w.ask("ada@example.com")
      expect(res.status).toBe(503)
      expect((await res.json() as { message: string }).message)
        .toBe("We couldn't send your sign-in email. Please try again in a few minutes.")
      const output = logged.join("\n")
      expect(output).toContain(line)
      expect(output).not.toMatch(/ada@example\.com|[a-f0-9]{64}|Key not found|upstream|connect failed/i)
    })
  }

  it("serves no test link while Brevo is configured, even on localhost with AUTH_TEST_LINKS", async () => {
    const { default: worker } = await import("./worker.ts")
    const env = {
      DB: makeTestDb(),
      ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
      ...brevoReady,
      APP_ORIGIN: "http://localhost:5173",
      AUTH_TEST_LINKS: "1"
    }
    const res = await worker.fetch(
      new Request("http://localhost:5173/api/auth/request", {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://localhost:5173" },
        body: JSON.stringify({ email: "ada@example.com" })
      }),
      env as never
    )
    expect(await res.json()).toEqual({ sent: true, testLink: null })
    expect(brevo.calls).toHaveLength(1)
  })

  it("never puts BREVO_API_KEY in any response body or log line", async () => {
    const bodies: Array<string> = []
    const settings: Array<Record<string, unknown>> = [
      brevoReady,
      { ...brevoReady, MAIL_FROM: "x@evil.example" },
      { ...brevoReady, MAIL_PROVIDER: "nope" },
      { ...brevoReady, MAIL_PROVIDER: "cloudflare" },
      { ...brevoReady, APP_ORIGIN: "http://iamsimplycurious.com" },
      { ...brevoReady, APP_ORIGIN: "http://localhost:5173", AUTH_TEST_LINKS: "1" }
    ]
    const answers = [
      async () => new Response(null, { status: 201 }),
      async () => new Response(JSON.stringify({ message: `bad key ${KEY}` }), { status: 401 }),
      async () => Promise.reject(new Error(`network ${KEY}`))
    ]
    for (const bindings of settings) {
      for (const answer of answers) {
        vi.resetModules()
        const w = await load(bindings)
        brevo = fakeBrevo(answer)
        bodies.push(await (await w.ask("ada@example.com")).text())
        bodies.push(await w.statusText())
      }
    }
    expect(bodies).toHaveLength(settings.length * answers.length * 2)
    expect(logged.length).toBeGreaterThan(0)
    for (const text of [...bodies, ...logged]) {
      expect(text).not.toContain(KEY)
      expect(text).not.toContain("xkeysib")
    }
  })
})
