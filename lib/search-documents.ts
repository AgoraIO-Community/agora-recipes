/** Plain text for the static search asset; authored documents remain unchanged. */
export function searchableGuide(markdown: string): string {
  return markdown
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*```[^\n]*$/gm, "")
    .replace(/&(?:nbsp|amp|lt|gt|quot);/g, " ")
    .replace(/^[#>*|\s-]+/gm, "")
    .replace(/[`*_~]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export type GuideSearchDocuments = Record<string, string>
/** Per-entry search vocabulary in every language; see `getSearchTerms`. */
export type SearchTerms = Record<string, string[]>
export type SearchIndex = { documents: GuideSearchDocuments; terms: SearchTerms }

const strings = (value: unknown): value is Record<string, string> => Boolean(value) && typeof value === "object" && Object.values(value as object).every(item => typeof item === "string")
const lists = (value: unknown): value is SearchTerms => Boolean(value) && typeof value === "object" && Object.values(value as object).every(item => Array.isArray(item) && item.every(term => typeof term === "string"))
/** Validates the static asset. An asset without vocabulary still searches guides. */
export function readSearchIndex(data: unknown): SearchIndex {
  if (!data || typeof data !== "object" || !("version" in data) || data.version !== 1 || !("documents" in data) || !strings(data.documents)) throw new Error("Invalid guide search asset")
  const terms = "terms" in data ? data.terms : {}
  if (!lists(terms)) throw new Error("Invalid guide search asset")
  return { documents: data.documents, terms }
}

/** Adds what the index knows to each summary; entries it lacks stay as they are. */
export function withSearchIndex<T extends { slug: string }>(recipes: T[], index?: SearchIndex): (T & { guideSearchText?: string; searchTerms?: string[] })[] {
  return index ? recipes.map(recipe => ({ ...recipe, guideSearchText: index.documents[recipe.slug], searchTerms: index.terms[recipe.slug] })) : recipes
}
