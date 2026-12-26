import { afterAll, describe, expect, it, vi } from "vitest"
import { makeHandler } from "./routes.ts"
import { makeTestEnv, type TestEnvOptions } from "./testing.ts"

// `base` is the URL the request arrives on: localhost under `wrangler dev`.
const setup = (options: TestEnvOptions = {}, base = "http://localhost:8787") => {
  const t = makeTestEnv(options)
  const h = makeHandler(t.env)
  afterAll(() => h.dispose())
  // `path` may be a full URL, to arrive under another host.
  const call = (path: string, init?: RequestInit) => {
    const url = new URL(path, base)
    const headers = new Headers(init?.headers)
    if (!headers.has("host")) headers.set("host", url.host)
    return h.handler(new Request(url, { ...init, headers }))
  }
  // A fetch from the site's own pages carries its Origin.
  const json = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    call(path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(t.env.origin === null ? {} : { origin: t.env.origin }), ...headers },
      body: JSON.stringify(body)
    })
  // A form post from the confirm page carries the site's Origin.
  const form = (path: string, body: Record<string, string>, origin: string | null = t.env.origin) =>
    call(path, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", ...(origin === null ? {} : { origin }) },
      body: new URLSearchParams(body).toString(),
      redirect: "manual"
    })
  return { ...t, call, json, form }
}

const tokenOf = (link: string) => new URL(link).searchParams.get("token")!
const cookieOf = (res: Response) => res.headers.get("set-cookie")!.split(";")[0]!

describe("magic-link sign-in", () => {
  const s = setup()

  it("rejects a bad email", async () => {
    expect((await s.json("/api/auth/request", { email: "nope" })).status).toBe(400)
  })

  it("is signed out by default", async () => {
    expect(await (await s.call("/api/auth/me")).json()).toEqual({ email: null, readings: 0 })
  })

  it("signs in once with a link, then the link is spent", async () => {
    const res = await s.json("/api/auth/request", { email: "Ada@Example.com " })
    const body = await res.json() as { sent: boolean; testLink: string }
    expect(body.sent).toBe(false)
    const token = tokenOf(body.testLink)

    // Opening the link only shows a confirm page: it must not sign in.
    const page = await s.call(`/api/auth/verify?token=${token}`)
    expect(page.headers.get("content-type")).toContain("text/html")
    expect(page.headers.get("cache-control")).toBe("no-store")
    expect(page.headers.get("referrer-policy")).toBe("same-origin")
    expect(page.headers.get("content-security-policy")).toBe("frame-ancestors 'none'")
    expect(await page.text()).toContain(token)

    const verified = await s.form("/api/auth/verify", { token })
    expect(verified.status).toBe(303)
    // A new account's first sign-in lands on the welcome step.
    expect(verified.headers.get("location")).toBe("/welcome")
    const setCookie = verified.headers.get("set-cookie")!
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/Secure/i)

    const me = await s.call("/api/auth/me", { headers: { cookie: cookieOf(verified) } })
    expect(await me.json()).toEqual({ email: "ada@example.com", readings: 0 })

    const again = await s.form("/api/auth/verify", { token })
    expect(again.headers.get("location")).toBe("/?sign-in=expired")
    expect(again.headers.get("set-cookie")).toBeNull()
  })

  it("sends a returning member home, and only a new account to the welcome step", async () => {
    const first = await (await s.json("/api/auth/request", { email: "returning@example.com" })).json() as { testLink: string }
    expect((await s.form("/api/auth/verify", { token: tokenOf(first.testLink) })).headers.get("location")).toBe("/welcome")
    const again = await (await s.json("/api/auth/request", { email: "returning@example.com" })).json() as { testLink: string }
    expect((await s.form("/api/auth/verify", { token: tokenOf(again.testLink) })).headers.get("location")).toBe("/?signed-in=1")
  })

  it("signs out", async () => {
    const { testLink } = await (await s.json("/api/auth/request", { email: "bo@example.com" })).json() as { testLink: string }
    const cookie = cookieOf(await s.form("/api/auth/verify", { token: tokenOf(testLink) }))

    const res = await s.json("/api/auth/signout", {}, { cookie })
    expect(res.status).toBe(200)
    expect(res.headers.get("set-cookie")).toMatch(/^sc_session=;.*Max-Age=0/i)
    expect(await (await s.call("/api/auth/me", { headers: { cookie } })).json()).toEqual({ email: null, readings: 0 })
  })

  it("clears the cookie even when the session is stale or missing", async () => {
    for (const headers of [{ cookie: "sc_session=0123abcd" }, {}]) {
      const res = await s.json("/api/auth/signout", {}, headers)
      expect(res.status).toBe(200)
      expect(res.headers.get("set-cookie")).toMatch(/^sc_session=;.*Max-Age=0/i)
    }
  })

  it("refuses a sign-out from another origin", async () => {
    const { testLink } = await (await s.json("/api/auth/request", { email: "cs@example.com" })).json() as { testLink: string }
    const cookie = cookieOf(await s.form("/api/auth/verify", { token: tokenOf(testLink) }))
    const res = await s.json("/api/auth/signout", {}, { cookie, origin: "https://evil.example" })
    expect(res.status).toBe(403)
    expect(await (await s.call("/api/auth/me", { headers: { cookie } })).json()).toEqual({ email: "cs@example.com", readings: 0 })
  })

  it("limits link requests to five an hour", async () => {
    for (let i = 0; i < 5; i++) expect((await s.json("/api/auth/request", { email: "spam@example.com" })).status).toBe(200)
    expect((await s.json("/api/auth/request", { email: "spam@example.com" })).status).toBe(429)
  })

  it("rejects an unknown or garbage token", async () => {
    expect((await s.form("/api/auth/verify", { token: "deadbeef" })).headers.get("location")).toBe("/?sign-in=expired")
  })
})

