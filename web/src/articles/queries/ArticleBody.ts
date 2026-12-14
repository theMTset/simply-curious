import { Effect } from "effect"
import { Command, Query } from "effect/ui"
import { Article } from "#domain/Article"
import { ArticleFile, ArticleFiles, ArticleUnavailable } from "../services/ArticleFiles.ts"

// An article's body, by the file the catalog named. A file never changes
// under its name, so a loaded body stays fresh for the visit.
export class ArticleBody extends Query.Service<ArticleBody>()("articles/ArticleBody", {
  args: ArticleFile.fields,
  success: Article,
  error: ArticleUnavailable,
  staleTime: "1 hour"
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const files = yield* ArticleFiles
    return (file) => files.get(file)
  }))
}

// Loads a body again after it failed.
export class RetryArticleBody extends Command.Service<RetryArticleBody>()("articles/RetryArticleBody", {
  args: ArticleFile.fields,
  invalidates: (file) => [ArticleBody.entry(file)]
}) {
  static readonly layer = this.toLayer(() => Effect.void)
}
