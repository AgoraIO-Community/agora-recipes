import "server-only"
import fs from "node:fs"
import path from "node:path"
import type { DocumentLanguages } from "./documents"
import type { Showcase } from "./recipe-discovery"
import { buildRecipePrompt } from "./recipe-prompt.mjs"

const CONTENT_DIR = path.join(process.cwd(), "content", "recipes")
const GENERATED_DIR = path.join(process.cwd(), "content", "generated", "recipes")

const PLATFORM_ORDER = ["Web", "iOS", "Android"] as const

export type Difficulty = "Beginner" | "Intermediate" | "Advanced"
export type RecipeTag = "voice-ai" | "rtc"

export type RecipeDocument = {
  rawUrl: string
  viewUrl: string
  markdown: string
  fetchError?: string
}

type GeneratedRecipeArtifact = {
  schemaVersion: number
  slug: string
  generatedAt: string
  contentUpdatedAt?: string
  source: {
    mainRepoUrl: string
    recipeUrl: string
    recipeRawUrl: string
  }
  repository?: { url: string; available: boolean }
  recipeDocument: RecipeDocument
  documentLanguages?: DocumentLanguages
  primaryPrompt: string
}

export type RecipeMeta = {
  title: string
  tagline: string
  description: string
  tags: RecipeTag[]
  platforms: string[]
  useCases: string[]
  capabilities: string[]
  mainRepoUrl?: string
  recipeUrl?: string
  demoUrl?: string
  media?: Partial<Omit<Showcase, "slug">>
  author: string
  updated: string
  difficulty?: Difficulty
  cli?: RecipeCLIConfig
  setup?: RecipeSetup
}

export type RecipeSetup = {
  packageName: string
  packageVersion: string
  npmAvailable: boolean
  directory: string
  testRequest: string
  configurationNote?: string
}

export type RecipeCLIEnv = {
  examplePath: string
  targetPath: string
  appIdKey: string
  appCertificateKey: string
}

export type RecipeEngineVersion = "2" | "3"

/**
 * One Conversational AI engine variant of a CLI recipe. `ref` is the Git ref
 * the Agora CLI clones for this engine version. `env` replaces the complete
 * base env block; the commands replace the base commands.
 */
export type RecipeCLIEngineConfig = {
  ref: string
  env?: RecipeCLIEnv
  installCommand?: string
  runCommand?: string
}

export type RecipeCLIConfig = {
  projectType: string
  env: RecipeCLIEnv
  installCommand?: string
  runCommand?: string
  engineVersions?: Partial<Record<RecipeEngineVersion, RecipeCLIEngineConfig>>
}

export type CatalogEntry = RecipeMeta & {
  slug: string
  generatedAt?: string
  contentUpdatedAt?: string
  recipeDocument: RecipeDocument
  documentLanguages?: DocumentLanguages
  primaryPrompt: string
}

export type Recipe = CatalogEntry & { mainRepoUrl: string; recipeUrl: string; difficulty: Difficulty }

export function hasRecipe(entry: CatalogEntry): entry is Recipe {
  return Boolean(entry.recipeUrl)
}

export type FilterOptions = {
  platforms: string[]
  useCases: string[]
  capabilities: string[]
}

export type FilterOptionsByTag = Record<RecipeTag, FilterOptions>

const REQUIRED_STRING_FIELDS: (keyof RecipeMeta)[] = [
  "title",
  "tagline",
  "description",
  "author",
  "updated",
]

const REQUIRED_ARRAY_FIELDS: (keyof RecipeMeta)[] = [
  "tags",
  "platforms",
  "useCases",
  "capabilities",
]

const VALID_DIFFICULTIES: Difficulty[] = [
  "Beginner",
  "Intermediate",
  "Advanced",
]

const VALID_RECIPE_TAGS: RecipeTag[] = ["voice-ai", "rtc"]