describe("each link works once", () => {
  const s = setup()
  const newToken = async (email: string) =>
    tokenOf((await (await s.json("/api/auth/request", { email })).json() as { testLink: string }).testLink)

  it("refuses an expired link", async () => {
    const token = await newToken("old@example.com")
    await s.db.prepare("UPDATE login_tokens SET expires_at = ? WHERE email = ?")
      .bind(new Date(Date.now() - 1000).toISOString(), "old@example.com").run()
    const res = await s.form("/api/auth/verify", { token })
    expect(res.headers.get("location")).toBe("/?sign-in=expired")
    expect(res.headers.get("set-cookie")).toBeNull()
  })

  it("signs in only one of three concurrent uses", async () => {
    const token = await newToken("race@example.com")
    const results = await Promise.all([1, 2, 3].map(() => s.form("/api/auth/verify", { token })))
    expect(results.filter((r) => r.headers.get("set-cookie") !== null)).toHaveLength(1)
    expect(results.filter((r) => r.headers.get("location") === "/?sign-in=expired")).toHaveLength(2)
    expect(await s.db.prepare("SELECT COUNT(*) AS n FROM sessions").first()).toEqual({ n: 1 })
  })
})

describe("limits link requests per IP", () => {
  const s = setup()
  const ask = (i: number, ip: string) =>
    s.json("/api/auth/request", { email: `p${i}@example.com` }, { "cf-connecting-ip": ip })

  it("allows twenty an hour from one IP, then refuses that IP only", async () => {
    for (let i = 0; i < 20; i++) expect((await ask(i, "203.0.113.7")).status).toBe(200)
    expect((await ask(20, "203.0.113.7")).status).toBe(429)
    expect((await ask(21, "198.51.100.2")).status).toBe(200)
  })

  it("forgets requests older than an hour, and stores no raw IPs", async () => {
    await s.db.prepare("UPDATE link_requests SET created_at = ?").bind(new Date(Date.now() - 3601_000).toISOString()).run()
    expect((await ask(22, "203.0.113.7")).status).toBe(200)
    expect(await s.db.prepare("SELECT COUNT(*) AS n FROM link_requests").first()).toEqual({ n: 1 })
    expect(await s.db.prepare("SELECT COUNT(*) AS n FROM link_requests WHERE ip_hash LIKE '%203.0%'").first()).toEqual({ n: 0 })
  })
})

