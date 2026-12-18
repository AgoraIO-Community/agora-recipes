"use client"

import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { BookOpen, FolderOpen, MonitorPlay, Play } from "lucide-react"
import { demoLinkProps } from "@/lib/demo-link"
import { AttributionLink } from "@/components/attribution-link"
import { useI18n } from "@/components/locale-provider"
import { RecipeAuthor } from "@/components/recipe-author"
import { RecipeGeneratedCover } from "@/components/recipe-generated-cover"
import { RecipeTile } from "@/components/recipe-tile"
import { RecipeVideoDialog } from "@/components/recipe-video-dialog"
import { Button, ButtonArrow } from "@/components/ui/button"
import { DialogTrigger } from "@/components/ui/dialog"
import { Glow } from "@/components/ui/glow"
import { Shelf, ShelfActions, ShelfHeader, ShelfHeading, ShelfItem, ShelfPages, ShelfViewport } from "@/components/ui/shelf"
import { Spotlight, SpotlightControls, SpotlightNext, SpotlightPlayPause, SpotlightProgress, type SpotlightReason } from "@/components/ui/spotlight"
import { localePath } from "@/lib/locales"
import { starterCategories, type browseRows, type RecipeSummary } from "@/lib/recipe-discovery"
import type { HubCollection } from "@/lib/showcase"

type BrowseRows = ReturnType<typeof browseRows>
export type DirectoryTarget = { category?: string; sort?: "updated"; platform?: string; capability?: string }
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

const platformMarks: Record<string, { mark: string; hue: number }> = {
  JavaScript: { mark: ".js", hue: 95 }, TypeScript: { mark: ".ts", hue: 250 }, iOS: { mark: ".swift", hue: 40 }, Android: { mark: ".kt", hue: 150 },
  Flutter: { mark: ".dart", hue: 225 }, "React Native": { mark: ".tsx", hue: 205 }, Python: { mark: ".py", hue: 80 }, Go: { mark: ".go", hue: 195 },
  "C#": { mark: ".cs", hue: 300 }, Rust: { mark: ".rs", hue: 55 }, visionOS: { mark: ".swift", hue: 275 },
}
const providerHues: Record<string, number> = { OpenAI: 160, Gemini: 265, Soniox: 215, "Fish Audio": 20 }

function HeroThumb({ recipe }: { recipe: RecipeSummary }) {
  const [failed, setFailed] = useState(false)
  const image = imageOf(recipe)
  return failed || !image
    ? <RecipeGeneratedCover recipe={recipe} title={titleOf(recipe)} variant="tile" />
    : <Image src={image} alt="" width={320} height={180} loading="lazy" style={{ objectPosition: recipe.showcase?.thumbnailOrigin }} onError={() => setFailed(true)} />
}

/** The project's own cover, edge to edge: a soft wash of it behind the sharp picture. */
function HeroBackdrop({ recipe, eager, entering }: { recipe: RecipeSummary; eager: boolean; entering: boolean }) {
  const [failed, setFailed] = useState(false)
  const image = failed ? undefined : imageOf(recipe)
  return <div className="browse-hero__backdrop" aria-hidden="true" data-entering={entering || undefined} style={{ "--hero-origin": recipe.showcase?.thumbnailOrigin ?? "50% 50%" } as CSSProperties}>
    {image ? <>
      <Image className="browse-hero__wash" src={image} alt="" width={320} height={180} loading="eager" />
      <Image className="browse-hero__picture" src={image} alt="" width={1600} height={900} loading="eager" fetchPriority={eager ? "high" : undefined} onError={() => setFailed(true)} />
    </> : <div className="browse-hero__poster"><RecipeGeneratedCover recipe={recipe} title={titleOf(recipe)} variant="tile" /></div>}
  </div>
}

const HERO_INTERVAL = 5500

/**
 * The cinematic hero: one featured project across the full width. It rotates
 * through the list, holding while the visitor hovers, focuses, pauses it or
 * watches a video; segments, previous/next and a swipe choose directly.
 */
