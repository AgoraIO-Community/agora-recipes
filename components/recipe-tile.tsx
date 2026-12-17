"use client"

import Link from "next/link"
import { useI18n } from "@/components/locale-provider"
import { RecipeCover } from "@/components/recipe-card"
import { RecipeVideoDialog } from "@/components/recipe-video-dialog"
import type { RecipeSummary } from "@/lib/recipe-discovery"
import { localePath } from "@/lib/locales"

/**
 * Compact poster for a browse row: a 16:9 cover, the name and one line of
 * technology. The cover keeps the card's order (video, then Demo, then details)
 * and the name always opens details.
 */
export function RecipeTile({ recipe, returnTo, loading = "lazy" }: { recipe: RecipeSummary; returnTo?: string; loading?: "eager" | "lazy" }) {
  const { t, locale } = useI18n()
  const href = localePath(`/recipes/${recipe.slug}`, locale) + (returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : "")
  const title = recipe.showcase?.compactTitle ?? recipe.showcase?.title ?? recipe.title
  const meta = [...recipe.platforms.slice(0, 2), ...(recipe.difficulty ? [t(recipe.difficulty)] : [])]
  return <RecipeVideoDialog recipe={recipe} detailHref={href}>
    <article className="recipe-tile" data-recipe-slug={recipe.slug}>
      <RecipeCover recipe={recipe} title={title} href={href} loading={loading} poster="tile" />
      <Link prefetch={false} href={href} className="recipe-tile__details">
        <h3>{title}</h3>
        {meta.length > 0 && <p>{meta.join(" · ")}</p>}
      </Link>
    </article>
  </RecipeVideoDialog>
}