describe("verify checks the Origin", () => {
  const s = setup()
  it("refuses a post from another origin or none, and leaves the link usable", async () => {
    const { testLink } = await (await s.json("/api/auth/request", { email: "or@example.com" })).json() as { testLink: string }
    const token = tokenOf(testLink)
    for (const origin of ["https://evil.example", "null", null]) {
      const res = await s.form("/api/auth/verify", { token }, origin)
      expect(res.status).toBe(403)
      expect(res.headers.get("set-cookie")).toBeNull()
    }
    expect((await s.form("/api/auth/verify", { token })).headers.get("location")).toBe("/welcome")
  })
})

describe("test-mode links", () => {
  const ask = async (s: ReturnType<typeof setup>) => {
    const res = await s.json("/api/auth/request", { email: "dee@example.com" })
    return { status: res.status, body: await res.json() as Record<string, unknown> }
  }

  describe("without AUTH_TEST_LINKS", () => {
    const s = setup({ testLinks: false })
    it("refuses and creates no token", async () => {
      const { status, body } = await ask(s)
      expect(status).toBe(503)
      expect(body).not.toHaveProperty("testLink")
      expect(await s.db.prepare("SELECT COUNT(*) AS n FROM login_tokens").first()).toEqual({ n: 0 })
    })
  })

  describe("with AUTH_TEST_LINKS but a public APP_ORIGIN", () => {
    const s = setup({ origin: "https://simplycurious.com" })
    it("refuses", async () => expect((await ask(s)).status).toBe(503))
  })

  describe("with AUTH_TEST_LINKS but no APP_ORIGIN", () => {
    const s = setup({ origin: null })
    it("refuses", async () => expect((await ask(s)).status).toBe(503))
  })

  describe("with AUTH_TEST_LINKS and a localhost origin, reached from outside", () => {
    const s = setup({}, "https://simplycurious.com")
    it("refuses", async () => expect((await ask(s)).status).toBe(503))
  })

  // The request's own URL decides, not a Host header claiming localhost.
  describe("with AUTH_TEST_LINKS and a localhost origin, reached from outside with a localhost Host header", () => {
    const s = setup({}, "https://simplycurious.com")
    it("refuses", async () => {
      for (const host of ["localhost:8787", "127.0.0.1", "[::1]"]) {
        const res = await s.json("/api/auth/request", { email: "di@example.com" }, { host, "x-forwarded-host": host })
        expect(res.status).toBe(503)
        expect(await res.text()).not.toContain("verify")
      }
    })
  })

  describe("with AUTH_TEST_LINKS on localhost", () => {
    const s = setup()
    it("returns the link", async () => {
      const { status, body } = await ask(s)
      expect(status).toBe(200)
      expect(body.sent).toBe(false)
      expect(String(body.testLink)).toMatch(/^http:\/\/localhost:5173\/api\/auth\/verify\?token=[a-f0-9]{64}$/)
    })
  })
})

describe("with a mail binding", () => {
  const s = setup({ mail: true, origin: "https://simplycurious.com" }, "https://simplycurious.com")
  it("emails the link and does not return it", async () => {
    const body = await (await s.json("/api/auth/request", { email: "cy@example.com" })).json()
    expect(body).toEqual({ sent: true, testLink: null })
    expect(s.sent).toHaveLength(1)
    expect(s.sent[0]!.to).toBe("cy@example.com")
    expect(s.sent[0]!.text).toContain("https://simplycurious.com/api/auth/verify?token=")
  })

  it("builds the link from APP_ORIGIN, whatever the Host header says", async () => {
    await s.call("https://evil.example/api/auth/request", {
      method: "POST",
      headers: { "content-type": "application/json", host: "evil.example", "x-forwarded-host": "evil.example" },
      body: JSON.stringify({ email: "eve@example.com" })
    })
    const mail = s.sent.find((m) => m.to === "eve@example.com")!
    expect(mail.text).toContain("https://simplycurious.com/api/auth/verify?token=")
    expect(mail.text).not.toContain("evil.example")
  })
})

describe("with a mail binding but no APP_ORIGIN", () => {
  const s = setup({ mail: true, origin: null }, "https://simplycurious.com")
  it("refuses rather than guess an origin", async () => {
    expect((await s.json("/api/auth/request", { email: "cy@example.com" })).status).toBe(503)
    expect(s.sent).toHaveLength(0)
  })
})