export function BrowseHero({ entries, returnTo }: { entries: RecipeSummary[]; returnTo: string }) {
  const { t, locale } = useI18n()
  const [selected, setSelected] = useState(0)
  // The backdrop being replaced stays beneath the new one while it fades in.
  const [leaving, setLeaving] = useState<number | null>(null)
  // Only the visitor's own choices are announced; rotation stays quiet.
  const [announced, setAnnounced] = useState<number | null>(null)
  const [watching, setWatching] = useState(false)
  const index = Math.min(selected, Math.max(0, entries.length - 1))
  const next = entries[(index + 1) % Math.max(1, entries.length)]
  const upcoming = next && imageOf(next)
  useEffect(() => {
    if (leaving === null) return
    const timer = setTimeout(() => setLeaving(null), 700)
    return () => clearTimeout(timer)
  }, [leaving, index])
  // The next cover is ready before its turn.
  useEffect(() => {
    if (upcoming) new window.Image().src = upcoming
  }, [upcoming])
  if (!entries.length) return null
  const recipe = entries[index]
  const title = titleOf(recipe)
  const href = localePath(`/recipes/${recipe.slug}`, locale) + `?returnTo=${encodeURIComponent(returnTo)}`
  const video = recipe.showcase?.videoUrl
  const technology = [...recipe.platforms.slice(0, 2), ...(recipe.difficulty ? [t(recipe.difficulty)] : [])]
  const change = (target: number, reason: SpotlightReason) => { setLeaving(index); setSelected(target); setAnnounced(reason === "visitor" ? target : null) }
  const moved = leaving !== null
  return <Spotlight className="browse-hero ag-dark-scope" index={index} count={entries.length} onIndexChange={change} rotate={HERO_INTERVAL} hold={watching} aria-roledescription="carousel" aria-label={t("Featured projects")}>
    {leaving !== null && leaving !== index && entries[leaving] && <HeroBackdrop key={entries[leaving].slug} recipe={entries[leaving]} eager={false} entering={false} />}
    <HeroBackdrop key={recipe.slug} recipe={recipe} eager={index === 0} entering={moved} />
    <div className="shell browse-hero__content">
      <RecipeVideoDialog key={recipe.slug} recipe={recipe} detailHref={href} onOpenChange={setWatching}>
        <div className="browse-hero__copy" data-recipe-slug={recipe.slug} data-entering={moved || undefined} role="group" aria-roledescription="slide" aria-label={`${index + 1} / ${entries.length}`}>
          <h2><Link prefetch={false} href={href}>{title}</Link></h2>
          <p className="browse-hero__summary">{recipe.showcase?.compactSummary ?? recipe.tagline}</p>
          <div className="browse-hero__meta"><RecipeAuthor name={recipe.author} />{technology.length > 0 && <span>{technology.join(" · ")}</span>}</div>
          <div className="browse-hero__actions" role="group" aria-label={t("Available materials")}>
            {video && <DialogTrigger asChild><Button size="md" data-glow><Play aria-hidden="true" />{t("Watch video")}</Button></DialogTrigger>}
            {recipe.demoUrl && <Button asChild size="md" variant={video ? "outline" : "default"} data-glow={!video || undefined}><AttributionLink href={recipe.demoUrl} data-material="demo" {...demoLinkProps} aria-label={t("Try {title} demo (opens in a new tab)", { title })}><MonitorPlay aria-hidden="true" />{t("Try demo")}</AttributionLink></Button>}
            <Button asChild size="md" variant={video || recipe.demoUrl ? "outline" : "default"} data-glow={!video && !recipe.demoUrl || undefined}><Link prefetch={false} href={href}>{recipe.recipeUrl ? <BookOpen aria-hidden="true" /> : <FolderOpen aria-hidden="true" />}{t(recipe.recipeUrl ? "View recipe" : "View project")}</Link></Button>
          </div>
        </div>
      </RecipeVideoDialog>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announced !== null && entries[announced] ? t("Showing {title}, {index} of {count}", { title: titleOf(entries[announced]), index: announced + 1, count: entries.length }) : ""}</p>
      <div className="browse-hero__bar">
        <SpotlightControls className="browse-hero__steps" previousLabel={t("Previous featured project")} nextLabel={t("Next featured project")} />
        <SpotlightPlayPause pauseLabel={t("Pause rotation")} playLabel={t("Resume rotation")} />
        <SpotlightProgress className="browse-hero__progress" aria-label={t("Featured projects")} label={position => t("Show {title}", { title: titleOf(entries[position]) })} />
        {entries.length > 1 && <SpotlightNext className="browse-hero__next" label={t("Show {title}", { title: titleOf(next) })}>
          <span className="browse-hero__next-copy"><span>{t("Up next")}</span><span>{titleOf(next)}</span></span>
          <span className="browse-hero__next-thumb" key={next.slug}><HeroThumb recipe={next} /></span>
        </SpotlightNext>}
      </div>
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
      <ShelfActions><ShelfPages />{seeAll}</ShelfActions>
    </ShelfHeader>
    <ShelfViewport previousLabel={t("Previous in {title}", { title })} nextLabel={t("Next in {title}", { title })}>
      {entries.map((recipe, index) => <ShelfItem key={recipe.slug}>{variant === "ranked"
        ? <div className="browse-rank"><span className="browse-rank__number" aria-hidden="true" data-digits={String(index + 1).length}>{index + 1}</span><RecipeTile recipe={recipe} returnTo={returnTo} /></div>
        : <RecipeTile recipe={recipe} returnTo={returnTo} />}</ShelfItem>)}
    </ShelfViewport>
  </Shelf>
}

/**
 * Static strip: a tile for each SDK platform and each model provider. A tile
 * opens its one quickstart, or the directory filtered to its entries.
 */
