// The site header: the ring mark and wordmark, the menu, the theme toggle and
// the account. The theme toggle stays in the row at every width (theme,
// account, then the menu button), so the sheet has no theme row. One row at every width, sticky, with a surface and a border
// once the page scrolls. The menu's data is `domain/nav.ts`.
//
// Wide screens show the menu's groups as dropdowns, disclosure style (a
// button with `aria-expanded` and `aria-controls`, and a panel of plain
// links). A press opens one, and so does the mouse resting on a group for
// HOVER_OPEN_MS; one the mouse opened closes once it has been away for
// HOVER_CLOSE_MS. Escape closes it (focus returns to its button), and so do
// a press outside the menu, focus leaving the menu, and a new page. The
// arrow keys move along the top row; Down or Up on a group opens it and
// moves in; Up, Down, Home and End move within an open panel.
//
// Below the breakpoint (MENU_BREAKPOINT) a 44px button whose three lines
// turn into an X opens the menu as a full-width sheet over the page. While
// it's open App makes the rest of the page inert (so focus stays in the
// header and the sheet), the page doesn't scroll, and Escape or the X closes
// it, with focus back on the button. Widening the window past the breakpoint
// closes it.
//
// Built from plain handlers rather than the kit's NavigationMenu, so every
// one of these behaviours runs, and is tested, in a Play.
import "./SiteHeader.css"
import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html"
import { ThemeToggle } from "#components/ThemeToggle"
import {
  ariaCurrent,
  type Current,
  currentFor,
  DISCORD_INVITE_URL,
  DISCORD_LABEL,
  DISCORD_NOTE,
  DISCORD_SOON,
  discordOpen,
  nav,
  type NavEntry,
  sheetNav,
  type NavLink
} from "#domain/nav"
import { AccountMenu } from "#session/components/AccountMenu"

type Group = Extract<NavEntry, { _tag: "Group" }>

// How far the page scrolls before the header takes its surface.
export const SCROLLED_AT = 4
// Hover intent: the pause before a group opens under the mouse, and before
// one the mouse opened closes once it has left.
export const HOVER_OPEN_MS = 120
export const HOVER_CLOSE_MS = 220

// Wider than this, the menu row shows; at or below it, the menu button.
export const MENU_BREAKPOINT = 1040
export const SHEET_ID = "site-menu"

const OpenedBy = Schema.Literals(["press", "hover", "keys"])

export const SiteHeaderMessage = UiSchema.TaggedEnum({
  ClickedGroup: { id: Schema.String },
  PressedGroupKey: { id: Schema.String, key: Schema.String },
  PressedPanelKey: { id: Schema.String, index: Schema.Number, key: Schema.String },
  PressedTopKey: { index: Schema.Number, key: Schema.String },
  EnteredGroup: { id: Schema.String },
  LeftGroup: {},
  CompletedHoverWait: { tick: Schema.Number },
  EnteredNav: {},
  LeftNav: {},
  ReleasedPointerOutside: {},
  MovedFocusOutOfNav: {},
  PressedEscape: {},
  // A link in the header, a panel or the sheet; `href` is where it goes.
  // `inMenu`: the link sits in the panel or sheet it closes, so focus has to
  // go back to that menu's button.
  ClickedLink: { href: Schema.String, inMenu: Schema.Boolean },
  ChangedPath: {},
  ScrolledPage: { scrolled: Schema.Boolean },
  ClickedMenuButton: {},
  WidenedPastBreakpoint: {},
  CompletedFocus: {}
})
type SiteHeaderMessage = typeof SiteHeaderMessage.Type

// Tells App when the mobile menu opens or closes, so it can make the rest of
// the page inert.
export const SiteHeaderEvents = UiSchema.TaggedEnum({
  ChangedSheet: { open: Schema.Boolean }
})

// Refs for moving focus: the top row's buttons and links, and panel links.
const TopButton = Html.ref("SiteHeader.topButton", "button")
const TopLink = Html.ref("SiteHeader.topLink", "a")
const PanelLink = Html.ref("SiteHeader.panelLink", "a")
const MenuButton = Html.ref("SiteHeader.menuButton", "button")

