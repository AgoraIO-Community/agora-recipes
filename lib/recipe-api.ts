import "server-only"
import { absoluteUrl } from "@/lib/site"

import type { CatalogEntry, Recipe, RecipeCLIConfig } from "@/lib/recipes"

export const RECIPE_API_SCHEMA_VERSION = 1

export type RecipeCatalogType = "ai" | "rtc"

export type RecipeApiSummary = {
  slug: string
  title: string
  tagline: string
  description: string
  platforms: string[]
  useCases: string[]
  capabilities: string[]
  mainRepoUrl: string
  recipeUrl: string
  author: string
  updated: string
  difficulty: Recipe["difficulty"]
  type: RecipeCatalogType
  official: boolean
  demoUrl?: string
  embeddable: boolean
  embedUrl?: string
  recipePageUrl: string
  docsUrl: string
  cliAvailable: boolean
  cliCommand?: string
}

export type RecipeApiDetail = RecipeApiSummary & {
  recipeRawUrl: string
  primaryPrompt: string
  cli?: RecipeCLIConfig
}

export function isOfficialAgoraRecipe(recipe: CatalogEntry): boolean {
  return recipe.author === "Agora"
}

export function getRecipeCatalogType(recipe: Recipe): RecipeCatalogType {
  return recipe.tags.includes("rtc") ? "rtc" : "ai"
}

export function toRecipeApiSummary(recipe: Recipe): RecipeApiSummary {
  const type = getRecipeCatalogType(recipe)
  const cliCommand = recipeInitCommand(recipe)
  const embed = recipe.embeddable && recipe.demoUrl && isOfficialAgoraRecipe(recipe)
    ? new URL(recipe.demoUrl) : undefined
  embed?.searchParams.set("embed", "true")
  return {
    slug: recipe.slug,
    title: recipe.title,
    tagline: recipe.tagline,
    description: recipe.description,
    platforms: recipe.platforms,
    useCases: recipe.useCases,
    capabilities: recipe.capabilities,
    mainRepoUrl: recipe.mainRepoUrl,
    recipeUrl: recipe.recipeUrl,
    author: recipe.author,
    updated: recipe.updated,
    difficulty: recipe.difficulty,
    type,
    demoUrl: recipe.demoUrl,
    embeddable: Boolean(embed),
    embedUrl: embed?.href,
    recipePageUrl: absoluteUrl(`/recipes/${recipe.slug}`),
    docsUrl: type === "rtc"
      ? "https://docs.agora.io/en/realtime-media/rtc/get-started-sdk"
      : "https://docs.agora.io/en/ai/get-started/quickstart",
    cliAvailable: Boolean(cliCommand),
    cliCommand,
    official: isOfficialAgoraRecipe(recipe),
  }
}

export function toRecipeApiDetail(recipe: Recipe): RecipeApiDetail {
  return {
    ...toRecipeApiSummary(recipe),
    recipeRawUrl: recipe.recipeDocument.rawUrl,
    primaryPrompt: recipe.primaryPrompt,
    cli: recipe.cli,
  }
}

export function isCliInitializableRecipe(recipe: CatalogEntry): boolean {
  return isOfficialAgoraRecipe(recipe) && Boolean(recipe.recipeUrl && recipe.cli)
    && /^[a-z0-9][a-z0-9_-]*$/.test(recipe.slug)
}

export function recipeInitCommand(recipe: CatalogEntry): string | undefined {
  if (!isCliInitializableRecipe(recipe)) return undefined
  return `agora init my-app --recipe ${recipe.slug}`
}
