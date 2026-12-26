export interface Writing {
  readonly id: string
  readonly title: string
  readonly author: string
  readonly date: string
  readonly subcategory: string
  readonly calibrate: boolean
  readonly draft: boolean
  readonly catalogArticle: string | null
  readonly body: string | null
  readonly image: string | null
  readonly imageAlt: string | null
}
export declare const WRITINGS: string
export declare const MIGRATIONS: string
export declare const parseWriting: (text: string, id: string) => Writing
export declare const readWritings: (dir?: string) => ReadonlyArray<Writing>
export declare const writingSql: (writing: Writing) => string
export declare const migratedIds: (dir?: string) => ReadonlySet<string>
export declare const nextMigration: (dir: string | undefined, id: string) => string
