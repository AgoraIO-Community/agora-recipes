"use client"

import { useMemo, type MouseEvent } from "react"
import { useI18n } from "@/components/locale-provider"
import { RecipeCard } from "@/components/recipe-card"
import { Button, ButtonArrow } from "@/components/ui/button"
import { Shelf, ShelfActions, ShelfControls, ShelfHeader, ShelfHeading, ShelfItem, ShelfViewport } from "@/components/ui/shelf"
import { browseRows, type RecipeSummary } from "@/lib/recipe-discovery"

const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

function BrowseRow({ id, title, summary, total, entries, returnTo, featured = false, seeAllHref, onSeeAll }: {
  id: string; title: string; summary: string; total: number; entries: RecipeSummary[]; returnTo: string;
  featured?: boolean; seeAllHref?: string; onSeeAll?: () => void;
}) {
  const { t } = useI18n()
  const count = total === 1 ? t("1 project") : t("{count} projects", { count: total })
  return <Shelf className="browse-row" data-featured={featured || undefined} aria-labelledby={`browse-${id}`}>
    <ShelfHeader>
      <ShelfHeading className="browse-row__heading">
        <div className="browse-row__title"><h2 id={`browse-${id}`}>{title}</h2><span className="browse-row__count">{count}</span></div>
        <p>{summary}</p>
      </ShelfHeading>
      <ShelfActions>
        {seeAllHref && <Button asChild variant="outline" size="sm"><a href={seeAllHref} aria-label={t("See all {count} in {title}", { count: total, title })} onClick={event => { if (plainClick(event)) { event.preventDefault(); onSeeAll?.() } }}>{t("See all")}</a></Button>}
        <ShelfControls previousLabel={t("Previous in {title}", { title })} nextLabel={t("Next in {title}", { title })} />
      </ShelfActions>
    </ShelfHeader>
    <ShelfViewport>
      {entries.map((recipe, index) => <ShelfItem key={recipe.slug}><RecipeCard recipe={recipe} returnTo={returnTo} loading={featured && index < 3 ? "eager" : "lazy"} /></ShelfItem>)}
    </ShelfViewport>
  </Shelf>
}

/** Default homepage: the featured row, then one row per category. */
export function CatalogBrowse({ recipes, returnTo, hrefFor, onCategory, onAll }: {
  recipes: RecipeSummary[]; returnTo: string;
  hrefFor: (category?: string) => string; onCategory: (category: string) => void; onAll: () => void;
}) {
  const { t } = useI18n()
  const rows = useMemo(() => browseRows(recipes), [recipes])
  return <div className="catalog-browse">
    {rows.featured.length > 0 && <BrowseRow featured id="featured" title={t("Featured")} summary={t("Editor-selected projects to watch and try first.")} total={rows.featured.length} entries={rows.featured} returnTo={returnTo} />}
    {rows.categories.map(row => <BrowseRow key={row.id} id={row.id} title={t(row.title)} summary={t(row.summary)} total={row.total} entries={row.entries} returnTo={returnTo} seeAllHref={hrefFor(row.id)} onSeeAll={() => onCategory(row.id)} />)}
    <div className="shell catalog-browse__all">
      <Button asChild variant="outline" wrap><a href={hrefFor()} onClick={event => { if (plainClick(event)) { event.preventDefault(); onAll() } }}>{t("Browse all {count} projects", { count: recipes.length })}<ButtonArrow /></a></Button>
    </div>
  </div>
}