function assertValidMeta(slug: string, meta: unknown): asserts meta is RecipeMeta {
  if (!meta || typeof meta !== "object") {
    throw new Error(`[recipes] ${slug}/recipe.json is not a JSON object`)
  }

  const m = meta as Record<string, unknown>

  for (const field of REQUIRED_STRING_FIELDS) {
    if (typeof m[field] !== "string" || (m[field] as string).trim().length === 0) {
      throw new Error(
        `[recipes] ${slug}/recipe.json is missing required string field "${field}"`,
      )
    }
  }

  for (const field of REQUIRED_ARRAY_FIELDS) {
    if (!Array.isArray(m[field]) || !(m[field] as unknown[]).every(value => typeof value === "string" && value.trim().length > 0)) {
      throw new Error(
        `[recipes] ${slug}/recipe.json field "${field}" must be an array`,
      )
    }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(m.updated)) || !Number.isFinite(Date.parse(String(m.updated))) || new Date(String(m.updated)).toISOString().slice(0, 10) !== m.updated) throw new Error(`[recipes] ${slug}/recipe.json updated must be a valid YYYY-MM-DD date`)

  const tags = m.tags as unknown[]
  if (
    tags.length === 0 ||
    !tags.every((tag) => VALID_RECIPE_TAGS.includes(tag as RecipeTag))
  ) {
    throw new Error(
      `[recipes] ${slug}/recipe.json tags must be a non-empty array containing only ${VALID_RECIPE_TAGS.join(
        ", ",
      )}`,
    )
  }

  if ((m.recipeUrl || m.difficulty !== undefined) && !VALID_DIFFICULTIES.includes(m.difficulty as Difficulty)) {
    throw new Error(
      `[recipes] ${slug}/recipe.json difficulty must be one of ${VALID_DIFFICULTIES.join(
        ", ",
      )}`,
    )
  }

  for (const field of ["mainRepoUrl", "recipeUrl", "demoUrl"] as const) {
    if (m[field] === undefined) continue
    let valid = false
    try {
      const url = new URL(m[field] as string)
      valid = typeof m[field] === "string" && url.protocol === "https:" && !url.username && !url.password
    } catch { /* A malformed material link is a content error. */ }
    if (!valid) throw new Error(`[recipes] ${slug}/recipe.json ${field} must be an absolute HTTPS URL without credentials`)
  }
  if (m.recipeUrl && !m.mainRepoUrl) {
    const match = String(m.recipeUrl).match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\//)
    if (!match) throw new Error(`[recipes] ${slug}/recipe.json needs mainRepoUrl for a guide outside GitHub`)
    m.mainRepoUrl = `https://github.com/${match[1]}`
  }
  if (m.media !== undefined) {
    if (!m.media || typeof m.media !== "object" || Array.isArray(m.media)) throw new Error(`[recipes] ${slug}/recipe.json media must be an object`)
    const media = m.media as Record<string, unknown>
    for (const field of ["title", "compactTitle", "summary", "compactSummary", "thumbnailAlt", "videoDuration", "demoNote", "thumbnailOrigin"]) {
      if (media[field] !== undefined && typeof media[field] !== "string") throw new Error(`[recipes] ${slug}/recipe.json media.${field} must be a string`)
    }
    for (const field of ["labels", "searchTerms"]) {
      if (media[field] !== undefined && (!Array.isArray(media[field]) || !(media[field] as unknown[]).every(value => typeof value === "string"))) throw new Error(`[recipes] ${slug}/recipe.json media.${field} must be an array of strings`)
    }
    if (media.generatedCover !== undefined && typeof media.generatedCover !== "boolean") throw new Error(`[recipes] ${slug}/recipe.json media.generatedCover must be a boolean`)
    if (media.thumbnailScale !== undefined && (typeof media.thumbnailScale !== "number" || !Number.isFinite(media.thumbnailScale) || media.thumbnailScale <= 0)) throw new Error(`[recipes] ${slug}/recipe.json media.thumbnailScale must be positive`)

    for (const field of ["videoUrl", "thumbnailSource"] as const) {
      if (media[field] === undefined) continue
      let valid = false
      try { const url = new URL(String(media[field])); valid = typeof media[field] === "string" && url.protocol === "https:" && !url.username && !url.password } catch {}
      if (!valid) throw new Error(`[recipes] ${slug}/recipe.json media.${field} must be an absolute HTTPS URL without credentials`)
    }
    if (media.thumbnail !== undefined) {
      let valid = false
      if (typeof media.thumbnail === "string") {
        try {
          const url = new URL(media.thumbnail, "https://catalog.invalid")
          const local = media.thumbnail.startsWith("/") && !media.thumbnail.startsWith("//") && url.origin === "https://catalog.invalid"
          valid = (local || media.thumbnail.startsWith("https://")) && url.protocol === "https:" && !url.username && !url.password
        } catch { /* A malformed image reference is a content error. */ }
      }
      if (!valid) throw new Error(`[recipes] ${slug}/recipe.json media.thumbnail must be a local path or HTTPS URL without credentials`)
    }
  }
  if (!m.recipeUrl && !m.mainRepoUrl && !m.demoUrl && !(m.media as Record<string, unknown> | undefined)?.videoUrl) throw new Error(`[recipes] ${slug}/recipe.json needs a Demo, video, source repository, or recipe`)

  if (m.cli !== undefined) {
    if (!m.recipeUrl) throw new Error(`[recipes] ${slug}/recipe.json cli requires a recipeUrl`)
    if (!m.cli || typeof m.cli !== "object") {
      throw new Error(`[recipes] ${slug}/recipe.json field "cli" must be an object`)
    }
    const cli = m.cli as Record<string, unknown>
    const env = cli.env as Record<string, unknown> | undefined
    if (typeof cli.projectType !== "string" || !env) {
      throw new Error(
        `[recipes] ${slug}/recipe.json cli requires projectType and env`,
      )
    }
    for (const field of [
      "examplePath",
      "targetPath",
      "appIdKey",
      "appCertificateKey",
    ]) {
      if (typeof env[field] !== "string" || env[field].length === 0) {
        throw new Error(
          `[recipes] ${slug}/recipe.json cli.env is missing "${field}"`,
        )
      }
    }
    if (cli.engineVersions !== undefined) {
      assertValidEngineVersions(slug, m, cli.engineVersions)
    }
  }
}

