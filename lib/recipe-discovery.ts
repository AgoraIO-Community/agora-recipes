import type { RecipeMeta } from "./recipes"
import { categories, categoryIds } from "./categories.mjs"

export type Showcase = {
  slug: string
  title: string
  compactTitle?: string
  compactSummary?: string
  summary: string
  thumbnail: string
  thumbnailAlt: string
  thumbnailSource: string
  thumbnailScale?: number
  thumbnailOrigin?: string
  generatedCover?: boolean
  videoUrl?: string
  videoDuration?: string
  demoNote: string
  labels: string[]
  searchTerms: string[]
}

export type RecipeSummary = Omit<RecipeMeta, "cli"> & {
  slug: string
  showcase?: Showcase
  recommendedOrder?: number
  isPopularUseCase?: boolean
  /** Position in the Popular Use Cases collection, in its curated order. */
  popularOrder?: number
  isPicked?: boolean
  githubStars?: number
  searchTerms?: string[]
  guideSearchText?: string
  searchExcerpt?: string
}

/**
 * What a catalog page ships: a summary without its description and search
 * vocabulary, and without showcase fields that repeat the entry's own. Cards
 * show the tagline; the description is only searched, and it loads with the
 * rest of the vocabulary in the search index. `expandSummaries` restores the
 * shape on the client.
 */
export type CompactRecipeSummary = Omit<RecipeSummary, "description" | "showcase" | "searchTerms" | "setup"> & { showcase?: Partial<Showcase> }

export function compactSummaries(recipes: RecipeSummary[]): CompactRecipeSummary[] {
  return recipes.map(({ searchTerms: _terms, description: _description, setup: _setup, showcase, ...summary }) => {
    const { contentUpdatedAt: _content, ...recipe } = summary as typeof summary & { contentUpdatedAt?: string }
    if (!showcase) return recipe
    const { slug: _slug, thumbnailSource: _source, summary: _summary, title, compactSummary, thumbnail, thumbnailAlt, demoNote, labels, searchTerms, ...media } = showcase
    return { ...recipe, showcase: {
      ...media,
      ...(title !== recipe.title ? { title } : {}),
      ...(compactSummary !== undefined && compactSummary !== recipe.tagline ? { compactSummary } : {}),
      ...(thumbnail ? { thumbnail } : {}), ...(thumbnailAlt !== recipe.title ? { thumbnailAlt } : {}), ...(demoNote ? { demoNote } : {}),
      ...(labels.length ? { labels } : {}), ...(searchTerms.length ? { searchTerms } : {}),
    } }
  })
}

export function expandSummaries(recipes: CompactRecipeSummary[]): RecipeSummary[] {
  return recipes.map(({ showcase, ...recipe }) => ({ ...recipe, description: "", ...(showcase ? { showcase: {
    slug: recipe.slug, title: recipe.title, summary: "", thumbnail: "", thumbnailAlt: recipe.title,
    thumbnailSource: "", demoNote: "", labels: [], searchTerms: [], ...showcase,
  } } : {}) }))
}

// Keep shared URLs from the retired shortcut bar working. New refinements use
// metadata facets; legacy conditions remain visible as removable result chips.
export const legacyTopics = [
  { value: "all", label: "All topics", terms: [] },
  { value: "voice", label: "Voice agents", terms: ["voice agent", "conversational ai"] },
  { value: "video", label: "Video calling", terms: ["video calling", "live video"] },
  { value: "tools", label: "Tool calling", terms: ["tool calling"] },
  { value: "transcription", label: "Transcription", terms: ["transcription", "stt", "speech-to-text"] },
  { value: "translation", label: "Translation", terms: ["translation", "translator"] },
] as const

export type DiscoveryFilters = {
  query: string
  topic: string
  /** One catalog category id from lib/categories.mjs, or "all". */
  category: string
  /** Product areas: voice-ai and/or rtc. Any selected area matches. */
  tags: string[]
  platforms: string[]
  useCases: string[]
  capabilities: string[]
  materials: string[]
  previewOnly: boolean
  sort: "recommended" | "updated" | "title" | "stars"
  view: "cards" | "list"
}

export const defaultFilters: DiscoveryFilters = {
  query: "", topic: "all", category: "all", tags: [],
  platforms: [], useCases: [], capabilities: [], materials: [], previewOnly: false, sort: "recommended", view: "cards",
}

