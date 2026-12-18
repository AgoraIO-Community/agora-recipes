"use client"

import { demoLinkProps } from "@/lib/demo-link"
import { AttributionLink } from "@/components/attribution-link"
import { useI18n } from "@/components/locale-provider"
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import Link from "next/link"
import Image from "next/image"
import { Play } from "lucide-react"
import { DialogTrigger } from "@/components/ui/dialog"
import { RecipeVideoDialog } from "@/components/recipe-video-dialog"
import { RecipeAuthor } from "@/components/recipe-author"
import { RecipeGeneratedCover } from "@/components/recipe-generated-cover"
import { GlassSurface } from "@/components/design-system/glass-surface"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Glow } from "@/components/ui/glow"
import { IconButton } from "@/components/ui/icon-button"
import { ButtonGroup } from "@/components/ui/button-group"
import type { RecipeSummary } from "@/lib/recipe-discovery"
import { localePath } from "@/lib/locales"
import { cn } from "@/lib/utils"
import { videoSource } from "@/lib/video"

function prefersExplicitPlayback() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return connection?.saveData === true || window.matchMedia("(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce)").matches
}

export function RecipeCover({ recipe, title, href, loading, poster = "poster" }: { recipe: RecipeSummary; title: string; href: string; loading?: "eager" | "lazy"; poster?: "poster" | "tile" }) {
  const { t } = useI18n()
  const [imageFailed, setImageFailed] = useState(false)
  const [preview, setPreview] = useState(false)
  const [playing, setPlaying] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const hovered = useRef(false)
  const media = recipe.showcase
  const source = media?.videoUrl ? videoSource(media.videoUrl) : undefined
  const videoUrl = source?.kind === "file" ? source.url : undefined
  const stopPreview = useCallback(() => {
    hovered.current = false
    clearTimeout(hoverTimer.current)
    video.current?.pause()
    setPreview(false)
    setPlaying(false)
  }, [])

  useEffect(() => {
    if (!videoUrl) return
    const visibility = () => { if (document.hidden) stopPreview() }
    document.addEventListener("visibilitychange", visibility)
    return () => {
      hovered.current = false
      clearTimeout(hoverTimer.current)
      document.removeEventListener("visibilitychange", visibility)
    }
  }, [videoUrl, stopPreview])

  useEffect(() => {
    const player = video.current
    if (!preview || !player) return
    player.muted = true
    return () => {
      player.pause()
      player.removeAttribute("src")
      player.load()
    }
  }, [preview, videoUrl])

  function startPreview(event: PointerEvent<HTMLDivElement>) {
    if (hovered.current || !videoUrl || event.pointerType !== "mouse" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches || prefersExplicitPlayback()) return
    hovered.current = true
    setPreview(true)
    clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => {
      const player = video.current
      if (!hovered.current || !player) return
      if (prefersExplicitPlayback()) { stopPreview(); return }
      void player.play().catch(() => { if (hovered.current && video.current === player) stopPreview() })
    }, 2000)
  }
  const cover = <div className="recipe-cover" data-preview={playing ? "playing" : preview ? "loading" : undefined} style={media?.thumbnailScale || media?.thumbnailOrigin ? { "--thumbnail-scale": media.thumbnailScale ?? 1, "--thumbnail-origin": media.thumbnailOrigin ?? "50% 50%" } as CSSProperties : undefined}>
    {imageFailed || !media?.thumbnail || media.generatedCover ? <RecipeGeneratedCover recipe={recipe} title={title} variant={poster} /> : <Image src={media.thumbnail} alt={media.thumbnailAlt} width={1600} height={840} loading={loading ?? (recipe.recommendedOrder !== undefined ? "eager" : "lazy")} className="recipe-cover__image" onError={() => setImageFailed(true)} />}
    {preview && videoUrl && <video ref={video} src={videoUrl} className="recipe-cover__video" muted loop playsInline preload="metadata" aria-hidden="true" onPlaying={() => { if (hovered.current) setPlaying(true) }} onError={stopPreview} />}
    {media?.videoUrl && <Badge className="recipe-cover__label recipe-cover__duration ag-overlay">{media.videoDuration || t("Video")}</Badge>}
    {recipe.demoUrl && !media?.videoUrl && <Badge className="recipe-cover__label recipe-cover__demo ag-overlay" aria-hidden="true">{t("Open demo")}</Badge>}
    {media?.videoUrl && <span className="recipe-cover__play" aria-hidden="true"><span className="recipe-cover__play-control"><GlassSurface material="liquid" className="ag-floating-control recipe-cover__play-material" /><Play fill="currentColor" className="recipe-cover__play-icon" /><span className="recipe-cover__play-caption"><Play fill="currentColor" /><span>{t("Watch video")}</span></span></span></span>}
  </div>
  return <div className="recipe-cover-frame" data-glow data-has-demo={Boolean(recipe.demoUrl) || undefined} onPointerEnter={startPreview} onPointerLeave={stopPreview} onPointerDown={stopPreview} onClick={stopPreview}>
    {recipe.isPicked && <Badge variant="announcement" shape="ribbon" className="recipe-cover__pick">FEATURED</Badge>}
    {media?.videoUrl ? <DialogTrigger asChild><button type="button" className="recipe-cover-link" data-cover-action="video" aria-label={t("Watch {title} video", { title })}>{cover}</button></DialogTrigger> : recipe.demoUrl ? <AttributionLink href={recipe.demoUrl} className="recipe-cover-link" data-material="demo" {...demoLinkProps} aria-label={t("Try {title} demo (opens in a new tab)", { title })}>{cover}</AttributionLink> : <Link prefetch={false} href={href} className="recipe-cover-link" aria-label={t("Open {title} recipe", { title })}>{cover}</Link>}
    <Glow edge />
    {media?.videoUrl && recipe.demoUrl && <AttributionLink href={recipe.demoUrl} className="recipe-cover__demo-action" data-material="demo" {...demoLinkProps} aria-label={t("Try {title} demo (opens in a new tab)", { title })}><Badge className="ag-overlay">{t("Open demo")}</Badge></AttributionLink>}
  </div>
}