function StartBand({ rows, returnTo, hrefFor, onDirectory }: { rows: BrowseRows } & Directory) {
  const { t, locale } = useI18n()
  const { platforms, providers } = rows.starters
  const category = (id: string) => rows.categories.find(row => row.id === id)
  const sdk = category("sdk-quickstarts"), models = category("model-starters")
  if (!sdk && !models) return null
  const projects = (count: number) => count === 1 ? t("1 project") : t("{count} projects", { count })
  const open = (target: DirectoryTarget) => ({ href: hrefFor(target), onClick: (event: MouseEvent) => { if (plainClick(event)) { event.preventDefault(); onDirectory(target) } } })
  const head = (row: BrowseRows["categories"][number]) => <header className="browse-start__head">
    <div><h3 id={`browse-${row.id}`} tabIndex={-1}>{t(row.title)}</h3><p>{t(row.summary)}</p></div>
    <SeeAll href={hrefFor({ category: row.id })} label={t("See all {count} in {title}", { count: row.total, title: t(row.title) })} onOpen={() => onDirectory({ category: row.id })}>{t("See all")}<span className="catalog-toolbar-count">{row.total}</span></SeeAll>
  </header>
  return <section className="shell browse-start" aria-labelledby="browse-start">
    <header className="browse-band-header">
      <h2 id="browse-start">{t("Start building")}</h2>
      <p>{t("Pick an SDK or a model and follow a working guide.")}</p>
    </header>
    {sdk && <section id={browseRowId(sdk.id)} className="browse-start__group" aria-labelledby={`browse-${sdk.id}`}>
      {head(sdk)}
      <ul role="list" className="browse-start__tiles">{platforms.map(tile => {
        const { mark, hue } = platformMarks[tile.platform] ?? { mark: tile.platform.slice(0, 2).toLowerCase(), hue: 235 }
        const content = <><Glow edge /><span className="start-tile__mark" aria-hidden="true">{mark}</span><span className="start-tile__name">{tile.platform}</span><span className="start-tile__meta">{tile.entry ? tile.entry.title : projects(tile.count)}</span></>
        const style = { "--tile-hue": hue } as CSSProperties
        return <li key={tile.platform} data-recipe-slug={tile.entry?.slug}>{tile.entry
          ? <Link prefetch={false} className="start-tile" data-glow style={style} href={localePath(`/recipes/${tile.entry.slug}`, locale) + `?returnTo=${encodeURIComponent(returnTo)}`}>{content}</Link>
          : <a className="start-tile" data-glow style={style} {...open({ category: sdk.id, platform: tile.platform })}>{content}</a>}</li>
      })}</ul>
    </section>}
    {models && <section id={browseRowId(models.id)} className="browse-start__group" aria-labelledby={`browse-${models.id}`}>
      {head(models)}
      <ul role="list" className="browse-start__tiles" data-kind="providers">{providers.map(tile => <li key={tile.label}>
        <a className="start-tile" data-glow style={{ "--tile-hue": providerHues[tile.label] ?? 235 } as CSSProperties} {...open({ category: models.id, capability: tile.capability })}>
          <Glow edge /><span className="start-tile__wordmark">{tile.label}</span><span className="start-tile__meta">{projects(tile.count)}<span aria-hidden="true"> · </span>{tile.platforms.join(" · ")}</span>
        </a>
      </li>)}</ul>
    </section>}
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
        <div className="browse-collection__action"><Button asChild size="md" data-glow><Link href={href(lead.slug)} aria-label={`${t("View this Collection")}: ${lead.title}`}>{t("View this Collection")}<ButtonArrow /></Link></Button><span>{entries(lead.count)}</span></div>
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
 * The hub below the hero and category index: the Start building strip, looping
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
    <StartBand rows={rows} {...directory} />
    {rows.recent.length > 0 && <BrowseRow id="recent" title={t("Recently updated")} summary={t("New and freshly updated projects across every category.")} entries={rows.recent} returnTo={returnTo}
      seeAll={<SeeAll href={hrefFor({ sort: "updated" })} label={`${t("See all")}: ${t("Recently updated")}`} onOpen={() => onDirectory({ sort: "updated" })}>{t("See all")}</SeeAll>} />}
    {rows.popular.length > 0 && <BrowseRow id="popular" variant="ranked" title="Popular Use Cases" summary={t("Practical Voice AI demos to try, then build.")} entries={rows.popular} returnTo={returnTo}
      seeAll={<Button asChild variant="outline" size="sm"><Link href={localePath("/collections/popular-use-cases", locale)} aria-label={`${t("View this Collection")}: Popular Use Cases`}>{t("See all")}</Link></Button>} />}
    {shelves.slice(0, 2).map(row => category(row))}
    {collections && <CollectionBand collections={collections} />}
    {shelves.slice(2).map(row => category(row, row.id === "games-entertainment" ? "wide" : undefined))}
    <section className="shell browse-close" aria-label={t("Browse all")}>
      <dl className="browse-stats">{stats.map(([value, label]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>
      <Button asChild size="md" wrap data-glow><a href={hrefFor()} onClick={event => { if (plainClick(event)) { event.preventDefault(); onDirectory() } }}>{t("Browse all {count} projects", { count: total })}<ButtonArrow /></a></Button>
    </section>
  </div>
}