const focused = () => SiteHeaderMessage.CompletedFocus()
const focusTop = (index: number) => {
  const entry = nav[index]!
  return entry._tag === "Group"
    ? HtmlCommand.focus(TopButton.at(entry.id), focused)
    : HtmlCommand.focus(TopLink.at(entry.link.href), focused)
}
const groupOf = (id: string): Group | undefined => {
  const entry = nav.find((e) => e._tag === "Group" && e.id === id)
  return entry?._tag === "Group" ? entry : undefined
}
export const panelLinks = (group: Group): ReadonlyArray<NavLink> => [
  ...group.links,
  ...(group.index === undefined ? [] : [group.index])
]
// Focus a panel's link by position, kept within the list.
const focusPanelLink = (id: string, index: number) => {
  const group = groupOf(id)
  const links = group === undefined ? [] : panelLinks(group)
  const link = links[Math.max(0, Math.min(index, links.length - 1))]
  return link === undefined ? [] : [HtmlCommand.focus(PanelLink.at(link.href), focused)]
}

const WaitForHover = Command.make(
  "nav/WaitForHover",
  { args: { tick: Schema.Number, ms: Schema.Number } },
  ({ tick, ms }) => Effect.sleep(ms).pipe(Effect.as(SiteHeaderMessage.CompletedHoverWait({ tick })))
)

const panelKeys = new Set(["ArrowDown", "ArrowUp", "Home", "End"])
const topKeys = new Set(["ArrowRight", "ArrowLeft", "Home", "End"])