// `category` once carried the product area. Those shared links still resolve to `tag`.
export const productAreas = ["voice-ai", "rtc"]
const filterParams = ["q", "topic", "category", "tag", "platform", "useCase", "capability", "demo", "sort", "material", "view"]

export function readDiscoveryFilters(params: URLSearchParams): DiscoveryFilters {
  const values = (key: string) => [...new Set(params.getAll(key).filter(Boolean))]
  const topic = params.get("topic") ?? "all"
  const category = params.get("category") ?? "all"
  const sort = params.get("sort")
  return {
    query: params.get("q") ?? "",
    topic: legacyTopics.some(tag => tag.value === topic) ? topic : "all",
    category: (categoryIds as readonly string[]).includes(category) ? category : "all",
    tags: productAreas.filter(tag => category === tag || params.getAll("tag").includes(tag)),
    platforms: values("platform"),
    useCases: values("useCase"),
    capabilities: values("capability"),
    materials: values("material").filter(value => ["demo", "video", "source", "recipe"].includes(value)),
    previewOnly: params.get("demo") === "1",
    sort: sort === "updated" || sort === "title" || sort === "stars" ? sort : "recommended",
    view: params.get("view") === "list" ? "list" : "cards",
  }
}

export function writeDiscoveryFilters(filters: DiscoveryFilters, current = new URLSearchParams()): URLSearchParams {
  const params = new URLSearchParams(current)
  for (const key of filterParams) params.delete(key)
  if (filters.query) params.set("q", filters.query)
  if (filters.topic !== "all") params.set("topic", filters.topic)
  if (filters.category !== "all") params.set("category", filters.category)
  for (const value of filters.tags) params.append("tag", value)
  for (const value of filters.platforms) params.append("platform", value)
  for (const value of filters.useCases) params.append("useCase", value)
  for (const value of filters.capabilities) params.append("capability", value)
  for (const value of filters.materials) params.append("material", value)
  if (filters.previewOnly) params.set("demo", "1")
  if (filters.sort !== "recommended") params.set("sort", filters.sort)
  if (filters.view !== "cards") params.set("view", filters.view)
  return params
}

export function entryMaterials(entry: RecipeSummary): string[] {
  return [...(entry.demoUrl ? ["demo"] : []), ...(entry.showcase?.videoUrl || entry.media?.videoUrl ? ["video"] : []), ...(entry.mainRepoUrl ? ["source"] : []), ...(entry.recipeUrl ? ["recipe"] : [])]
}

function normalize(value: string) {
  return value.normalize("NFKD").replace(/(\p{Script=Latin})\p{M}+/gu, "$1").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()
}

// Common recipe vocabulary, shared by query and document normalization.
const aliases = [
  ["transcription", "transcribe", "transcript", "transcripts", "speech to text", "stt", "语音转文字", "语音转写", "转写", "转录", "轉寫", "轉錄", "captions", "caption", "字幕", "文字起こし", "transcripcion", "transcricao", "ट्रांसक्रिप्शन"],
  ["translation", "translate", "translator", "翻译", "翻譯", "翻訳", "traduccion", "traducao", "अनुवाद"],
  ["tts", "text to speech", "speech synthesis", "语音合成"],
  ["tool calling", "function calling", "工具调用", "函数调用"],
  ["rag", "retrieval augmented generation", "knowledge base", "知识库", "检索增强"],
  ["crm", "customer relationship management", "客户关系管理", "客户管理"],
  ["assistant", "copilot", "助手"],
  ["meeting", "meetings", "会议", "會議", "会議", "reunion", "reuniones", "reuniao", "reunioes", "मीटिंग"],
  ["podcast", "podcasts", "播客", "ポッドキャスト", "पॉडकास्ट"],
  ["vision", "computer vision", "视觉"],
  ["sales", "selling", "销售"],
  ["voice", "speech", "语音", "語音", "音声", "voz", "वॉइस", "आवाज़"],
  ["video", "videos", "视频", "videollamada", "videollamadas", "videochamada", "videochamadas", "वीडियो"],
  ["streaming", "stream", "直播"],
  ["commentary", "commentator", "解说"],
  ["agent", "agents", "智能体", "智能體", "エージェント", "agente", "agentes", "एजेंट"],
  ["voice agent", "voiceagent", "voice bot", "voicebot"],
  ["dumpling", "dumplings", "饺子", "餃子", "डम्पलिंग"],
  ["realtime", "real time", "实时", "實時", "リアルタイム"],
  ["irte2026", "irte 2026", "rte2026", "rte 2026"],
]
const aliasPatterns = aliases.flatMap(([canonical, ...terms]) => terms.map((term) => ({
  canonical,
  term,
  pattern: new RegExp(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(term) ? term : `(^| )${term}(?= |$)`, "gu"),
}))).sort((a, b) => b.term.length - a.term.length)
const stopWords = new Set("a an the to for of in on with and or is are be this that i me my you your can how do does it its we our want need looking find please using use 我 我想 我要 想要 想 要 找 个 一个 的 怎么 如何 请 有没有 可以 能 做 吗 有 帮 帮我 使用 用 の を は が に で と です ます したい ください de del el la los las para con y un una en que um uma os as e com मैं मुझे एक के की और में से करना बनाना चाहिए क्या कैसे".split(" "))

