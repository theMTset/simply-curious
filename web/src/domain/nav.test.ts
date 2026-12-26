import { Option } from "effect"
import { describe, expect, it } from "vitest"
import { AppRoute } from "../routes.ts"
import { allLinks, ariaCurrent, currentFor, discordOpen, footerGroups, nav, sheetNav } from "./nav.ts"

const tagOf = (href: string) => Option.getOrUndefined(AppRoute.parse(href))?._tag

describe("the site menu", () => {
  it("gives the footer each group's main links, Featured by its index", () => {
    expect(footerGroups.map((group) => [group.label, group.links.map((link) => link.href)])).toEqual([
      ["The project", ["/about"]],
      ["Featured", ["/archive/featured"]],
      ["Calibrate", ["/practice", "/sessions", "/navigate"]],
      ["Explore", ["/archive", "/archive/opinion", "/common-ground", "/events"]],
      ["Community", ["/threads", "/talk-with-matt"]]
    ])
    expect(footerGroups.filter((group) => group.discord === true).map((group) => group.label)).toEqual(["Community"])
  })

  it("has About first, then the four groups (Talk with Matt is in Community)", () => {
    expect(nav.map((entry) => entry._tag === "Link" ? entry.link.label : entry.label)).toEqual([
      "About",
      "Featured",
      "Calibrate",
      "Explore",
      "Community"
    ])
  })

  it("lists the nine featured pages in order, the coming soon pages, then the index", () => {
    const featured = nav.find((e) => e._tag === "Group" && e.id === "featured")
    if (featured?._tag !== "Group") throw new Error("no Featured group")
    expect(featured.links.map((l) => l.label)).toEqual([
      "Muscle Testing",
      "David R. Hawkins",
      "Human Design",
      "Astrology",
      "Kabbalah",
      "Chakra System",
      "Sacred Geometry",
      "I Ching",
      "Möbius",
      "Human Design Discovery Engine",
      "Currency Bypass",
      "Muscle Testing Games"
    ])
    expect(featured.links.every((l) => (l.blurb ?? "").length > 0 && (l.blurb ?? "").length <= 70)).toBe(true)
    // Matt (2026-12-24): the coming soon pages say just that in the menu.
    expect(featured.links.slice(-3).map((l) => l.blurb)).toEqual(["Coming soon", "Coming soon", "Coming soon"])
    expect(featured.index).toEqual({ label: "All featured pages", href: "/archive/featured" })
  })

  it("groups Calibrate, Explore and Community as planned", () => {
    const labels = (id: string) => {
      const group = nav.find((e) => e._tag === "Group" && e.id === id)
      return group?._tag === "Group" ? group.links.map((l) => `${l.label} ${l.href}`) : []
    }
    expect(labels("calibrate")).toEqual(["Practice /practice", "Calibrate /sessions", "Navigate /navigate"])
    expect(labels("explore")).toEqual(["Archive /archive", "Opinion /archive/opinion", "Common Ground /common-ground", "Events /events"])
    expect(labels("community")).toEqual(["Threads /threads", "Talk with Matt /talk-with-matt"])
  })

  it("links only to pages the router knows, never an old address that redirects", () => {
    for (const link of allLinks) {
      expect(tagOf(link.href), link.href).not.toBe("NotFound")
      expect(["IChing", "Mobius", "Conversations", "Custom"]).not.toContain(tagOf(link.href))
    }
    expect(tagOf("/archive/featured/i-ching")).toBe("ArchiveFeature")
    expect(tagOf("/talk-with-matt")).toBe("TalkWithMatt")
  })

  it("shows Discord as a link only once the invite is set", () => {
    expect(discordOpen("")).toBe(false)
    expect(discordOpen("  ")).toBe(false)
    expect(discordOpen("https://discord.gg/example")).toBe(true)
    expect(discordOpen()).toBe(false)
  })
})

describe("the current menu item", () => {
  it("marks the page itself", () => {
    expect(currentFor("/threads")).toEqual({ href: "/threads", kind: "page", group: "community" })
    expect(currentFor("/about")).toEqual({ href: "/about", kind: "page", group: null })
    expect(currentFor("/talk-with-matt")).toEqual({ href: "/talk-with-matt", kind: "page", group: "community" })
    expect(currentFor("/navigate")).toEqual({ href: "/navigate", kind: "page", group: "calibrate" })
    expect(currentFor("/archive/featured")).toEqual({ href: "/archive/featured", kind: "page", group: "featured" })
    expect(currentFor("/archive/featured/i-ching")).toMatchObject({ kind: "page", group: "featured" })
  })

  it("marks the section of a page inside it, the longest match winning", () => {
    expect(currentFor("/threads/abc")).toEqual({ href: "/threads", kind: "section", group: "community" })
    expect(currentFor("/archive/page/awe")).toEqual({ href: "/archive", kind: "section", group: "explore" })
    expect(currentFor("/archive/featured/unknown")).toEqual({ href: "/archive/featured", kind: "section", group: "featured" })
    expect(currentFor("/events/new")).toMatchObject({ href: "/events", group: "explore" })
    expect(currentFor("/common-ground/read/gather")).toMatchObject({ href: "/common-ground", kind: "section" })
  })

  it("reads the old custom link as calibration sessions, and nothing for pages outside the menu", () => {
    expect(currentFor("/custom")).toEqual({ href: "/sessions", kind: "page", group: "calibrate" })
    expect(currentFor("/")).toBeNull()
    expect(currentFor("/dashboard")).toBeNull()
    expect(currentFor("/threadsx")).toBeNull()
  })

  it("gives aria-current only to the current link", () => {
    const current = currentFor("/threads/abc")
    expect(ariaCurrent(current, "/threads")).toBe("true")
    expect(ariaCurrent(current, "/events")).toBeUndefined()
    expect(ariaCurrent(currentFor("/threads"), "/threads")).toBe("page")
    expect(ariaCurrent(null, "/threads")).toBeUndefined()
  })

  it("puts Featured last in the phone menu, keeping everything else in order", () => {
    const ids = (entries: typeof nav) => entries.map((e) => e._tag === "Link" ? e.link.href : e.id)
    expect(ids(sheetNav).at(-1)).toBe("featured")
    expect(ids(sheetNav).slice(0, -1)).toEqual(ids(nav).filter((id) => id !== "featured"))
    expect(sheetNav).toHaveLength(nav.length)
  })
})