const VALID_ENGINE_VERSIONS: RecipeEngineVersion[] = ["2", "3"]
const CLI_ENV_FIELDS = ["examplePath", "targetPath", "appIdKey", "appCertificateKey"] as const
const ENGINE_VERSION_FIELDS = ["ref", "env", "installCommand", "runCommand"]

// Mirrors the Agora CLI catalog contract (docs/recipe-engine-versions.md in
// AgoraIO/cli) so a malformed entry fails the catalog build instead of every
// `agora init` with RECIPE_RESPONSE_INVALID.
function isValidGitRef(ref: string): boolean {
  if (ref.length === 0 || ref !== ref.trim() || ref.startsWith("-") || ref.startsWith("/")) return false
  if (ref.endsWith("/") || ref.endsWith(".") || ref.endsWith(".lock") || ref === "@") return false
  if (ref.includes("..") || ref.includes("//") || ref.includes("@{")) return false
  // Whitespace, control characters, and characters Git forbids in ref names.
  for (const char of ref) {
    const code = char.charCodeAt(0)
    if (code < 0x20 || code === 0x7f || /[\s~^:?*[\\]/.test(char)) return false
  }
  return true
}

function isRelativeRecipePath(value: string): boolean {
  const parts = value.replace(/\\/g, "/").split("/")
  return !value.startsWith("/") && !/^[A-Za-z]:/.test(value) && !parts.includes("..") && parts.some((part) => part !== "" && part !== ".")
}

function assertValidEngineVersions(slug: string, meta: Record<string, unknown>, value: unknown) {
  const where = `[recipes] ${slug}/recipe.json cli.engineVersions`
  // The recipe API reports entries tagged "rtc" as type "rtc"; engine versions are AI-only.
  if (Array.isArray(meta.tags) && meta.tags.includes("rtc")) {
    throw new Error(`${where} is supported only for AI recipes`)
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${where} must be an object keyed by engine version`)
  }
  const entries = Object.entries(value as Record<string, unknown>)
  if (entries.length === 0) throw new Error(`${where} must declare engine version "2" or "3"`)
  const refs = new Set<string>()
  for (const [version, variant] of entries) {
    if (!VALID_ENGINE_VERSIONS.includes(version as RecipeEngineVersion)) {
      throw new Error(`${where} keys must be "2" or "3", got "${version}"`)
    }
    if (!variant || typeof variant !== "object" || Array.isArray(variant)) {
      throw new Error(`${where}.${version} must be an object`)
    }
    const v = variant as Record<string, unknown>
    for (const key of Object.keys(v)) {
      if (!ENGINE_VERSION_FIELDS.includes(key)) throw new Error(`${where}.${version} has unknown field "${key}"`)
    }
    if (typeof v.ref !== "string" || !isValidGitRef(v.ref)) {
      throw new Error(`${where}.${version}.ref must be a valid nonempty Git ref`)
    }
    if (refs.has(v.ref)) throw new Error(`${where} refs must identify distinct versions`)
    refs.add(v.ref)
    for (const command of ["installCommand", "runCommand"]) {
      if (v[command] !== undefined && (typeof v[command] !== "string" || v[command].trim().length === 0)) {
        throw new Error(`${where}.${version}.${command} must be a nonempty string`)
      }
    }
    if (v.env !== undefined) {
      if (!v.env || typeof v.env !== "object" || Array.isArray(v.env)) {
        throw new Error(`${where}.${version}.env must be a complete env object`)
      }
      const env = v.env as Record<string, unknown>
      for (const field of CLI_ENV_FIELDS) {
        if (typeof env[field] !== "string" || env[field].trim().length === 0) {
          throw new Error(`${where}.${version}.env override must include "${field}"; it replaces the complete env block`)
        }
      }
      for (const field of ["examplePath", "targetPath"] as const) {
        if (!isRelativeRecipePath(env[field] as string)) {
          throw new Error(`${where}.${version}.env.${field} must be a relative path inside the recipe`)
        }
      }
    }
  }
}

function githubViewUrlToRawUrl(viewUrl: string): string {
  const match = viewUrl.match(
    /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/,
  )
  if (!match) return viewUrl

  const [, org, repo, branch, filePath] = match
  return `https://raw.githubusercontent.com/${org}/${repo}/${branch}/${filePath}`
}

function rawGithubUrlToViewUrl(rawUrl: string): string {
  const match = rawUrl.match(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/,
  )
  if (!match) return rawUrl

  const [, org, repo, branch, filePath] = match
  return `https://github.com/${org}/${repo}/blob/${branch}/${filePath}`
}

export function buildPrimaryPrompt(meta: RecipeMeta, document: RecipeDocument, slug = ""): string {
  return buildRecipePrompt(meta, document, slug)
}

function loadGeneratedArtifact(slug: string): GeneratedRecipeArtifact | null {
  const artifactPath = path.join(GENERATED_DIR, `${slug}.json`)
  if (!fs.existsSync(artifactPath)) return null

  const rawArtifact = fs.readFileSync(artifactPath, "utf8")
  try {
    const artifact = JSON.parse(rawArtifact) as GeneratedRecipeArtifact
    if (
      artifact.slug !== slug ||
      !artifact.recipeDocument ||
      typeof artifact.recipeDocument.markdown !== "string"
    ) {
      throw new Error("artifact slug or recipeDocument is invalid")
    }
    return artifact
  } catch (err) {
    throw new Error(
      `[recipes] generated artifact ${slug}.json is invalid: ${(err as Error).message}`,
    )
  }
}

let _cache: CatalogEntry[] | null = null
let _hidden: Set<string> | null = null

function loadRecipesFromDisk(): CatalogEntry[] {
  if (!fs.existsSync(CONTENT_DIR)) {
    throw new Error(
      `[recipes] content directory not found at ${CONTENT_DIR}. ` +
        `Did you forget to commit content/recipes/?`,
    )
  }

  const slugs = fs
    .readdirSync(CONTENT_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)

  const hidden = new Set<string>()
  const recipes: CatalogEntry[] = slugs.flatMap((slug) => {
    const metaPath = path.join(CONTENT_DIR, slug, "recipe.json")

    if (!fs.existsSync(metaPath)) {
      throw new Error(`[recipes] ${slug}/recipe.json not found`)
    }

    let meta: unknown
    try {
      meta = JSON.parse(fs.readFileSync(metaPath, "utf8"))
    } catch (err) {
      throw new Error(
        `[recipes] ${slug}/recipe.json is not valid JSON: ${(err as Error).message}`,
      )
    }
    assertValidMeta(slug, meta)

    // The build hides entries whose repository is private, deleted, or missing.
    const artifact = loadGeneratedArtifact(slug)
    if (artifact?.repository?.available === false) {
      hidden.add(slug)
      return []
    }
    const generated = meta.recipeUrl ? artifact : null
    const fallbackDocument = {
      rawUrl: githubViewUrlToRawUrl(meta.recipeUrl ?? ""),
      viewUrl: rawGithubUrlToViewUrl(githubViewUrlToRawUrl(meta.recipeUrl ?? "")),
      markdown: "",
      ...(meta.recipeUrl ? { fetchError: "Run npm run recipes:build to fetch this recipe." } : {}),
    }
    const recipeDocument = generated?.recipeDocument ?? fallbackDocument

    return [{
      slug,
      generatedAt: generated?.generatedAt,
      contentUpdatedAt: generated?.contentUpdatedAt,
      recipeDocument,
      ...(generated?.documentLanguages ? { documentLanguages: generated.documentLanguages } : {}),
      primaryPrompt: buildPrimaryPrompt(meta, recipeDocument, slug),
      ...meta,
    }]
  })

  _hidden = hidden
  recipes.sort((a, b) => (a.updated < b.updated ? 1 : -1))
  return recipes
}

export function getEntryModified(entry: CatalogEntry): string {
  return entry.contentUpdatedAt && Date.parse(entry.contentUpdatedAt) > Date.parse(entry.updated) ? entry.contentUpdatedAt : entry.updated
}

export function getAllEntries(): CatalogEntry[] {
  if (!_cache) _cache = loadRecipesFromDisk()
  return _cache
}

/** Entries kept out of every public surface because their repository is no longer public. */
export function getHiddenEntrySlugs(): ReadonlySet<string> {
  getAllEntries()
  return _hidden!
}

export function getAllRecipes(): Recipe[] {
  return getAllEntries().filter(hasRecipe)
}

export function getEntry(slug: string): CatalogEntry | undefined {
  return getAllEntries().find(entry => entry.slug === slug)
}

export function getRecipe(slug: string): Recipe | undefined {
  return getAllRecipes().find((r) => r.slug === slug)
}

function uniqueSorted(values: string[], order?: readonly string[]): string[] {
  const set = new Set(values)
  if (order) {
    const ordered = order.filter((v) => set.has(v))
    const extras = [...set].filter((v) => !order.includes(v)).sort()
    return [...ordered, ...extras]
  }
  return [...set].sort((a, b) => a.localeCompare(b))
}

function buildFilterOptions(recipes: CatalogEntry[]): FilterOptions {
  return {
    platforms: uniqueSorted(
      recipes.flatMap((r) => r.platforms),
      PLATFORM_ORDER,
    ),
    useCases: uniqueSorted(recipes.flatMap((r) => r.useCases)),
    capabilities: uniqueSorted(recipes.flatMap((r) => r.capabilities)),
  }
}

export function getFilterOptionsByTag(): FilterOptionsByTag {
  const recipes = getAllEntries()
  return {
    "voice-ai": buildFilterOptions(
      recipes.filter((recipe) => recipe.tags.includes("voice-ai")),
    ),
    rtc: buildFilterOptions(
      recipes.filter((recipe) => recipe.tags.includes("rtc")),
    ),
  }
}

export function getRelatedEntries(slug: string, limit = 3): CatalogEntry[] {
  const current = getEntry(slug)
  if (!current) return []

  return getAllEntries()
    .filter((r) => r.slug !== slug)
    .map((r) => {
      const cap = r.capabilities.filter((c) => current.capabilities.includes(c)).length
      const use = r.useCases.filter((u) => current.useCases.includes(u)).length
      return { recipe: r, score: cap * 2 + use * 3 }
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.recipe)
}

export function getRelatedRecipes(slug: string, limit = 3): Recipe[] {
  return getRelatedEntries(slug, getAllEntries().length).filter(hasRecipe).slice(0, limit)
}
