import "server-only"
import recommendations from "@/content/showcase.json"
import githubStars from "@/content/github-stars.json"
import { getAllEntries, getHiddenEntrySlugs } from "@/lib/recipes"
import { entrySearchTerms, getT, localizeEntry } from "@/lib/i18n"
import { getAllTopics, type Topic } from "@/lib/topics"
import { locales, type Locale } from "@/lib/locales"
import { compactSummaries, type CompactRecipeSummary, type RecipeSummary, type Showcase } from "@/lib/recipe-discovery"

export function getRecipeSummaries(locale: Locale = "en"): RecipeSummary[] {
  const entries = getAllEntries()
  const t = getT(locale)
  const topics = getAllTopics()
  const popularUseCaseMembers = new Map(topics.find(topic => topic.slug === "popular-use-cases")?.members.map((member, index) => [member.slug, index]))
  const order = new Map<string, number>()
  const hidden = getHiddenEntrySlugs()
  const visibleRecommendations = recommendations.filter(entry => !hidden.has(entry.slug))
  const pickedEntries = new Set(visibleRecommendations.filter(entry => entry.picked).map(entry => entry.slug))
  visibleRecommendations.forEach(({ slug }, index) => {
    if (!entries.some(entry => entry.slug === slug) || order.has(slug)) throw new Error(`[showcase] Unknown or duplicate entry slug: ${slug}`)
    order.set(slug, index)
  })
  return entries.map(({ cli: _cli, recipeDocument: _document, documentLanguages: _languages, primaryPrompt: _prompt, generatedAt: _generated, media, ...entry }) => {
    const showcase: Showcase | undefined = media && (media.thumbnail || media.videoUrl) ? {
      slug: entry.slug, title: entry.title, summary: entry.description,
      thumbnail: "", thumbnailAlt: entry.title, thumbnailSource: "", demoNote: "",
      labels: [], searchTerms: [], ...media,
    } : undefined
    const presentation = localizeEntry(entry, locale)
    if (showcase && locale !== "en") {
      showcase.compactSummary = presentation.tagline
      showcase.summary = presentation.description
      showcase.thumbnailAlt = t(showcase.thumbnailAlt)
      showcase.demoNote = t(showcase.demoNote)
    }
    const repository = entry.mainRepoUrl?.replace(/^https:\/\/github.com\//i, "").replace(/\/$/, "").replace(/\.git$/, "").toLowerCase()
    const stars = repository ? (githubStars.repositories as Record<string, number>)[repository] : undefined
    return { ...presentation, ...(pickedEntries.has(entry.slug) ? { isPicked: true } : {}), ...(popularUseCaseMembers.has(entry.slug) ? { isPopularUseCase: true, popularOrder: popularUseCaseMembers.get(entry.slug)! } : {}), ...(stars !== undefined ? { githubStars: stars } : {}), ...(showcase ? { showcase } : {}), ...(order.has(entry.slug) ? { recommendedOrder: order.get(entry.slug)! } : {}) }
  })
}

/** Catalog summaries as a page ships them: see `compactSummaries`. */
export function getCatalogSummaries(locale: Locale = "en"): CompactRecipeSummary[] {
  return compactSummaries(getRecipeSummaries(locale))
}

/**
 * Search vocabulary for every entry, in every language: the English
 * introduction, each translated introduction, and the collections the entry
 * belongs to. It is the same for every locale and ships in the search index.
 */
export function getSearchTerms(): Record<string, string[]> {
  const topics = getAllTopics()
  return Object.fromEntries(getAllEntries().map(entry => [entry.slug, [...new Set([entry.title, entry.tagline, entry.description, ...entrySearchTerms(entry.slug), ...topics.filter(topic => topic.members.some(member => member.slug === entry.slug)).flatMap(topic => [topic.slug, topic.title, topic.summary, ...locales.flatMap(language => [getT(language)(topic.title), getT(language)(topic.summary)])])])]]))
}

export type HubCollection = { slug: string; title: string; summary: string; cover?: { src: string; alt: string }; count: number; activity: boolean }
// The hub's editorial band leads with the community showcase; the other
// collections with artwork follow as quiet links. Popular Use Cases has its own row.
const hubLead = "voice-ai-in-practice"
export function getHubCollections(locale: Locale = "en"): { lead: HubCollection; more: HubCollection[] } | undefined {
  const t = getT(locale)
  const present = (topic: Topic): HubCollection => ({ slug: topic.slug, title: t(topic.compactTitle ?? topic.title), summary: t(topic.compactSummary ?? topic.summary), cover: topic.cover && { src: topic.cover.src, alt: t(topic.cover.alt) }, count: topic.members.length, activity: topic.kind === "activity" })
  const topics = getAllTopics().filter(topic => topic.slug !== "popular-use-cases" && topic.members.length)
  const lead = topics.find(topic => topic.slug === hubLead && topic.cover) ?? topics.find(topic => topic.cover)
  if (!lead) return undefined
  return { lead: { ...present(lead), summary: t(lead.summary) }, more: topics.filter(topic => topic !== lead).map(present) }
}
