"use client"

import { useState, type CSSProperties, type MouseEvent, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { Play } from "lucide-react"
import { demoLinkProps } from "@/lib/demo-link"
import { AttributionLink } from "@/components/attribution-link"
import { useI18n } from "@/components/locale-provider"
import { RecipeAuthor } from "@/components/recipe-author"
import { RecipeGeneratedCover } from "@/components/recipe-generated-cover"
import { RecipeTile } from "@/components/recipe-tile"
import { RecipeVideoDialog } from "@/components/recipe-video-dialog"
import { Button, ButtonArrow } from "@/components/ui/button"
import { DialogTrigger } from "@/components/ui/dialog"
import { Shelf, ShelfActions, ShelfHeader, ShelfHeading, ShelfItem, ShelfViewport } from "@/components/ui/shelf"
import { Spotlight, SpotlightPicker, SpotlightPickerItem } from "@/components/ui/spotlight"
import { localePath } from "@/lib/locales"
import { starterCategories, type browseRows, type RecipeSummary } from "@/lib/recipe-discovery"
import type { HubCollection } from "@/lib/showcase"

type BrowseRows = ReturnType<typeof browseRows>
type DirectoryTarget = { category?: string; sort?: "updated" }
type Directory = { returnTo: string; hrefFor: (target?: DirectoryTarget) => string; onDirectory: (target?: DirectoryTarget) => void }
export type HubCollections = { lead: HubCollection; more: HubCollection[] }
const plainClick = (event: MouseEvent) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
const titleOf = (recipe: RecipeSummary) => recipe.showcase?.compactTitle ?? recipe.showcase?.title ?? recipe.title
const imageOf = (recipe: RecipeSummary) => recipe.showcase?.thumbnail && !recipe.showcase.generatedCover ? recipe.showcase.thumbnail : undefined

export const browseRowId = (id: string) => `browse-row-${id}`
/** Brings a row under the header and moves focus to its heading. */
export function jumpToBrowseRow(id: string) {
  document.getElementById(browseRowId(id))?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
  document.getElementById(`browse-${id}`)?.focus({ preventScroll: true })
}

function HeroThumb({ recipe }: { recipe: RecipeSummary }) {
  const [failed, setFailed] = useState(false)
  const image = imageOf(recipe)
  return failed || !image
    ? <RecipeGeneratedCover recipe={recipe} title={titleOf(recipe)} variant="tile" />
    : <Image src={image} alt="" width={320} height={180} loading="lazy" style={{ objectPosition: recipe.showcase?.thumbnailOrigin }} onError={() => setFailed(true)} />
}

/** The project's own cover, edge to edge: a soft wash of it behind the sharp picture. */
function HeroBackdrop({ recipe, eager }: { recipe: RecipeSummary; eager: boolean }) {
  const [failed, setFailed] = useState(false)
  const image = failed ? undefined : imageOf(recipe)
  return <div className="browse-hero__backdrop" aria-hidden="true" style={{ "--hero-origin": recipe.showcase?.thumbnailOrigin ?? "50% 50%" } as CSSProperties}>
    {image ? <>
      <Image className="browse-hero__wash" src={image} alt="" width={320} height={180} loading={eager ? "eager" : "lazy"} />
      <Image className="browse-hero__picture" src={image} alt="" width={1600} height={900} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} onError={() => setFailed(true)} />
    </> : <div className="browse-hero__poster"><RecipeGeneratedCover recipe={recipe} title={titleOf(recipe)} variant="tile" /></div>}
  </div>
}

/**
 * The cinematic hero: one featured project across the full width, chosen by
 * the visitor from the filmstrip. Nothing advances on its own.
 */
