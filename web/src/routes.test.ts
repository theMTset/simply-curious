import { Option } from "effect"
import { describe, expect, it } from "vitest"
import { legacyHashToPath } from "./domain/legacyRoutes.ts"
import { AppRoute } from "./routes.ts"
import { isFeatureId } from "./domain/featured.ts"
import { categories, findTopic } from "./server/catalog/catalog.ts"
import indexSeed from "./server/catalog/seed/article-index.json" with { type: "json" }

const tagOf = (url: string) => Option.getOrUndefined(AppRoute.parse(url))?._tag

describe("archive routes", () => {
  it("reads featured and topic paths before a category", () => {
    expect(tagOf("/archive")).toBe("Archive")
    expect(tagOf("/archive/featured")).toBe("ArchiveFeatured")
    expect(tagOf("/archive/featured/hawkins")).toBe("ArchiveFeature")
    expect(tagOf("/archive/page/awe")).toBe("ArchiveTopic")
    expect(tagOf("/archive/inner-world")).toBe("ArchiveCategory")
    expect(tagOf("/archive/inner-world/emotions")).toBe("ArchiveSubcategory")
    expect(tagOf("/archive/inner-world/emotions/extra")).toBe("NotFound")
  })

  it("keeps the search and the page in the URL, and leaves page 1 out", () => {
    const route = Option.getOrThrow(AppRoute.parse("/archive/inner-world?q=awe&page=2"))
    expect(route).toMatchObject({ _tag: "ArchiveCategory", search: { q: "awe", page: 2 } })
    expect(AppRoute.print({ ...route, search: { q: "awe", page: 1 } } as typeof route)).toBe("/archive/inner-world?q=awe")
    expect(Option.getOrThrow(AppRoute.parse("/archive?page=0")).search).toEqual({ page: 1 })
  })
})

describe("old archive links", () => {
  it("turn the old site's archive hashes into paths", () => {
    expect(legacyHashToPath("#/archive/page/eb87fb92-b21c-46a8-910c-0171e7edd66a")).toBe(
      "/archive/page/eb87fb92-b21c-46a8-910c-0171e7edd66a"
    )
    expect(legacyHashToPath("#/archive/featured/human-design")).toBe("/archive/featured/human-design")
    expect(legacyHashToPath("#/archive/inner-world/emotions")).toBe("/archive/inner-world/emotions")
    expect(legacyHashToPath("#/archive/featured")).toBe("/archive/featured")
  })

  it("open a real page for every link inside the articles", () => {
    const opens = (hash: string) => {
      const route = Option.getOrUndefined(AppRoute.parse(legacyHashToPath(hash) ?? ""))
      switch (route?._tag) {
        case "ArchiveTopic":
          return findTopic(route.params.id) !== undefined
        case "ArchiveFeature":
          return isFeatureId(route.params.feature)
        case "ArchiveCategory":
          return categories.some((c) => c.slug === route.params.category)
        case "ArchiveSubcategory":
          return categories.some((c) =>
            c.slug === route.params.category && c.subcategories.some((s) => s.slug === route.params.subcategory)
          )
        case undefined:
        case "NotFound":
          return false
        default:
          return true
      }
    }
    const notFound = indexSeed.internalLinks.filter((hash) => !opens(hash))
    expect(indexSeed.internalLinks.length).toBeGreaterThan(100)
    expect(notFound).toEqual([])
  })
})

describe("geometry links", () => {
  const openedBy = (hash: string) => Option.getOrUndefined(AppRoute.parse(legacyHashToPath(hash) ?? ""))

  it("open the I Ching featured page from the old site's hashes, and keep Sacred Geometry's", () => {
    for (const hash of ["#/i-ching", "#/iching"]) {
      expect(openedBy(hash)).toMatchObject({ _tag: "ArchiveFeature", params: { feature: "i-ching" } })
    }
    expect(openedBy("#/archive/featured/sacred-geometry")).toMatchObject({
      _tag: "ArchiveFeature",
      params: { feature: "sacred-geometry" }
    })
  })

  it("keep /i-ching, /mobius and /conversations as routes App redirects, and hash links go straight there", () => {
    expect(tagOf("/i-ching")).toBe("IChing")
    expect(tagOf("/human-design-discovery-engine")).toBe("DiscoveryEngine")
    expect(tagOf("/currency-bypass")).toBe("CurrencyBypass")
    expect(tagOf("/future-ideas")).toBe("FutureIdeas")
    expect(tagOf("/donate")).toBe("Donate")
    expect(tagOf("/practice/start")).toBe("PracticeStart")
    expect(tagOf("/practice/guide")).toBe("PracticeGuide")
    expect(tagOf("/muscle-testing-games")).toBe("MuscleTestingGames")
    expect(tagOf("/mobius")).toBe("Mobius")
    expect(tagOf("/conversations")).toBe("Conversations")
    expect(openedBy("#/mobius")).toMatchObject({ _tag: "ArchiveFeature", params: { feature: "mobius" } })
    expect(openedBy("#/conversations")?._tag).toBe("TalkWithMatt")
  })

  it("read /mobius-animation as its own route, the rings straight in full screen", () => {
    expect(tagOf("/mobius-animation")).toBe("MobiusAnimation")
    expect(AppRoute.MobiusAnimation.href()).toBe("/mobius-animation")
    expect(tagOf("/mobius")).toBe("Mobius")
  })
})

describe("phase 5 routes", () => {
  it("reads threads, a thread, and the threads search", () => {
    expect(tagOf("/threads")).toBe("Threads")
    expect(tagOf("/threads/abc123")).toBe("ThreadDetail")
    expect(Option.getOrThrow(AppRoute.parse("/threads?topic=practice&about=awe")).search).toEqual({ topic: "practice", about: "awe", page: 1 })
    expect(AppRoute.Threads.href({ search: { about: "awe", page: 1 } })).toBe("/threads?about=awe")
    expect(legacyHashToPath("#/threads/abc123")).toBe("/threads/abc123")
  })

  it("reads events, an event, and the events filters", () => {
    expect(tagOf("/events")).toBe("Events")
    expect(tagOf("/events/walk")).toBe("EventDetail")
    expect(tagOf("/events/new")).toBe("EventNew")
    expect(tagOf("/events/walk/edit")).toBe("EventEdit")
    expect(Option.getOrThrow(AppRoute.parse("/events?type=Meetup&virtual=1")).search).toEqual({ type: "Meetup", virtual: "1" })
    expect(Option.getOrThrow(AppRoute.parse("/events?virtual=yes")).search).not.toHaveProperty("virtual")
    expect(legacyHashToPath("#/events/walk")).toBe("/events/walk")
  })

  it("reads Common Ground's sections, ways to join and questions", () => {
    expect(tagOf("/common-ground")).toBe("CommonGround")
    expect(tagOf("/common-ground/read/gather")).toBe("CommonGroundRead")
    expect(tagOf("/common-ground/join")).toBe("CommonGroundJoin")
    expect(tagOf("/common-ground/join/skill")).toBe("CommonGroundJoinChoice")
    expect(tagOf("/common-ground/project/place")).toBe("CommonGroundProject")
    expect(tagOf("/editor")).toBe("Editor")
    expect(tagOf("/editor/awe")).toBe("EditorArticle")
    expect(legacyHashToPath("#/editor/awe")).toBe("/editor/awe")
    for (const path of ["common-ground/read/gather", "common-ground/join", "common-ground/join/skill", "common-ground/project/place"]) {
      expect(legacyHashToPath(`#/${path}`)).toBe(`/${path}`)
    }
  })
})
