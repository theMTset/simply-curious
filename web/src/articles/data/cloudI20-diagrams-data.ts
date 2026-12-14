import type { Diagram } from './article-diagrams-data'
export const cloudDiagrams: Readonly<Record<string,Diagram & {readonly attrs?: Readonly<Record<string,string>>}>> = {}