// The answer to a link request never says whether the address has an
// account: a member and a stranger get the same status and body, and asking
// creates no account (only following the link does).
describe("no account enumeration", () => {
  const answer = async (s: ReturnType<typeof setup>, email: string) => {
    const res = await s.json("/api/auth/request", { email })
    const body = await res.json() as Record<string, unknown>
    return { status: res.status, keys: Object.keys(body).sort(), sent: body.sent, link: body.testLink === null ? null : typeof body.testLink }
  }

  describe("with a mail binding", () => {
    const s = setup({ mail: true, origin: "https://simplycurious.com" }, "https://simplycurious.com")
    it("answers a member and a stranger alike, and creates no account", async () => {
      await s.db.prepare("INSERT INTO users (id, email, created_at) VALUES ('u1', 'member@example.com', '')").run()
      const member = await answer(s, "member@example.com")
      const stranger = await answer(s, "stranger@example.com")
      expect(member).toEqual({ status: 200, keys: ["sent", "testLink"], sent: true, link: null })
      expect(stranger).toEqual(member)
      expect(s.sent.map((m) => m.to)).toEqual(["member@example.com", "stranger@example.com"])
      expect(s.sent[0]!.text.replace(/token=[a-f0-9]+/, "")).toBe(s.sent[1]!.text.replace(/token=[a-f0-9]+/, ""))
      expect(await s.db.prepare("SELECT COUNT(*) AS n FROM users").first()).toEqual({ n: 1 })
    })
  })

  describe("in development", () => {
    const s = setup()
    it("answers a member and a stranger alike, and creates no account", async () => {
      await s.db.prepare("INSERT INTO users (id, email, created_at) VALUES ('u1', 'member@example.com', '')").run()
      const member = await answer(s, "member@example.com")
      expect(member).toEqual({ status: 200, keys: ["sent", "testLink"], sent: false, link: "string" })
      expect(await answer(s, "stranger@example.com")).toEqual(member)
      expect(await s.db.prepare("SELECT COUNT(*) AS n FROM users").first()).toEqual({ n: 1 })
    })
  })
})

describe("with a mail binding on localhost and AUTH_TEST_LINKS on", () => {
  const s = setup({ mail: true })
  it("emails the link and never returns it", async () => {
    expect(await (await s.json("/api/auth/request", { email: "lo@example.com" })).json()).toEqual({ sent: true, testLink: null })
    expect(s.sent).toHaveLength(1)
  })
})

describe("without a mail binding in production", () => {
  const s = setup({ testLinks: false, origin: "https://simplycurious.com" }, "https://simplycurious.com")
  it("says email sign-in isn't available yet, returns no link and stores nothing", async () => {
    const res = await s.json("/api/auth/request", { email: "pat@example.com" })
    expect(res.status).toBe(503)
    const body = await res.json() as Record<string, unknown>
    expect(body.message).toBe("Email sign-in isn't available yet.")
    expect(JSON.stringify(body)).not.toContain("verify")
    expect(await s.db.prepare("SELECT COUNT(*) AS n FROM login_tokens").first()).toEqual({ n: 0 })
  })
})

describe("when the email fails to send", () => {
  const s = setup({ mail: "fails", origin: "https://simplycurious.com" }, "https://simplycurious.com")
  it("says so, leaves no usable link, and logs neither the address nor the token", async () => {
    const logged: Array<string> = []
    const spies = (["log", "error", "warn", "info", "debug"] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation((...args: Array<unknown>) => void logged.push(args.map(String).join(" ")))
    )
    try {
      const res = await s.json("/api/auth/request", { email: "Fay@Example.com" })
      expect(res.status).toBe(503)
      const body = await res.json() as Record<string, unknown>
      expect(body.message).toBe("We couldn't send your sign-in email. Please try again in a few minutes.")
      expect(JSON.stringify(body)).not.toMatch(/verify|fay@/i)
      expect(await s.db.prepare("SELECT COUNT(*) AS n FROM login_tokens").first()).toEqual({ n: 0 })
      const output = logged.join("\n")
      expect(output).toContain("Sign-in email failed to send")
      expect(output).toContain("[redacted]")
      expect(output).not.toMatch(/fay@example\.com/i)
      expect(output).not.toMatch(/[a-f0-9]{64}/)
    } finally {
      for (const spy of spies) spy.mockRestore()
    }
  })
})