export function RecipeCard({ recipe, compact = false, returnTo, loading }: { recipe: RecipeSummary; compact?: boolean; returnTo?: string; loading?: "eager" | "lazy" }) {
  const { t, locale } = useI18n()
  const href = localePath(`/recipes/${recipe.slug}`, locale) + (returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : "")
  const media = recipe.showcase
  const featured = Boolean(media && recipe.recommendedOrder !== undefined)
  const title = media?.compactTitle ?? media?.title ?? recipe.title
  const label = media?.labels.find(value => recipe.platforms.includes(value)) ?? media?.labels[0] ?? recipe.platforms[0]
  const previewActions = (recipe.demoUrl || compact && media?.videoUrl) && <ButtonGroup className="recipe-card-actions" aria-label={t("Available materials")}>
    {compact && media?.videoUrl && <DialogTrigger asChild><IconButton size="icon-sm" label={t("Watch {title} video", { title })}><Play aria-hidden="true" /></IconButton></DialogTrigger>}
    {recipe.demoUrl && <Button asChild variant="link" size="sm" className="recipe-demo-link"><AttributionLink href={recipe.demoUrl} data-material="demo" {...demoLinkProps} aria-label={t("Try {title} demo (opens in a new tab)", { title })}><span className="recipe-demo-link__full">{t("Try demo")}</span><span className="recipe-demo-link__compact">{t("Demo")}</span></AttributionLink></Button>}
  </ButtonGroup>

  const topicLink = recipe.isPopularUseCase && <Button asChild variant="link" size="sm" edge wrap className="recipe-topic-link"><Link prefetch={false} href={localePath("/collections/popular-use-cases", locale)}>Popular Use Cases</Link></Button>

  const technology = <div className="recipe-technologies" role="group" aria-label={t("Technology and difficulty")}>{recipe.platforms.slice(0, 2).map(value => <span key={value}>{value}</span>)}{recipe.platforms.length > 2 && <span>+{recipe.platforms.length - 2}</span>}{recipe.difficulty && <span className="recipe-technologies__difficulty">{t(recipe.difficulty)}</span>}{compact && topicLink}</div>

  if (compact) return <RecipeVideoDialog recipe={recipe} detailHref={href}>
    <article className="recipe-result" data-recipe-slug={recipe.slug} data-compact>
      <div className="recipe-result__content">
        <Link prefetch={false} href={href} className="recipe-result__details" aria-label={t("Open {title} recipe", { title })}><h3>{title}</h3><p data-guide-excerpt={recipe.searchExcerpt ? true : undefined}>{recipe.searchExcerpt ? <><span>{t("Guide excerpt")}: </span>{recipe.searchExcerpt}</> : media?.compactSummary ?? recipe.tagline}</p></Link>
        {technology}
      </div>
      <div className="recipe-result__byline"><RecipeAuthor name={recipe.author} />{previewActions}</div>
    </article>
  </RecipeVideoDialog>


  return <RecipeVideoDialog recipe={recipe} detailHref={href}>
    <article className={cn("showcase-card", !featured && "showcase-card--directory")} data-recipe-slug={recipe.slug} data-recommended={recipe.recommendedOrder !== undefined || undefined}>
      <RecipeCover recipe={recipe} title={title} href={href} loading={loading} />
      <div className="showcase-card__body">
        <Link prefetch={false} href={href} className="showcase-card__details" aria-label={t("Open {title} recipe", { title })}>
          <h3><span>{title}</span></h3>
          <p className="showcase-card__summary" data-guide-excerpt={recipe.searchExcerpt ? true : undefined}>{recipe.searchExcerpt ? <><span>{t("Guide excerpt")}: </span>{recipe.searchExcerpt}</> : media?.compactSummary ?? recipe.tagline}</p>
        </Link>
        {(!featured || recipe.isPopularUseCase) && technology}
        <div className="showcase-card__footer"><RecipeAuthor name={recipe.author} />{recipe.isPopularUseCase ? topicLink : featured && label && <Badge>{t(label)}</Badge>}{previewActions}</div>
      </div>
    </article>
  </RecipeVideoDialog>
}