export function BrowseHero({ entries, returnTo }: { entries: RecipeSummary[]; returnTo: string }) {
  const { t, locale } = useI18n()
  const [selected, setSelected] = useState(0)
  if (!entries.length) return null
  const index = Math.min(selected, entries.length - 1)
  const recipe = entries[index]
  const title = titleOf(recipe)
  const href = localePath(`/recipes/${recipe.slug}`, locale) + `?returnTo=${encodeURIComponent(returnTo)}`
  const video = recipe.showcase?.videoUrl
  const technology = [...recipe.platforms.slice(0, 2), ...(recipe.difficulty ? [t(recipe.difficulty)] : [])]
  const position = (value: number) => String(value).padStart(2, "0")
  return <Spotlight className="browse-hero ag-dark-scope" index={index} count={entries.length} onIndexChange={setSelected} aria-labelledby="browse-featured">
    {/* Keyed by entry: the backdrop fades in and the player starts fresh. */}
    <HeroBackdrop key={recipe.slug} recipe={recipe} eager={index === 0} />
    <div className="shell browse-hero__content">
      <RecipeVideoDialog key={recipe.slug} recipe={recipe} detailHref={href}>
        <div className="browse-hero__copy" data-recipe-slug={recipe.slug}>
          <p className="browse-hero__eyebrow"><span id="browse-featured">{t("Featured")}</span><span aria-hidden="true">{position(index + 1)} / {position(entries.length)}</span></p>
          <h2><Link prefetch={false} href={href}>{title}</Link></h2>
          <p className="browse-hero__summary">{recipe.showcase?.compactSummary ?? recipe.tagline}</p>
          <div className="browse-hero__meta"><RecipeAuthor name={recipe.author} />{technology.length > 0 && <span>{technology.join(" · ")}</span>}</div>
          <div className="browse-hero__actions" role="group" aria-label={t("Available materials")}>
            {video && <DialogTrigger asChild><Button size="lg"><Play aria-hidden="true" />{t("Watch video")}</Button></DialogTrigger>}
            {recipe.demoUrl && <Button asChild size="lg" variant={video ? "outline" : "default"}><AttributionLink href={recipe.demoUrl} data-material="demo" {...demoLinkProps} aria-label={t("Try {title} demo (opens in a new tab)", { title })}>{t("Try demo")}</AttributionLink></Button>}
            <Button asChild size="lg" variant={video || recipe.demoUrl ? "outline" : "default"}><Link prefetch={false} href={href}>{t(recipe.recipeUrl ? "Read recipe" : "View project")}</Link></Button>
          </div>
        </div>
      </RecipeVideoDialog>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{t("Showing {title}, {index} of {count}", { title, index: index + 1, count: entries.length })}</p>
      <SpotlightPicker className="browse-hero__picker" aria-label={t("Featured projects")}>
        {entries.map((entry, order) => <SpotlightPickerItem key={entry.slug} index={order} label={t("Show {title}", { title: titleOf(entry) })}><HeroThumb recipe={entry} /></SpotlightPickerItem>)}
      </SpotlightPicker>
    </div>
  </Spotlight>
}

function SeeAll({ href, label, onOpen, children }: { href: string; label: string; onOpen?: () => void; children: ReactNode }) {
  return <Button asChild variant="outline" size="sm"><a href={href} aria-label={label} onClick={onOpen && (event => { if (plainClick(event)) { event.preventDefault(); onOpen() } })}>{children}</a></Button>
}

/** One looping row of large cards. `ranked` leads each card with its position. */
function BrowseRow({ id, title, summary, total, entries, returnTo, seeAll, variant }: {
  id: string; title: string; summary: string; total?: number; entries: RecipeSummary[]; returnTo: string;
  seeAll: ReactNode; variant?: "ranked" | "wide";
}) {
  const { t } = useI18n()
  const count = total === undefined ? undefined : total === 1 ? t("1 project") : t("{count} projects", { count: total })
  return <Shelf loop id={browseRowId(id)} className="browse-row" data-variant={variant} aria-labelledby={`browse-${id}`}>
    <ShelfHeader>
      <ShelfHeading className="browse-row__heading">
        <div className="browse-row__title"><h2 id={`browse-${id}`} tabIndex={-1}>{title}</h2>{count && <span className="browse-row__count">{count}</span>}</div>
        <p>{summary}</p>
      </ShelfHeading>
      <ShelfActions>{seeAll}</ShelfActions>
    </ShelfHeader>
    <ShelfViewport previousLabel={t("Previous in {title}", { title })} nextLabel={t("Next in {title}", { title })}>
      {entries.map((recipe, index) => <ShelfItem key={recipe.slug}>{variant === "ranked"
        ? <div className="browse-rank"><span className="browse-rank__number" aria-hidden="true" data-digits={String(index + 1).length}>{index + 1}</span><RecipeTile recipe={recipe} returnTo={returnTo} /></div>
        : <RecipeTile recipe={recipe} returnTo={returnTo} />}</ShelfItem>)}
    </ShelfViewport>
  </Shelf>
}

/** Static band: the two starting-point categories as side-by-side indexes. */
function StartBand({ panels, returnTo, hrefFor, onDirectory }: { panels: BrowseRows["categories"] } & Directory) {
  const { t, locale } = useI18n()
  if (!panels.length) return null
  return <section className="shell browse-start" aria-labelledby="browse-start">
    <header className="browse-band-header">
      <h2 id="browse-start">{t("Start building")}</h2>
      <p>{t("Pick an SDK or a model and follow a working guide.")}</p>
    </header>
    <div className="browse-start__panels">
      {panels.map(row => <section key={row.id} id={browseRowId(row.id)} className="browse-start__panel" data-category={row.id} aria-labelledby={`browse-${row.id}`}>
        <div className="browse-start__head">
          <h3 id={`browse-${row.id}`} tabIndex={-1}>{t(row.title)}</h3>
          <p>{t(row.summary)}</p>
        </div>
        <ul role="list" className="browse-index">
          {row.entries.slice(0, 6).map(recipe => <li key={recipe.slug} data-recipe-slug={recipe.slug}>
            <Link prefetch={false} href={localePath(`/recipes/${recipe.slug}`, locale) + `?returnTo=${encodeURIComponent(returnTo)}`}><span>{titleOf(recipe)}</span><span>{recipe.platforms.slice(0, 2).join(" · ")}</span></Link>
          </li>)}
        </ul>
        <div className="browse-start__action"><SeeAll href={hrefFor({ category: row.id })} label={t("See all {count} in {title}", { count: row.total, title: t(row.title) })} onOpen={() => onDirectory({ category: row.id })}>{t("See all")}<span className="catalog-toolbar-count">{row.total}</span></SeeAll></div>
      </section>)}
    </div>
  </section>
}

