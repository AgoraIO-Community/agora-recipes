"use client"

import { useState, type MouseEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { Play } from "lucide-react"
import { demoLinkProps } from "@/lib/demo-link"
import { AttributionLink } from "@/components/attribution-link"
import { useI18n } from "@/components/locale-provider"
import { RecipeAuthor } from "@/components/recipe-author"
import { RecipeCover } from "@/components/recipe-card"
import { RecipeGeneratedCover } from "@/components/recipe-generated-cover"
import { RecipeTile } from "@/components/recipe-tile"
import { RecipeVideoDialog } from "@/components/recipe-video-dialog"
import { Button, ButtonArrow } from "@/components/ui/button"
import { DialogTrigger } from "@/components/ui/dialog"
import { Shelf, ShelfActions, ShelfHeader, ShelfHeading, ShelfItem, ShelfViewport } from "@/components/ui/shelf"
import { Spotlight, SpotlightControls, SpotlightPicker, SpotlightPickerItem } from "@/components/ui/spotlight"
import { localePath } from "@/lib/locales"
import type { browseRows, RecipeSummary } from "@/lib/recipe-discovery"

type BrowseRows = ReturnType<typeof browseRows>
const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
const titleOf = (recipe: RecipeSummary) => recipe.showcase?.compactTitle ?? recipe.showcase?.title ?? recipe.title

export const browseRowId = (id: string) => `browse-row-${id}`
/** Brings a row under the header and moves focus to its heading. */
export function jumpToBrowseRow(id: string) {
  document.getElementById(browseRowId(id))?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
  document.getElementById(`browse-${id}`)?.focus({ preventScroll: true })
}

function SpotlightThumb({ recipe }: { recipe: RecipeSummary }) {
  const [failed, setFailed] = useState(false)
  const media = recipe.showcase
  return failed || !media?.thumbnail || media.generatedCover
    ? <RecipeGeneratedCover recipe={recipe} title={titleOf(recipe)} variant="tile" />
    : <Image src={media.thumbnail} alt="" width={320} height={180} loading="lazy" style={{ objectPosition: media.thumbnailOrigin }} onError={() => setFailed(true)} />
}

/** The featured list, one project at a time. Only the visitor changes it. */
export function BrowseSpotlight({ entries, returnTo }: { entries: RecipeSummary[]; returnTo: string }) {
  const { t, locale } = useI18n()
  const [selected, setSelected] = useState(0)
  if (!entries.length) return null
  const index = Math.min(selected, entries.length - 1)
  const recipe = entries[index]
  const title = titleOf(recipe)
  const href = localePath(`/recipes/${recipe.slug}`, locale) + `?returnTo=${encodeURIComponent(returnTo)}`
  const video = recipe.showcase?.videoUrl
  const technology = [...recipe.platforms.slice(0, 2), ...(recipe.difficulty ? [t(recipe.difficulty)] : [])]
  return <div className="shell">
    <Spotlight className="browse-spotlight" index={index} count={entries.length} onIndexChange={setSelected} aria-labelledby="browse-featured">
      <div className="browse-spotlight__eyebrow">
        <h2 id="browse-featured">{t("Featured")}</h2>
        <span className="browse-spotlight__position" aria-hidden="true">{index + 1} / {entries.length}</span>
        <SpotlightControls previousLabel={t("Previous featured project")} nextLabel={t("Next featured project")} />
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{t("Showing {title}, {index} of {count}", { title, index: index + 1, count: entries.length })}</p>
      {/* Keyed by entry: the cover, its preview and the player start fresh. */}
      <RecipeVideoDialog key={recipe.slug} recipe={recipe} detailHref={href}>
        <div className="browse-spotlight__copy" data-recipe-slug={recipe.slug}>
          <h3><Link prefetch={false} href={href}>{title}</Link></h3>
          <p className="browse-spotlight__summary">{recipe.showcase?.compactSummary ?? recipe.tagline}</p>
          <div className="browse-spotlight__meta"><RecipeAuthor name={recipe.author} />{technology.length > 0 && <span>{technology.join(" · ")}</span>}</div>
          <div className="browse-spotlight__actions" role="group" aria-label={t("Available materials")}>
            {video && <DialogTrigger asChild><Button><Play aria-hidden="true" />{t("Watch video")}</Button></DialogTrigger>}
            {recipe.demoUrl && <Button asChild variant={video ? "outline" : "default"}><AttributionLink href={recipe.demoUrl} data-material="demo" {...demoLinkProps} aria-label={t("Try {title} demo (opens in a new tab)", { title })}>{t("Try demo")}</AttributionLink></Button>}
            <Button asChild variant={video || recipe.demoUrl ? "outline" : "default"}><Link prefetch={false} href={href}>{t(recipe.recipeUrl ? "Read recipe" : "View project")}</Link></Button>
          </div>
        </div>
        <div className="browse-spotlight__media" data-recipe-slug={recipe.slug}><RecipeCover recipe={recipe} title={title} href={href} loading={index === 0 ? "eager" : undefined} /></div>
      </RecipeVideoDialog>
      <SpotlightPicker className="browse-spotlight__picker" aria-label={t("Featured projects")}>
        {entries.map((entry, position) => <SpotlightPickerItem key={entry.slug} index={position} label={t("Show {title}", { title: titleOf(entry) })}><SpotlightThumb recipe={entry} /></SpotlightPickerItem>)}
      </SpotlightPicker>
    </Spotlight>
  </div>
}

function BrowseRow({ id, title, summary, total, entries, returnTo, seeAllHref, onSeeAll }: {
  id: string; title: string; summary: string; total?: number; entries: RecipeSummary[]; returnTo: string;
  seeAllHref: string; onSeeAll: () => void;
}) {
  const { t } = useI18n()
  const count = total === undefined ? undefined : total === 1 ? t("1 project") : t("{count} projects", { count: total })
  return <Shelf id={browseRowId(id)} className="browse-row" data-category={id} aria-labelledby={`browse-${id}`}>
    <ShelfHeader>
      <ShelfHeading className="browse-row__heading">
        <div className="browse-row__title"><h2 id={`browse-${id}`} tabIndex={-1}>{title}</h2>{count && <span className="browse-row__count">{count}</span>}</div>
        <p>{summary}</p>
      </ShelfHeading>
      <ShelfActions>
        <Button asChild variant="outline" size="sm"><a href={seeAllHref} aria-label={total === undefined ? `${t("See all")}: ${title}` : t("See all {count} in {title}", { count: total, title })} onClick={event => { if (plainClick(event)) { event.preventDefault(); onSeeAll() } }}>{t("See all")}</a></Button>
      </ShelfActions>
    </ShelfHeader>
    <ShelfViewport previousLabel={t("Previous in {title}", { title })} nextLabel={t("Next in {title}", { title })}>
      {entries.map(recipe => <ShelfItem key={recipe.slug}><RecipeTile recipe={recipe} returnTo={returnTo} /></ShelfItem>)}
    </ShelfViewport>
  </Shelf>
}

/** The hub's rows: recently updated, then one row per category. */
export function BrowseRowList({ rows, total, returnTo, hrefFor, onDirectory }: {
  rows: BrowseRows; total: number; returnTo: string;
  hrefFor: (target?: { category?: string; sort?: "updated" }) => string;
  onDirectory: (target?: { category?: string; sort?: "updated" }) => void;
}) {
  const { t } = useI18n()
  return <div className="catalog-browse">
    {rows.recent.length > 0 && <BrowseRow id="recent" title={t("Recently updated")} summary={t("New and freshly updated projects across every category.")} entries={rows.recent} returnTo={returnTo} seeAllHref={hrefFor({ sort: "updated" })} onSeeAll={() => onDirectory({ sort: "updated" })} />}
    {rows.categories.map(row => <BrowseRow key={row.id} id={row.id} title={t(row.title)} summary={t(row.summary)} total={row.total} entries={row.entries} returnTo={returnTo} seeAllHref={hrefFor({ category: row.id })} onSeeAll={() => onDirectory({ category: row.id })} />)}
    <div className="shell catalog-browse__all">
      <Button asChild variant="outline" wrap><a href={hrefFor()} onClick={event => { if (plainClick(event)) { event.preventDefault(); onDirectory() } }}>{t("Browse all {count} projects", { count: total })}<ButtonArrow /></a></Button>
    </div>
  </div>
}
