// The site menu. Pure data, shared by the header, the mobile menu, the footer
// and the tests. Groups and order follow PORT-PLAN.md, "Look and feel"
// step 2 (Matt, 2026-12-15). Every href is a path the router parses
// (`nav.test.ts` checks it).
import { featureIds, features } from "./featured.ts"

export interface NavLink {
  readonly label: string
  readonly href: string
  // One line under the label, in the Featured panel.
  readonly blurb?: string
}

// A single link in the top row, or a group that opens a panel.
export type NavEntry =
  | { readonly _tag: "Link"; readonly link: NavLink }
  | {
    readonly _tag: "Group"
    readonly id: string
    readonly label: string
    readonly links: ReadonlyArray<NavLink>
    // A link after the list, to the group's index ("All featured pages").
    readonly index?: NavLink
    // The panel is wide, with each link's blurb.
    readonly wide?: boolean
    // Shows the Discord item after the links.
    readonly discord?: boolean
  }

// The Simply Curious Discord server's invite link. Empty until Matt sets the
// server up; while it's empty the menu shows "Discord — opening soon" as
// plain text, not a link.
export const DISCORD_INVITE_URL = ""

export const discordOpen = (url: string = DISCORD_INVITE_URL): boolean => url.trim() !== ""
export const DISCORD_LABEL = "Join our Discord"
export const DISCORD_SOON = "Discord — opening soon"
// Said beside the link once it's live: Discord is a separate service.
export const DISCORD_NOTE = "A separate service, with its own sign-in and privacy terms."

// The Human Design Discovery Engine's coming soon page. Under Featured for
// now (Matt, 2026-12-24: where it goes in the menu is undecided); it isn't
// a featured page, so it isn't in "All featured pages".
export const discoveryEngineLink: NavLink = {
  label: "Human Design Discovery Engine",
  href: "/human-design-discovery-engine",
  blurb: "Coming soon"
}

// Currency Bypass's coming soon page, likewise under Featured for now
// (Matt, 2026-12-24).
export const currencyBypassLink: NavLink = {
  label: "Currency Bypass",
  href: "/currency-bypass",
  blurb: "Coming soon"
}

// Muscle Testing Games' coming soon page, likewise under Featured for now
// (Matt, 2026-12-24).
export const muscleTestingGamesLink: NavLink = {
  label: "Muscle Testing Games",
  href: "/muscle-testing-games",
  blurb: "Coming soon"
}

export const featuredLinks: ReadonlyArray<NavLink> = featureIds.map((id): NavLink => ({
  label: features[id].title,
  href: `/archive/featured/${id}`,
  blurb: features[id].blurb
})).concat(discoveryEngineLink, currencyBypassLink, muscleTestingGamesLink)

export const nav: ReadonlyArray<NavEntry> = [
  { _tag: "Link", link: { label: "About", href: "/about" } },
  {
    _tag: "Group",
    id: "featured",
    label: "Featured",
    links: featuredLinks,
    index: { label: "All featured pages", href: "/archive/featured" },
    wide: true
  },
  {
    _tag: "Group",
    id: "calibrate",
    label: "Calibrate",
    links: [
      { label: "Practice", href: "/practice" },
      { label: "Calibrate", href: "/sessions" },
      { label: "Navigate", href: "/navigate" }
    ]
  },
  {
    _tag: "Group",
    id: "explore",
    label: "Explore",
    links: [
      { label: "Archive", href: "/archive" },
      { label: "Opinion", href: "/archive/opinion" },
      { label: "Common Ground", href: "/common-ground" },
      { label: "Events", href: "/events" }
    ]
  },
  {
    _tag: "Group",
    id: "community",
    label: "Community",
    // Talk with Matt sits here for now (Matt, 2026-12-24); it was a link
    // of its own in the top row.
    links: [{ label: "Threads", href: "/threads" }, { label: "Talk with Matt", href: "/talk-with-matt" }],
    discord: true
  }
]

// The phone and tablet menu lists every link, so Featured's nine pages go
// last, after everything else, with no collapsing (Matt, 2026-12-18: "I kind
// of want to just have it all go to the bottom so that there's no
// collapsing."). The desktop bar keeps the order above: its groups are
// dropdowns, so nothing has to be scrolled past.
export const sheetNav: ReadonlyArray<NavEntry> = [
  ...nav.filter((entry) => !(entry._tag === "Group" && entry.id === "featured")),
  ...nav.filter((entry) => entry._tag === "Group" && entry.id === "featured")
]

// Every link in the menu, in order, a group's index after its links.
export const allLinks: ReadonlyArray<NavLink> = nav.flatMap((entry) =>
  entry._tag === "Link" ? [entry.link] : [...entry.links, ...(entry.index === undefined ? [] : [entry.index])]
)

// The footer's columns: the single top-row links together, then each
// group's main links (Featured by its index, not all nine pages).
export interface FooterGroup {
  readonly label: string
  readonly links: ReadonlyArray<NavLink>
  readonly discord?: boolean
}

export const footerGroups: ReadonlyArray<FooterGroup> = [
  { label: "The project", links: nav.flatMap((entry) => entry._tag === "Link" ? [entry.link] : []) },
  ...nav.flatMap((entry): Array<FooterGroup> =>
    entry._tag === "Link" ? [] : [{
      label: entry.label,
      links: entry.wide === true && entry.index !== undefined ? [entry.index] : entry.links,
      ...(entry.discord === true ? { discord: true } : {})
    }]
  )
]

// Paths that show another link's page: the old custom link opens
// calibration sessions.
const shownAs: Readonly<Record<string, string>> = { "/custom": "/sessions" }

// Which menu link the page at `path` (no search or hash) belongs to: the
// link to that very page (`page`), or else the link whose section holds it
// (`section`: a topic in the archive, a thread in Threads). The longest
// matching href wins, so a featured page is Featured's, not the Archive's.
export interface Current {
  readonly href: string
  readonly kind: "page" | "section"
  // The group holding the link, or null for a top-row link.
  readonly group: string | null
}

export const currentFor = (path: string): Current | null => {
  const here = shownAs[path] ?? path
  let best: NavLink | null = null
  for (const link of allLinks) {
    const matches = here === link.href || here.startsWith(`${link.href}/`)
    if (matches && (best === null || link.href.length > best.href.length)) best = link
  }
  if (best === null) return null
  const found = best
  const entry = nav.find((e) =>
    e._tag === "Link" ? e.link === found : e.links.includes(found) || e.index === found
  )
  return {
    href: found.href,
    kind: here === found.href ? "page" : "section",
    group: entry?._tag === "Group" ? entry.id : null
  }
}

// The value of a link's `aria-current`, or undefined when it isn't current.
export const ariaCurrent = (current: Current | null, href: string): "page" | "true" | undefined =>
  current === null || current.href !== href ? undefined : current.kind === "page" ? "page" : "true"
