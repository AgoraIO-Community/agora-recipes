"use client"

import { AttributionLink } from "@/components/attribution-link"
import { useI18n } from "@/components/locale-provider"
import { useState, type ReactNode } from "react"
import Image from "next/image"
import { MonitorPlay, Play } from "lucide-react"
import { GlassSurface } from "@/components/design-system/glass-surface"
import { DialogTrigger } from "@/components/ui/dialog"
import { RecipeVideoDialog } from "@/components/recipe-video-dialog"
import { RecipeGeneratedCover } from "@/components/recipe-generated-cover"
import type { RecipeSummary } from "@/lib/recipe-discovery"

/** The labelled glass Demo action that sits on the cover; the cover keeps its own target. */
function DemoAction() {
  const { t } = useI18n()
  return <GlassSurface material="liquid" className="detail-preview__action ag-floating-control"><MonitorPlay aria-hidden="true" />{t("Try demo")}</GlassSurface>
}

export function RecipePreview({ recipe }: { recipe: RecipeSummary }) {
  const { t } = useI18n()
  const [failed, setFailed] = useState(false)
  const media = recipe.showcase
  // Without project media, a Demo still gets the generated cover as its entry point.
  if (!media && !recipe.demoUrl) return null
  const image = !failed && media?.thumbnail
  if (!image && !media?.videoUrl && !recipe.demoUrl) return null
  const title = media?.compactTitle ?? media?.title ?? recipe.title
  const cover = <>
    {image ? <Image src={image} alt={media?.thumbnailAlt ?? ""} width={1600} height={900} loading="eager" style={{ objectPosition: media?.thumbnailOrigin }} onError={() => setFailed(true)} /> : <RecipeGeneratedCover recipe={recipe} title={title} />}
    {media?.videoUrl ? <GlassSurface material="liquid" className="detail-preview__action ag-floating-control"><Play fill="currentColor" aria-hidden="true" />{media.videoDuration}</GlassSurface>
      : recipe.demoUrl && <DemoAction />}
  </>
  const demoLink = (className: string, children: ReactNode) => <AttributionLink className={className} href={recipe.demoUrl!} data-material="demo" target="_blank" rel="noreferrer" aria-label={t("Try {title} demo (opens in a new tab)", { title })}>{children}</AttributionLink>
  return <section id="demo" className="detail-preview" aria-label={t("{title} demo preview", { title })}>
    <RecipeVideoDialog recipe={recipe}>
      <div className="detail-preview__frame">
        {media?.videoUrl ? <DialogTrigger asChild><button type="button" className="detail-preview__cover" aria-label={t("Watch {title} demo", { title })}>{cover}</button></DialogTrigger>
          : recipe.demoUrl ? demoLink("detail-preview__cover", cover)
          : <div className="detail-preview__cover">{cover}</div>}
        {/* With a video, the Demo is a separate sibling target on the cover's other corner. */}
        {media?.videoUrl && recipe.demoUrl && demoLink("detail-preview__demo", <DemoAction />)}
      </div>
    </RecipeVideoDialog>
  </section>
}
