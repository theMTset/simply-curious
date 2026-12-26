// The site footer, on every page: a large ring mark centred at the top with
// the wordmark under it (one link home), each menu group's main links,
// the independence line and the year. Plain view, no state; the links come
// from `#domain/nav` like the header's.
import "./SiteFooter.css"
import { Html } from "effect/ui/html"
import { footerGroups } from "#domain/nav"
import { DiscordItem } from "#navigation/components/SiteHeader"

export const FOOTER_NOTE =
  "An independent community project, inspired by the work of Dr. David R. Hawkins; not affiliated with or endorsed by the Hawkins estate."

export const SiteFooter = <M>(h: Html.H<M>, options: { readonly inert: boolean; readonly year: number }) =>
  h.footer.class("site-footer").attr("inert", options.inert ? "" : undefined).children(
    h.div.class("site-footer-inner").children(
      // Matt (2026-12-18): a bigger logo, centred, with "Simply Curious" below.
      h.div.class("footer-brand").children(
        h.a.class("footer-brand-link").attr("href", "/").children(
          h.span.class("footer-brand-mark").attr("aria-hidden", "true"),
          h.span.class("footer-brand-word").children("Simply Curious")
        )
      ),
      h.nav.class("footer-nav").attr("aria-label", "Site").children(
        ...footerGroups.map((group, index) =>
          h.div.class("footer-group").children(
            h.p.class("footer-label").attr("id", `footer-group-${index}`).children(group.label),
            h.ul.class("footer-list").attr("aria-labelledby", `footer-group-${index}`).children(
              ...group.links.map((link) => h.li(h.a.class("footer-link").attr("href", link.href).children(link.label))),
              group.discord === true && h.li(DiscordItem(h, "footer-link"))
            )
          )
        )
      ),
      h.p.class("footer-note").children(FOOTER_NOTE),
      h.p.class("footer-year").children(`© ${options.year} Simply Curious`)
    )
  )
