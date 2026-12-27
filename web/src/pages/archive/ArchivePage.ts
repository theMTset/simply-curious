// The archive's listings: every category, one category with its
// subcategories, or one subcategory, each with a search. The URL holds the
// search text and the page of results, so a link or a reload shows the same
// results.
import "./Archive.css"
import { Layer, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Component, Head, Router, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Taxonomy } from "#catalog/queries/Taxonomy"
import { TopicList } from "#catalog/queries/TopicList"
import { CatalogClient } from "#catalog/services/CatalogClient"
import type { Category, ListedTopic, Taxonomy as TaxonomyData } from "#domain/Catalog"
import { CategoryIcon } from "#components/categoryIcon"
import { vipassanaId } from "#domain/drafts"
import { OPINION_SLUG } from "#domain/Opinion"
import { AppRoute } from "#routes"

export const ListingRoute = AppRoute.subset(["Archive", "ArchiveCategory", "ArchiveSubcategory"])
export type ListingRoute = typeof ListingRoute.Type

export const PAGE_SIZE = 60

type Scope = { readonly category: string | undefined; readonly subcategory: string | undefined }

const scopeOf = (route: ListingRoute): Scope => ({
  category: route._tag === "Archive" ? undefined : route.params.category,
  subcategory: route._tag === "ArchiveSubcategory" ? route.params.subcategory : undefined
})

// The text to search for, or "" for none.
const searchText = (route: ListingRoute) => (route.search.q ?? "").trim()

// The list endpoint's query for a route, or undefined when the page shows the
// categories instead of topics.
export const listArgs = (route: ListingRoute) => {
  const { category, subcategory } = scopeOf(route)
  const q = searchText(route)
  if (category === undefined && q === "") return undefined
  return {
    query: {
      ...(q === "" ? {} : { q }),
      ...(category === undefined ? {} : { category }),
      ...(subcategory === undefined ? {} : { subcategory }),
      offset: String((route.search.page - 1) * PAGE_SIZE),
      limit: String(PAGE_SIZE)
    }
  }
}

type Place =
  | { readonly _tag: "Everything" }
  | { readonly _tag: "InCategory"; readonly category: Category }
  | { readonly _tag: "InSubcategory"; readonly category: Category; readonly label: string; readonly slug: string }
  | { readonly _tag: "Unknown" }

const placeOf = (route: ListingRoute, taxonomy: TaxonomyData): Place => {
  const { category: slug, subcategory } = scopeOf(route)
  if (slug === undefined) return { _tag: "Everything" }
  const category = taxonomy.categories.find((c) => c.slug === slug)
  if (category === undefined) return { _tag: "Unknown" }
  if (subcategory === undefined) return { _tag: "InCategory", category }
  const sub = category.subcategories.find((s) => s.slug === subcategory)
  return sub === undefined ? { _tag: "Unknown" } : { _tag: "InSubcategory", category, label: sub.label, slug: sub.slug }
}