function searchText(value: string) {
  let text = normalize(value)
  for (const { pattern, canonical } of aliasPatterns) {
    text = text.replace(pattern, (match, prefix) => `${typeof prefix === "string" ? prefix : " "}${canonical} `)
  }
  return text.replace(/\s+/g, " ").trim()
}

// Bounded edit distance also accepts adjacent transpositions such as pyhton.
function closeWord(query: string, word: string) {
  if (!/^[a-z]{4,32}$/.test(query) || !/^[a-z]+$/.test(word)) return false
  const limit = query.length >= 8 ? 2 : 1
  if (Math.abs(query.length - word.length) > limit) return false
  let previous = Array.from({ length: word.length + 1 }, (_, index) => index)
  let beforePrevious = previous
  for (let i = 1; i <= query.length; i++) {
    const row = [i]
    for (let j = 1; j <= word.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, previous[j] + 1, previous[j - 1] + Number(query[i - 1] !== word[j - 1]))
      if (i > 1 && j > 1 && query[i - 1] === word[j - 2] && query[i - 2] === word[j - 1]) {
        row[j] = Math.min(row[j], beforePrevious[j - 2] + 1)
      }
    }
    if (Math.min(...row) > limit) return false
    beforePrevious = previous
    previous = row
  }
  return previous[word.length] <= limit
}

type SearchField = { text: string; words: string[]; weight: number; guide?: boolean }
const searchFields = new WeakMap<RecipeSummary, SearchField[]>()
function fieldsFor(recipe: RecipeSummary): SearchField[] {
  const cached = searchFields.get(recipe)
  if (cached) return cached
  const fields = [
    { value: [recipe.title, recipe.showcase?.title, recipe.showcase?.compactTitle], weight: 40 },
    { value: [recipe.slug, recipe.author, recipe.mainRepoUrl, ...recipe.tags, ...recipe.platforms, ...recipe.useCases, ...recipe.capabilities, ...(recipe.searchTerms ?? []), ...(recipe.showcase?.searchTerms ?? []), ...(recipe.showcase?.labels ?? [])], weight: 30 },
    { value: [recipe.tagline, recipe.description, recipe.showcase?.summary, recipe.showcase?.compactSummary], weight: 20 },
    { value: [recipe.guideSearchText], weight: 5, guide: true },
  ].map(({ value, weight, guide }) => {
    const raw = value.filter(Boolean).join(" ")
    const text = `${normalize(raw)} ${searchText(raw)}`
    return { text, words: [...new Set(text.split(" "))], weight, guide }
  })
  searchFields.set(recipe, fields)
  return fields
}

const segmenter = new Intl.Segmenter("zh", { granularity: "word" })
function queryTokens(query: string): string[] {
  const words = searchText(query).split(" ").flatMap(word => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word) ? [...segmenter.segment(word)].filter(part => part.isWordLike).map(part => part.segment) : [word])
  return [...new Set(words.filter(word => word && !stopWords.has(word)))]
}

function fieldScore({ text, words, weight, guide }: SearchField, token: string): number {
  const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(token)
  const exact = cjk ? text.includes(token) : words.some(word => word === token || token.length >= (guide ? 3 : 2) && word.startsWith(token))
  if (exact) return weight
  // Typo tolerance stays on concise metadata; arbitrary code/document words do
  // not create thousands of weak fuzzy matches as the visitor types.
  return !guide && words.some(word => closeWord(token, word)) ? weight * .3 : 0
}