export const SiteHeader = Html.component({
  name: "SiteHeader",
  // The path of the page shown (no search or hash), for the current item.
  props: Schema.Struct({ path: Schema.String }),
  model: Schema.Struct({
    // The open dropdown's group id, and what opened it.
    open: Schema.NullOr(Schema.String),
    openedBy: OpenedBy,
    // The group under the mouse, and a counter that retires stale waits.
    hovered: Schema.NullOr(Schema.String),
    tick: Schema.Number,
    // Whether the pointer is over the menu, so a press elsewhere closes it.
    pointerIn: Schema.Boolean,
    scrolled: Schema.Boolean,
    // The mobile menu sheet.
    sheet: Schema.Boolean
  }),
  message: SiteHeaderMessage,
  events: SiteHeaderEvents
}).make({
  init: () => ({ open: null, openedBy: "press", hovered: null, tick: 0, pointerIn: false, scrolled: false, sheet: false }),
  // A new page closes any open menu.
  onPropsChange: (props, previous) => props.path === previous.path ? undefined : SiteHeaderMessage.ChangedPath(),
  update: ($, message) => {
    const close = () => $.evolve({ open: null, hovered: null, tick: (t) => t + 1 })
    const closeSheet = () => $.evolve({ sheet: false }).emit(SiteHeaderEvents.ChangedSheet({ open: false }))
    return SiteHeaderMessage.match(message, {
      // A press toggles the group, but a press just after the mouse opened
      // it keeps it open: the visitor meant to open it.
      ClickedGroup: ({ id }) =>
        $.model.open === id && $.model.openedBy !== "hover"
          ? close()
          : $.evolve({ open: id, openedBy: "press", tick: (t) => t + 1 }),
      PressedGroupKey: ({ id, key }) =>
        $.evolve({ open: id, openedBy: "keys", tick: (t) => t + 1 }).run(
          ...focusPanelLink(id, key === "ArrowUp" ? Number.MAX_SAFE_INTEGER : 0)
        ),
      PressedPanelKey: ({ id, index, key }) => {
        const group = groupOf(id)
        if (group === undefined) return $.model
        // Up from the first link goes back to the group's button.
        if (key === "ArrowUp" && index === 0) return $.run(HtmlCommand.focus(TopButton.at(id), focused))
        const last = panelLinks(group).length - 1
        const to = key === "ArrowDown" ? index + 1 : key === "ArrowUp" ? index - 1 : key === "Home" ? 0 : last
        return $.run(...focusPanelLink(id, to))
      },
      PressedTopKey: ({ index, key }) => {
        const last = nav.length - 1
        const to = key === "ArrowRight"
          ? Math.min(index + 1, last)
          : key === "ArrowLeft"
          ? Math.max(index - 1, 0)
          : key === "Home"
          ? 0
          : last
        return to === index ? $.model : $.run(focusTop(to))
      },
      // With a panel open, moving onto another group switches at once;
      // otherwise the mouse rests a moment first.
      EnteredGroup: ({ id }) => {
        const tick = $.model.tick + 1
        if ($.model.open === id) return $.evolve({ hovered: id, tick })
        return $.model.open !== null
          ? $.evolve({ open: id, openedBy: "hover", hovered: id, tick })
          : $.evolve({ hovered: id, tick }).run(WaitForHover.make({ tick, ms: HOVER_OPEN_MS }))
      },
      LeftGroup: () => {
        const tick = $.model.tick + 1
        const hoverOpened = $.model.open !== null && $.model.openedBy === "hover"
        return $.evolve({ hovered: null, tick }).run(
          ...(hoverOpened ? [WaitForHover.make({ tick, ms: HOVER_CLOSE_MS })] : [])
        )
      },
      CompletedHoverWait: ({ tick }) =>
        tick !== $.model.tick
          ? $.model
          : $.model.hovered !== null
          ? $.evolve({ open: $.model.hovered, openedBy: "hover" })
          : $.model.openedBy === "hover"
          ? close()
          : $.model,
      EnteredNav: () => $.evolve({ pointerIn: true }),
      LeftNav: () => $.evolve({ pointerIn: false }),
      ReleasedPointerOutside: () => $.model.open === null || $.model.pointerIn ? $.model : close(),
      // Focus leaving by the keyboard; a press inside the menu that drops
      // focus to the page doesn't close it.
      MovedFocusOutOfNav: () => $.model.open === null || $.model.pointerIn ? $.model : close(),
      PressedEscape: () => {
        if ($.model.sheet) return closeSheet().run(HtmlCommand.focus(MenuButton, focused))
        const open = $.model.open
        return open === null ? $.model : close().run(HtmlCommand.focus(TopButton.at(open), focused))
      },
      // Following a link closes the dropdown or the sheet at once, so a
      // link to the page already shown (no new page, no ChangedPath) closes
      // it too, with focus back on the button that opened it. On a new page
      // the router moves focus.
      ClickedLink: ({ href, inMenu }) => {
        const samePage = inMenu && href === $.props.path
        if ($.model.sheet) {
          return samePage ? closeSheet().run(HtmlCommand.focus(MenuButton, focused)) : closeSheet()
        }
        const open = $.model.open
        if (open === null) return $.model
        return samePage ? close().run(HtmlCommand.focus(TopButton.at(open), focused)) : close()
      },
      // A new page closes the dropdown and the sheet. The router moves focus
      // to the new page.
      ChangedPath: () =>
        $.model.sheet
          ? $.evolve({ open: null, hovered: null, tick: (t) => t + 1, sheet: false })
            .emit(SiteHeaderEvents.ChangedSheet({ open: false }))
          : close(),
      ClickedMenuButton: () =>
        $.model.sheet
          ? closeSheet()
          : $.evolve({ sheet: true, open: null }).emit(SiteHeaderEvents.ChangedSheet({ open: true })),
      WidenedPastBreakpoint: () => $.model.sheet ? closeSheet() : $.model,
      ScrolledPage: ({ scrolled }) => $.evolve({ scrolled }),
      CompletedFocus: () => $.model
    })
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.onWindow("scroll", ({ top }) =>
      (top > SCROLLED_AT) === model.scrolled ? undefined : SiteHeaderMessage.ScrolledPage({ scrolled: top > SCROLLED_AT })),
    // Escape closes an open panel or the sheet, wherever focus is.
    HtmlSubscription.keySequences(
      model.open === null && !model.sheet
        ? []
        : [{ key: "Escape", message: SiteHeaderMessage.PressedEscape(), whileTyping: true }]
    ),
    ...(model.sheet
      ? [HtmlSubscription.onMediaQuery(`(min-width: ${MENU_BREAKPOINT + 1}px)`, (wide) =>
        wide ? SiteHeaderMessage.WidenedPastBreakpoint() : undefined)]
      : []),
    // A press that ends outside the menu closes it. Pointer events, so a
    // tap on a touch screen counts too.
    ...(model.open === null
      ? []
      : [HtmlSubscription.onDocument("pointerup", () => model.pointerIn ? undefined : SiteHeaderMessage.ReleasedPointerOutside())])
  ],
  view: (h, model) => {
    const current = currentFor(h.props.path)
    return h.header.class("site-header")
      .attr("data-scrolled", model.scrolled ? "" : undefined)
      .attr("data-menu-open", model.sheet ? "" : undefined)
      .children(
        h.div.class("site-header-inner").children(
          Brand(h).on("click", SiteHeaderMessage.ClickedLink({ href: "/", inMenu: false })),
          DesktopNav(h, model.open, current),
          h.div.class("header-tools").children(
            ThemeToggle(h, { key: "theme" }),
            AccountMenu(h, { key: "account", props: { path: h.props.path } }),
            MenuToggle(h, model.sheet)
          )
        ),
        model.sheet && Sheet(h, current)
      )
  }
})