// The address goes into the email's To field: nothing that a mail service
// could read as another recipient or a new header line gets that far.
describe("address validation", () => {
  const s = setup({ mail: true, origin: "https://simplycurious.com" }, "https://simplycurious.com")
  it("refuses header-breaking and malformed addresses, and sends nothing", async () => {
    for (
      const email of [
        "a\r\nbcc: x@evil.example@example.com",
        "a@example.com\r\nBcc: x@evil.example",
        "a\u0000b@example.com",
        "a\u0001@example.com",
        "a b@example.com",
        "Eve <eve@example.com>",
        "a@example.com, b@evil.example",
        "a,b@example.com",
        "a;b@example.com",
        "\"a b\"@example.com",
        "a(b)@example.com",
        "a@b@example.com",
        ".a@example.com",
        "a.@example.com",
        "a..b@example.com",
        "a@example",
        "a@-example.com",
        "a@example-.com",
        "a@exa_mple.com",
        "a@example..com",
        "a@example.c0m",
        "a@[127.0.0.1]",
        "ä@example.com",
        "a@exämple.com",
        `${"a".repeat(65)}@example.com`,
        `a@${"b".repeat(250)}.com`
      ]
    ) {
      const res = await s.json("/api/auth/request", { email })
      expect([email, res.status]).toEqual([email, 400])
    }
    expect(s.sent).toHaveLength(0)
    expect(await s.db.prepare("SELECT COUNT(*) AS n FROM login_tokens").first()).toEqual({ n: 0 })
  })

  it("accepts ordinary addresses", async () => {
    for (const email of ["a.b+tag@example.co.uk", "o'neil@example.com", "x_y-z@sub.example.xn--p1ai", " Ann@Example.COM "]) {
      expect([email, (await s.json("/api/auth/request", { email })).status]).toEqual([email, 200])
    }
    expect(s.sent.map((m) => m.to)).toEqual(["a.b+tag@example.co.uk", "o'neil@example.com", "x_y-z@sub.example.xn--p1ai", "ann@example.com"])
  })
})

// The menu asks whether sign-in works before offering the form. The answer
// follows the same rule as a link request, and says nothing else.
describe("sign-in status", () => {
  const status = async (s: ReturnType<typeof setup>) => {
    const res = await s.call("/api/auth/status")
    return { code: res.status, body: await res.json() as Record<string, unknown> }
  }

  describe("without a mail binding in production", () => {
    const s = setup({ testLinks: false, origin: "https://simplycurious.com" }, "https://simplycurious.com")
    it("says sign-in isn't available", async () => expect(await status(s)).toEqual({ code: 200, body: { available: false } }))
  })

  describe("with a mail binding", () => {
    const s = setup({ mail: true, origin: "https://simplycurious.com" }, "https://simplycurious.com")
    it("says sign-in is available", async () => expect(await status(s)).toEqual({ code: 200, body: { available: true } }))
  })

  describe("with a mail binding but no APP_ORIGIN", () => {
    const s = setup({ mail: true, origin: null }, "https://simplycurious.com")
    it("says sign-in isn't available", async () => expect((await status(s)).body).toEqual({ available: false }))
  })

  describe("with AUTH_TEST_LINKS on localhost", () => {
    const s = setup()
    it("says sign-in is available, for the test links", async () => expect((await status(s)).body).toEqual({ available: true }))
  })

  describe("with AUTH_TEST_LINKS, reached from outside with a localhost Host header", () => {
    const s = setup({}, "https://simplycurious.com")
    it("says sign-in isn't available", async () => {
      const res = await s.call("/api/auth/status", { headers: { host: "localhost:8787" } })
      expect(await res.json()).toEqual({ available: false })
    })
  })

  describe("without AUTH_TEST_LINKS on localhost", () => {
    const s = setup({ testLinks: false })
    it("says sign-in isn't available", async () => expect((await status(s)).body).toEqual({ available: false }))
  })
})
