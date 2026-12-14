import { Schema } from 'effect'
import { Category, Relationship, Topic } from '#domain/Catalog'
import topicSeed from './seed/topics.json' with { type: 'json' }
import categorySeed from './seed/taxonomy.json' with { type: 'json' }
import edgeSeed from './seed/relationships.json' with { type: 'json' }
import routeSeed from './seed/identity-routes.json' with { type: 'json' }

export type { Topic }
export const topics = Schema.decodeUnknownSync(Schema.Array(Topic))(topicSeed)
export const categories = Schema.decodeUnknownSync(Schema.Array(Category))(categorySeed)
export const relationships = Schema.decodeUnknownSync(Schema.Array(Relationship))(edgeSeed)
const byId = new Map(topics.map(topic => [topic.id, topic]))
const bySlug = new Map(topics.map(topic => [topic.slug, topic]))
const routes = new Map(routeSeed.map(route => [route.from, route.targetId]))
if (byId.size !== topics.length || bySlug.size !== topics.length) throw new Error('Catalog identities must be unique')
for (const topic of topics) {
  if (!categories.some(category => category.slug === topic.category && category.subcategories.some(sub => sub.slug === topic.subcategory))) throw new Error('Topic classification is outside the accepted taxonomy')
}
for (const edge of relationships) if (!byId.has(edge.subjectId) || !byId.has(edge.objectId)) throw new Error('Relationship endpoint missing')
for (const route of routeSeed) if (!byId.has(route.targetId)) throw new Error('Identity route target missing')

export const findTopic = (identity: string): Topic | undefined => byId.get(identity) ?? bySlug.get(identity) ?? byId.get(routes.get(identity) ?? '')
export const topicUrl = (id: string) => `/archive/page/${encodeURIComponent(id)}`
// Search-only evidence-backed terms; canonical metadata and routing stay unchanged.
// Accepted evidence: provenance/search-supplemental-terms.json and search-supplemental-batch.json.
const supplementalSearchTerms: ReadonlyMap<string, readonly string[]> = new Map([
  [
    "sc-nicola-tesla",
    [
      "Nikola Tesla"
    ]
  ],
  [
    "sc-om-mane-padme-hum",
    [
      "Om Mani Padme Hum"
    ]
  ],
  [
    "sc-the-lord-s-prayer",
    [
      "Our Father"
    ]
  ],
  [
    "sc-ka-bah-mecca",
    [
      "Kaaba"
    ]
  ],
  [
    "sc-university-of-heidelberg",
    [
      "Heidelberg University",
      "Ruprecht-Karls-Universität Heidelberg"
    ]
  ],
  [
    "013ff2e2-5334-4f2f-82e6-e7f23cacd0d4",
    [
      "Kashi",
      "Banaras"
    ]
  ],
  [
    "sc-dharamsala-india",
    [
      "Dharamshala"
    ]
  ],
  [
    "sc-medina",
    [
      "Madinah"
    ]
  ],
  [
    "sc-academy-awards",
    [
      "Oscars"
    ]
  ],
  [
    "sc-christian-communion",
    [
      "Eucharist",
      "Lord's Supper"
    ]
  ],
  [
    "sc-the-wailing-wall",
    [
      "Western Wall",
      "Kotel"
    ]
  ],
  [
    "sc-claudius-galen",
    [
      "Galen of Pergamon"
    ]
  ],
  [
    "sc-jakob-bohme",
    [
      "Boehme",
      "Behmen"
    ]
  ],
  [
    "77615334-2e97-427e-88d4-9a5d17876952",
    [
      "Richard Alpert"
    ]
  ],
  [
    "sc-british-intelligence-mi-6",
    [
      "Secret Intelligence Service",
      "MI6"
    ]
  ],
  [
    "sc-falun-gong",
    [
      "Falun Dafa"
    ]
  ],
  [
    "sc-emperor-hirohito",
    [
      "Emperor Showa"
    ]
  ],
  [
    "sc-al-aqsa-martyrs-brigade-israel-west-bank-gaza",
    [
      "Al-Aqsa Martyrs Battalion"
    ]
  ],
  [
    "sc-jamaah-islamiya-southeast-asia",
    [
      "Jemaah Islamiyah"
    ]
  ],
  [
    "sc-bobby-jones",
    [
      "Robert Tyre Jones Jr."
    ]
  ],
  [
    "sc-a-j-ayers",
    [
      "Alfred Jules Ayer"
    ]
  ],
  [
    "sc-the-red-baron-von-richthofen",
    [
      "Manfred von Richthofen"
    ]
  ],
  [
    "56f86cba-6a66-4d8e-b70f-79bc9e6743d0",
    [
      "Gedulah"
    ]
  ],
  [
    "700664ff-9036-4145-8ade-54a5aa9388a1",
    [
      "Malkhut",
      "Malchut"
    ]
  ]
])
export type Selection = Readonly<{ query?: string, category?: string, subcategory?: string }>
export function selectTopics(selection: Selection): readonly Topic[] {
  const query = (selection.query ?? '').trim().normalize("NFC").toLowerCase()
  return topics.filter(topic => (!selection.category || topic.category === selection.category)
    && (!selection.subcategory || topic.subcategory === selection.subcategory)
    && (!query || [topic.title, topic.slug, ...topic.aliases, ...(supplementalSearchTerms.get(topic.id) ?? [])].some(value => value.normalize('NFC').toLowerCase().includes(query))))
}
export type RelatedTopic = Readonly<{ direction: 'incoming' | 'outgoing', predicate: string, topic: Topic }>
export function relatedTopics(id: string): readonly RelatedTopic[] {
  return relationships.flatMap<RelatedTopic>(edge => edge.subjectId === id
    ? [{ direction: 'outgoing' as const, predicate: edge.predicate, topic: byId.get(edge.objectId)! }]
    : edge.objectId === id ? [{ direction: 'incoming' as const, predicate: edge.predicate, topic: byId.get(edge.subjectId)! }] : [])
}
export const counts = { topics: topics.length, categories: categories.length, relationships: relationships.length } as const