// The ring mark is Matt's own drawing, painted in the mark colour through a
// CSS mask (`public/logo/sc-logo-mark-thick.svg`), as on the live site.
export const Brand = <M>(h: Html.H<M>) =>
  h.a.class("brand").attr("href", "/").children(
    h.span.class("brand-mark").attr("aria-hidden", "true"),
    h.span.class("brand-word").children("Simply Curious")
  )

const Chevron = <M>(h: Html.H<M>) =>
  h.svg.class("nav-chevron").attrs({
    viewBox: "0 0 10 6",
    width: "10",
    height: "6",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.5",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true"
  }).children(h.path.attr("d", "M1 1l4 4 4-4"))

// "Join our Discord" once the invite is set, else plain text saying it opens
// soon. Shared with the mobile menu.
export const DiscordItem = <M>(h: Html.H<M>, className: string) =>
  discordOpen(DISCORD_INVITE_URL)
    ? h.a.class(className).attrs({ href: DISCORD_INVITE_URL, target: "_blank", rel: "noopener noreferrer" }).children(
      h.span.class("nav-panel-label").children(DISCORD_LABEL),
      h.span.class("nav-panel-blurb").children(DISCORD_NOTE),
      h.span.class("visually-hidden").children(" (opens in a new tab)")
    )
    : h.span.class(`${className} is-soon`).children(DISCORD_SOON)

const panelId = (id: string) => `nav-panel-${id}`
const byMouse = (pointerType: string) => pointerType === "mouse" || pointerType === "pen"

const DesktopNav = (h: Html.H<SiteHeaderMessage>, open: string | null, current: Current | null) =>
  h.nav.class("site-nav").attr("aria-label", "Main")
    .on("pointerenter", SiteHeaderMessage.EnteredNav())
    .on("pointerleave", SiteHeaderMessage.LeftNav())
    .on("focusout", ({ within, disabled }) => within || disabled ? undefined : SiteHeaderMessage.MovedFocusOutOfNav())
    .children(
      h.ul.class("site-nav-list").children(
        nav.map((entry, index) => {
          const along = (key: string) => topKeys.has(key) ? SiteHeaderMessage.PressedTopKey({ index, key }) : undefined
          if (entry._tag === "Link") {
            return h.li.key(entry.link.href).children(
              h.a.class("nav-top").ref(TopLink.at(entry.link.href)).attr("href", entry.link.href)
                .attr("aria-current", ariaCurrent(current, entry.link.href))
                .on("click", SiteHeaderMessage.ClickedLink({ href: entry.link.href, inMenu: false }))
                .on("keydown", ({ key }) => along(key), { preventDefault: true })
                .children(entry.link.label)
            )
          }
          const expanded = open === entry.id
          return h.li.key(entry.id).class("nav-group").attr("data-group", entry.id)
            .on("pointerenter", ({ pointerType }) => byMouse(pointerType) ? SiteHeaderMessage.EnteredGroup({ id: entry.id }) : undefined)
            .on("pointerleave", ({ pointerType }) => byMouse(pointerType) ? SiteHeaderMessage.LeftGroup() : undefined)
            .children(
              h.button.class("nav-top").ref(TopButton.at(entry.id)).attr("type", "button")
                .attr("aria-expanded", `${expanded}`)
                .attr("aria-controls", expanded ? panelId(entry.id) : undefined)
                // The group holding the page shown.
                .attr("aria-current", current?.group === entry.id ? "true" : undefined)
                .on("click", SiteHeaderMessage.ClickedGroup({ id: entry.id }))
                .on("keydown", ({ key }) =>
                  key === "ArrowDown" || key === "ArrowUp"
                    ? SiteHeaderMessage.PressedGroupKey({ id: entry.id, key })
                    : along(key), { preventDefault: true })
                .children(entry.label, Chevron(h)),
              expanded && Panel(h, entry, current)
            )
        })
      )
    )