const titleOf = (place: Place) =>
  place._tag === "InSubcategory"
    ? place.label
    : place._tag === "InCategory"
    ? place.category.name
    : place._tag === "Unknown"
    ? "Category not found"
    : "Archive"

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`

export const ArchivePageMessage = UiSchema.TaggedEnum({
  UpdatedSearch: { text: Schema.String },
  ClickedPage: { page: Schema.Int }
})

export const ArchivePageNoDeps = Html.component({
  name: "ArchivePage",
  props: Schema.Struct({ route: ListingRoute }),
  model: Schema.Struct({}),
  message: ArchivePageMessage,
  queries: {
    taxonomy: { query: Taxonomy, args: () => ({}) },
    topics: {
      query: TopicList,
      // Typing changes the search on every keystroke: fetch once it holds still.
      debounce: "300 millis",
      args: ({ props }) => listArgs(props.route)
    }
  }
}).make({
  init: () => ({}),
  update: ($, message) =>
    ArchivePageMessage.match(message, {
      // A new search starts on page 1. Typing replaces the history entry.
      UpdatedSearch: ({ text }) =>
        $.run(
          Router.patchSearch(AppRoute, $.props.route, { q: text === "" ? undefined : text.slice(0, 200), page: undefined })
            .pipe(Command.asNoop)
        ),
      // A page of results is worth a history entry, and starts at the top.
      ClickedPage: ({ page }) =>
        $.run(
          Router.patchSearch(AppRoute, $.props.route, { page }, { history: "push", scroll: true }).pipe(Command.asNoop)
        )
    }),
  head: ({ props, queries }) => {
    const q = searchText(props.route)
    const title = AsyncResult.isSuccess(queries.taxonomy) ? titleOf(placeOf(props.route, queries.taxonomy.value)) : "Archive"
    return [Head.title(q === "" ? title : `“${q}” in ${title}`)]
  },
  view: (h) => {
    const route = h.props.route
    const q = searchText(route)
    const { page } = route.search

    const navLink = (href: string, label: string) => h.li(h.a.class("archive-chip").attr("href", href).children(label))

    const categoryGrid = (taxonomy: TaxonomyData) =>
      h.ul.class("archive-grid").attr("aria-label", "Categories").children(
        taxonomy.categories.map((category) =>
          h.li.key(category.slug).class("archive-card has-icon").children(
            CategoryIcon(h, category.slug),
            h.h2.class("archive-card-title").children(
              h.a.attr("href", AppRoute.ArchiveCategory.href({ params: { category: category.slug } })).children(category.name)
            ),
            h.p.children(category.description),
            h.p.class("archive-card-meta").children(
              `${
                category.slug === OPINION_SLUG
                  ? "Members' articles"
                  : plural(taxonomy.topicsByCategory[category.slug] ?? 0, "topic", "topics")
              } · ${plural(category.subcategories.length, "subcategory", "subcategories")}`
            )
          )
        )
      )

    const subcategoryNav = (category: Category) =>
      h.nav.class("archive-subcategories").attr("aria-label", "Subcategories").children(
        h.ul.children(
          category.subcategories.map((sub) =>
            h.li.key(sub.slug).children(
              h.a.class("archive-chip").attr(
                "href",
                AppRoute.ArchiveSubcategory.href({ params: { category: category.slug, subcategory: sub.slug } })
              ).children(sub.label)
            )
          )
        )
      )

    const topicCard = (topic: ListedTopic) =>
      h.li.key(topic.id).class("archive-topic").children(
        h.a.attr("href", AppRoute.ArchiveTopic.href({ params: { id: topic.id } })).children(topic.title),
        h.p.class("archive-card-meta").children(topic.hasArticle || topic.id === vipassanaId ? "Article" : "Topic record")
      )

    // What the listing found, for the status line that is always on the
    // page, so a screen reader announces each new count.
    const summaryOf = (total: number, shown: number) => {
      const first = (page - 1) * PAGE_SIZE + 1
      return total === 0
        ? (q === "" ? "No topics here yet." : `No topics match “${q}”. Try another title or name.`)
        : shown === 0
        ? `${plural(total, "topic", "topics")}. Page ${page} is past the end.`
        : `${plural(total, "topic", "topics")} · showing ${first}–${first + shown - 1}`
    }

    // At the first or last page a button stays focusable but does nothing,
    // so a keyboard user who just pressed it keeps their place.
    const pageButton = (label: string, target: number, atEdge: boolean) => {
      const button = h.button.class("archive-button").attrs({ type: "button", "aria-disabled": `${atEdge}` })
      return (atEdge ? button : button.on("click", ArchivePageMessage.ClickedPage({ page: target }))).children(label)
    }

    const results = (total: number, topics: ReadonlyArray<ListedTopic>, waiting: boolean) => {
      const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
      return h.section.class("archive-results").attr("aria-labelledby", "archive-results-title").attr(
        "aria-busy",
        `${waiting}`
      ).children(
        h.h2.id("archive-results-title").class("visually-hidden").children(q === "" ? "Topics" : "Search results"),
        topics.length > 0 && h.ul.class("archive-topics").children(topics.map(topicCard)),
        total > 0 && topics.length === 0 &&
          h.p(h.a.attr("href", AppRoute.print({ ...route, search: { ...route.search, page: 1 } })).children("Go to the first page")),
        pages > 1 && h.nav.class("archive-pagination").attr("aria-label", "Result pages").children(
          pageButton("Previous", page - 1, page <= 1),
          h.span(`Page ${Math.min(page, pages)} of ${pages}`),
          pageButton("Next", page + 1, page >= pages)
        )
      )
    }

    const listing = (place: Place, taxonomy: TaxonomyData) => {
      if (place._tag === "Unknown") {
        return h.section.class("archive").children(
          h.h1("Category not found"),
          h.p.class("lede").children("That category isn't in the archive. Every category is listed on the archive page."),
          h.p(h.a.class("archive-chip").attr("href", AppRoute.Archive.href()).children("Browse all categories"))
        )
      }
      const scopeName = place._tag === "Everything" ? "the archive" : titleOf(place)
      return h.section.class("archive").children(
        place._tag === "InSubcategory" && h.p.class("eyebrow").children(place.category.name),
        h.h1(titleOf(place)),
        place._tag === "Everything"
          ? h.p.class("lede").children(
            `${plural(taxonomy.counts.topics, "topic", "topics")} in ${
              plural(taxonomy.counts.categories, "category", "categories")
            }. Some topics have a written article; every topic has its own record. Opinion holds members' own articles.`
          )
          : place._tag === "InCategory" && h.p.class("lede").children(place.category.description),
        h.nav.attr("aria-label", "Archive").children(
          h.ul.class("archive-links").children(
            navLink(AppRoute.ArchiveFeatured.href(), "Featured articles"),
            place._tag !== "Everything" && navLink(AppRoute.Archive.href(), "All categories"),
            place._tag === "InSubcategory" &&
              navLink(AppRoute.ArchiveCategory.href({ params: { category: place.category.slug } }), `All of ${place.category.name}`)
          )
        ),
        h.div.class("archive-search").attr("role", "search").children(
          h.label.attr("for", "archive-search").children(`Find a topic in ${scopeName}`),
          h.input.id("archive-search").attrs({ type: "search", autocomplete: "off", maxlength: "200" })
            .value(route.search.q ?? "")
            .on("input", ({ value }) => ArchivePageMessage.UpdatedSearch({ text: value }))
        ),
        place._tag === "InCategory" && subcategoryNav(place.category),
        h.p.class("archive-count").attr("role", "status").children(
          listArgs(route) === undefined
            ? ""
            : AsyncResult.match(h.queries.topics, {
              onInitial: () => "Finding topics…",
              onFailure: () => "The topics couldn't be loaded right now. Please try again in a moment.",
              onSuccess: ({ value }) => summaryOf(value.total, value.topics.length)
            })
        ),
        listArgs(route) === undefined
          ? categoryGrid(taxonomy)
          : AsyncResult.isSuccess(h.queries.topics) &&
            results(h.queries.topics.value.total, h.queries.topics.value.topics, h.queries.topics.waiting),
        // The end of the chooser's archive path (Matt's funnel, 2026-12-26):
        // navigating the archive by muscle testing, then a soft pointer to
        // practice.
        listArgs(route) === undefined && place._tag === "Everything" &&
          h.div.class("archive-next").children(
            h.p.class("path-next").children(
              "Let muscle testing pick for you: ",
              h.a.attr("href", AppRoute.Navigate.href()).children("navigate the archive blind →")
            ),
            h.p.children(
              "New to muscle testing? ",
              h.a.attr("href", AppRoute.PracticeStart.href()).children("Learn to muscle test, step by step →")
            )
          )
      )
    }

    return AsyncResult.match(h.queries.taxonomy, {
      onInitial: () =>
        h.section.class("archive").children(
          h.h1("Archive"),
          h.p.class("muted").attr("role", "status").children("Loading the archive…")
        ),
      onFailure: () =>
        h.section.class("archive").children(
          h.h1("Archive"),
          h.p.attr("role", "alert").children("The archive couldn't be loaded right now. Please try again in a moment.")
        ),
      onSuccess: ({ value }) => listing(placeOf(route, value), value)
    })
  }
})

export const ArchivePage = ArchivePageNoDeps.pipe(
  Component.provide(Layer.mergeAll(Taxonomy.layer, TopicList.layer).pipe(Layer.provide(CatalogClient.layer)))
)