/** Static band: one curated collection with its artwork, and the rest as links. */
function CollectionBand({ collections }: { collections: HubCollections }) {
  const { t, locale } = useI18n()
  const [failed, setFailed] = useState(false)
  const { lead, more } = collections
  const href = (slug: string) => localePath(`/collections/${slug}`, locale)
  const entries = (count: number) => t(count === 1 ? "1 entry" : "{count} entries", { count })
  return <section className="browse-collection" aria-labelledby="browse-collection">
    <div className="shell browse-collection__layout">
      {lead.cover && !failed && <div className="browse-collection__cover"><Image src={lead.cover.src} alt={lead.cover.alt} width={1600} height={900} loading="lazy" onError={() => setFailed(true)} /></div>}
      <div className="browse-collection__copy">
        <p className="browse-eyebrow">{t("Collection")}</p>
        <h2 id="browse-collection">{lead.title}</h2>
        <p className="browse-collection__summary">{lead.summary}</p>
        <div className="browse-collection__action"><Button asChild size="lg"><Link href={href(lead.slug)} aria-label={`${t("View this Collection")}: ${lead.title}`}>{t("View this Collection")}<ButtonArrow /></Link></Button><span>{entries(lead.count)}</span></div>
        {more.length > 0 && <nav className="browse-collection__more" aria-label={t("More collections")}>
          <ul role="list" className="browse-index">
            {more.map(collection => <li key={collection.slug}><Link href={href(collection.slug)}><span>{collection.title}</span><span>{entries(collection.count)}</span></Link></li>)}
            <li><Link href={localePath("/collections", locale)}><span>{t("All Collections")}</span></Link></li>
          </ul>
        </nav>}
      </div>
    </div>
  </section>
}

/**
 * The hub below the hero and category index: a static starting band, looping
 * rows, a numbered row, a collection band, then the catalog in numbers.
 */
export function BrowseRowList({ rows, total, collections, ...directory }: { rows: BrowseRows; total: number; collections?: HubCollections } & Directory) {
  const { t, locale } = useI18n()
  const { returnTo, hrefFor, onDirectory } = directory
  const shelves = rows.categories.filter(row => !starterCategories.includes(row.id))
  const category = (row: BrowseRows["categories"][number], variant?: "wide") => <BrowseRow key={row.id} id={row.id} title={t(row.title)} summary={t(row.summary)} total={row.total} entries={row.entries} returnTo={returnTo} variant={variant}
    seeAll={<SeeAll href={hrefFor({ category: row.id })} label={t("See all {count} in {title}", { count: row.total, title: t(row.title) })} onOpen={() => onDirectory({ category: row.id })}>{t("See all")}</SeeAll>} />
  const stats = [[rows.stats.projects, "Projects"], [rows.categories.length, "Categories"], [rows.stats.demos, "Live demos"], [rows.stats.videos, "Videos"]] as const
  return <div className="catalog-browse">
    <StartBand panels={rows.categories.filter(row => starterCategories.includes(row.id))} {...directory} />
    {rows.recent.length > 0 && <BrowseRow id="recent" title={t("Recently updated")} summary={t("New and freshly updated projects across every category.")} entries={rows.recent} returnTo={returnTo}
      seeAll={<SeeAll href={hrefFor({ sort: "updated" })} label={`${t("See all")}: ${t("Recently updated")}`} onOpen={() => onDirectory({ sort: "updated" })}>{t("See all")}</SeeAll>} />}
    {rows.popular.length > 0 && <BrowseRow id="popular" variant="ranked" title="Popular Use Cases" summary={t("Practical Voice AI demos to try, then build.")} entries={rows.popular} returnTo={returnTo}
      seeAll={<Button asChild variant="outline" size="sm"><Link href={localePath("/collections/popular-use-cases", locale)} aria-label={`${t("View this Collection")}: Popular Use Cases`}>{t("See all")}</Link></Button>} />}
    {shelves.slice(0, 2).map(row => category(row))}
    {collections && <CollectionBand collections={collections} />}
    {shelves.slice(2).map(row => category(row, row.id === "games-entertainment" ? "wide" : undefined))}
    <section className="shell browse-close" aria-label={t("Browse all")}>
      <dl className="browse-stats">{stats.map(([value, label]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>
      <Button asChild size="lg" wrap><a href={hrefFor()} onClick={event => { if (plainClick(event)) { event.preventDefault(); onDirectory() } }}>{t("Browse all {count} projects", { count: total })}<ButtonArrow /></a></Button>
    </section>
  </div>
}
