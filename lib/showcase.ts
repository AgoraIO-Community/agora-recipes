import "server-only"
import recommendations from "@/content/showcase.json"
import githubStars from "@/content/github-stars.json"
import { getAllEntries, getHiddenEntrySlugs } from "@/lib/recipes"
import { entrySearchTerms, getT, localizeEntry } from "@/lib/i18n"
import { getAllTopics } from "@/lib/topics"
import { locales, type Locale } from "@/lib/locales"
import type { RecipeSummary, Showcase } from "@/lib/recipe-discovery"

export function getRecipeSummaries(locale: Locale = "en"): RecipeSummary[] {
  const entries = getAllEntries()
  const t = getT(locale)
  const topics = getAllTopics()
  const popularUseCaseMembers = new Set(topics.find(topic => topic.slug === "popular-use-cases")?.members.map(member => member.slug))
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
    const searchTerms = [entry.title, entry.tagline, entry.description, ...entrySearchTerms(entry.slug), ...topics.filter(topic => topic.members.some(member => member.slug === entry.slug)).flatMap(topic => [topic.slug, topic.title, topic.summary, ...locales.flatMap(language => [getT(language)(topic.title), getT(language)(topic.summary)])])]
    const repository = entry.mainRepoUrl?.replace(/^https:\/\/github.com\//i, "").replace(/\/$/, "").replace(/\.git$/, "").toLowerCase()
    const stars = repository ? (githubStars.repositories as Record<string, number>)[repository] : undefined
    return { ...presentation, searchTerms, ...(pickedEntries.has(entry.slug) ? { isPicked: true } : {}), ...(popularUseCaseMembers.has(entry.slug) ? { isPopularUseCase: true } : {}), ...(stars !== undefined ? { githubStars: stars } : {}), ...(showcase ? { showcase } : {}), ...(order.has(entry.slug) ? { recommendedOrder: order.get(entry.slug)! } : {}) }
  })
}
