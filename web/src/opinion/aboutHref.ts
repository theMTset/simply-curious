import { opinionOfAbout } from "#domain/Opinion"
import { AppRoute } from "#routes"

// Where a thread's `about` points: an opinion article ("opinion:<id>") or
// an archive topic.
export const aboutHref = (about: string): string => {
  const opinion = opinionOfAbout(about)
  return opinion === null
    ? AppRoute.ArchiveTopic.href({ params: { id: about } })
    : AppRoute.OpinionArticle.href({ params: { id: opinion } })
}