function searchScore(recipe: RecipeSummary, tokens: string[]): number {
  if (!tokens.length) return 1
  let score = 0
  for (const token of tokens) {
    const best = Math.max(...fieldsFor(recipe).map(field => fieldScore(field, token)))
    if (!best) return 0
    score += best
  }
  const phrase = tokens.join(" ")
  const exactPhrase = fieldsFor(recipe).filter(field => field.text.includes(phrase))
  return score + (exactPhrase.length ? tokens.length * 40 + Math.max(...exactPhrase.map(field => field.weight)) : 0)
}

function withGuideExcerpt(recipe: RecipeSummary, tokens: string[]): RecipeSummary {
  if (!recipe.guideSearchText) return recipe
  const guideToken = tokens.find(token => !fieldsFor(recipe).some(field => !field.guide && fieldScore(field, token)))
  if (!guideToken) return recipe
  const lines = recipe.guideSearchText.split(/\n+/).map(line => line.trim()).filter(Boolean)
  const candidates = lines.map((line, index) => {
    const text = `${normalize(line)} ${searchText(line)}`
    return { line, index, count: text.includes(guideToken) ? tokens.filter(token => text.includes(token)).length : 0 }
  }).filter(line => line.count).sort((a, b) => b.count - a.count || Number(b.line.length >= 55) - Number(a.line.length >= 55))
  if (!candidates.length) return recipe
  const chosen = candidates[0]
  const paragraph = chosen.line.length < 55 ? `${chosen.line} — ${lines[chosen.index + 1] ?? ""}` : chosen.line
  const positions = tokens.map(token => paragraph.toLowerCase().indexOf(token)).filter(position => position >= 0)
  const match = positions.length ? Math.min(...positions) : 0
  let start = Math.max(0, match - 55)
  const boundary = paragraph.indexOf(" ", start)
  if (start && boundary >= 0 && boundary < match) start = boundary + 1
  let end = Math.min(paragraph.length, start + 187)
  const lastSpace = paragraph.lastIndexOf(" ", end)
  if (end < paragraph.length && lastSpace > start + 125) end = lastSpace
  const excerpt = paragraph.slice(start, end).trim()
  return { ...recipe, searchExcerpt: `${start ? "… " : ""}${excerpt}${paragraph.length > end ? "…" : ""}` }
}

export function discoverRecipes(recipes: RecipeSummary[], filters: DiscoveryFilters): RecipeSummary[] {
  const topic = legacyTopics.find((tag) => tag.value === filters.topic)
  const tokens = queryTokens(filters.query)
  return recipes
    .map((recipe) => ({ recipe, score: searchScore(recipe, tokens) }))
    .filter(({ recipe, score }) => {
      const topics = normalize([...recipe.useCases, ...recipe.capabilities, ...(recipe.showcase?.searchTerms ?? [])].join(" "))
      return score > 0 &&
        (filters.category === "all" || recipe.category === filters.category) &&
        (!filters.tags.length || filters.tags.some(tag => (recipe.tags as string[]).includes(tag))) &&
        (!filters.platforms.length || filters.platforms.some((platform) => recipe.platforms.includes(platform))) &&
        (!filters.useCases.length || filters.useCases.some((useCase) => recipe.useCases.includes(useCase))) &&
        (!filters.capabilities.length || filters.capabilities.every((capability) => recipe.capabilities.includes(capability))) &&
        (!filters.previewOnly || Boolean(recipe.showcase?.videoUrl || recipe.demoUrl)) &&
        (!filters.materials.length || filters.materials.every(material => entryMaterials(recipe).includes(material))) &&
        (!topic?.terms.length || topic.terms.some((term) => topics.includes(normalize(term))))
    })
    .sort((a, b) => {
      if (filters.sort === "title") return a.recipe.title.localeCompare(b.recipe.title)
      if (filters.sort === "updated") return b.recipe.updated.localeCompare(a.recipe.updated) || a.recipe.title.localeCompare(b.recipe.title)
      if (filters.sort === "stars") return (b.recipe.githubStars ?? -1) - (a.recipe.githubStars ?? -1) || a.recipe.title.localeCompare(b.recipe.title)
      return b.score - a.score || (a.recipe.recommendedOrder ?? Infinity) - (b.recipe.recommendedOrder ?? Infinity) || b.recipe.updated.localeCompare(a.recipe.updated) || a.recipe.title.localeCompare(b.recipe.title)
    })
    .map(({ recipe }) => withGuideExcerpt(recipe, tokens))
}