// One group's links, under its button.
const Panel = (h: Html.H<SiteHeaderMessage>, group: Group, current: Current | null) =>
  h.div.id(panelId(group.id)).class(group.wide === true ? "nav-panel is-wide" : "nav-panel").children(
    h.div.class("nav-panel-card").children(
      h.ul.class("nav-panel-list").attr("aria-label", group.label).children(
        panelLinks(group).map((link, index) =>
          h.li.key(link.href).class(link === group.index ? "is-index" : "is-link").children(
            h.a.class("nav-panel-link").ref(PanelLink.at(link.href)).attr("href", link.href)
              .attr("aria-current", ariaCurrent(current, link.href))
              .on("click", SiteHeaderMessage.ClickedLink({ href: link.href, inMenu: true }))
              .on("keydown", ({ key }) =>
                panelKeys.has(key) ? SiteHeaderMessage.PressedPanelKey({ id: group.id, index, key }) : undefined, {
                preventDefault: true
              })
              .children(
                h.span.class("nav-panel-label").children(link.label),
                link.blurb !== undefined && h.span.class("nav-panel-blurb").children(link.blurb)
              )
          )
        )
      ),
      group.discord === true && h.p.class("nav-panel-extra").children(DiscordItem(h, "nav-discord"))
    )
  )

// The three lines that turn into an X. Its name stays "Menu"; aria-expanded
// says whether the menu is open.
const MenuToggle = (h: Html.H<SiteHeaderMessage>, open: boolean) =>
  h.button.class("menu-button").ref(MenuButton).attr("type", "button")
    .attr("aria-label", "Menu")
    .attr("aria-expanded", `${open}`)
    .attr("aria-controls", open ? SHEET_ID : undefined)
    .on("click", SiteHeaderMessage.ClickedMenuButton())
    .children(
      h.span.class("menu-line").attr("aria-hidden", "true"),
      h.span.class("menu-line").attr("aria-hidden", "true"),
      h.span.class("menu-line").attr("aria-hidden", "true")
    )

// The mobile menu: every link, under small-caps group labels.
const Sheet = (h: Html.H<SiteHeaderMessage>, current: Current | null) => {
  const sheetLink = (link: NavLink, className = "sheet-link") =>
    h.a.class(className).attr("href", link.href).attr("aria-current", ariaCurrent(current, link.href))
      .on("click", SiteHeaderMessage.ClickedLink({ href: link.href, inMenu: true }))
      .children(link.label)
  return h.nav.id(SHEET_ID).class("menu-sheet").attr("aria-label", "Menu").children(
    h.div.class("menu-sheet-inner").children(
      sheetNav.map((entry) =>
        entry._tag === "Link"
          ? h.div.key(entry.link.href).class("sheet-single").children(sheetLink(entry.link))
          : h.section.key(entry.id).class(entry.wide === true ? "sheet-group is-wide" : "sheet-group")
            .attr("aria-labelledby", `sheet-${entry.id}`).children(
              h.h2.id(`sheet-${entry.id}`).class("sheet-label").children(entry.label),
              h.ul.class("sheet-list").children(
                entry.links.map((link) => h.li.key(link.href).children(sheetLink(link))),
                entry.index !== undefined && h.li.key(entry.index.href).class("is-index").children(sheetLink(entry.index)),
                entry.discord === true && h.li.key("discord").children(DiscordItem(h, "sheet-link sheet-discord"))
              )
            )
      )
    )
  )
}