export const CATALOG_BATCH_SIZE = 12
export function catalogVisibleCount(params: URLSearchParams, total: number) {
  if (params.get("all") === "1") return total // Existing shared list URLs remain valid.
  const requested = Number(params.get("loaded"))
  return Math.min(total, Number.isSafeInteger(requested) && requested >= CATALOG_BATCH_SIZE ? requested : CATALOG_BATCH_SIZE)
}

// The homepage opens on the browse hub. Any query, refinement, sort, list view or
// loaded-count link shows the search-and-filter directory instead.
export function catalogMode(params: URLSearchParams): "browse" | "search" {
  const { query, ...filters } = readDiscoveryFilters(params)
  const { query: _query, ...defaults } = defaultFilters
  if (query.trim() || params.has("loaded") || params.get("all") === "1") return "search"
  return JSON.stringify(filters) === JSON.stringify(defaults) ? "browse" : "search"
}

export const BROWSE_ROW_LIMIT = 12
export const BROWSE_RANK_LIMIT = 10
/** Categories the hub presents as the static Start building strip instead of a scrolling row. */
export const starterCategories: readonly string[] = ["sdk-quickstarts", "model-starters"]
// Start building: one tile per SDK platform and per model provider, in this order.
const starterPlatforms = ["JavaScript", "TypeScript", "iOS", "Android", "Flutter", "React Native", "Python", "Go", "C#", "Rust", "visionOS"]
const starterProviders = [
  { label: "OpenAI", capability: "OpenAI GPT Live" },
  { label: "Gemini", capability: "Gemini" },
  { label: "Soniox", capability: "Soniox" },
  { label: "Fish Audio", capability: "Fish Audio" },
]
/**
 * The Start building strip. A platform tile exists for every platform that
 * leads an SDK quickstart; it counts every quickstart listing that platform,
 * and names the entry when there is only one. Provider tiles count the model
 * starters built on that provider and list the languages they come in.
 */
export function starterTiles(recipes: RecipeSummary[]) {
  const sdks = recipes.filter(recipe => recipe.category === "sdk-quickstarts"), models = recipes.filter(recipe => recipe.category === "model-starters")
  const rank = (platform: string) => (starterPlatforms.indexOf(platform) + 1) || starterPlatforms.length + 1
  const leading = [...new Set(sdks.flatMap(recipe => recipe.platforms.slice(0, 1)))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
  return {
    platforms: leading.map(platform => {
      const entries = sdks.filter(recipe => recipe.platforms.includes(platform))
      return { platform, count: entries.length, ...(entries.length === 1 ? { entry: { slug: entries[0].slug, title: entries[0].title } } : {}) }
    }),
    providers: starterProviders.map(provider => {
      const entries = models.filter(recipe => recipe.capabilities.includes(provider.capability))
      return { ...provider, count: entries.length, platforms: [...new Set(entries.flatMap(recipe => recipe.platforms.slice(0, 1)))] }
    }).filter(provider => provider.count),
  }
}

export function browseRows(recipes: RecipeSummary[]) {
  return {
    starters: starterTiles(recipes),
    recent: discoverRecipes(recipes, { ...defaultFilters, sort: "updated" }).slice(0, BROWSE_ROW_LIMIT),
    featured: recipes.filter(recipe => recipe.recommendedOrder !== undefined).sort((a, b) => a.recommendedOrder! - b.recommendedOrder!),
    // The Popular Use Cases collection in its curated order.
    popular: recipes.filter(recipe => recipe.popularOrder !== undefined).sort((a, b) => a.popularOrder! - b.popularOrder!).slice(0, BROWSE_RANK_LIMIT),
    categories: categories.map(category => {
      const entries = discoverRecipes(recipes, { ...defaultFilters, category: category.id })
      return { ...category, total: entries.length, entries: entries.slice(0, BROWSE_ROW_LIMIT) }
    }).filter(row => row.total),
    stats: {
      projects: recipes.length,
      demos: recipes.filter(recipe => recipe.demoUrl).length,
      videos: recipes.filter(recipe => recipe.showcase?.videoUrl).length,
    },
  }
}
