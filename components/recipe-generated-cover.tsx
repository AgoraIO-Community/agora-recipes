"use client"

import type { CSSProperties } from "react"
import type { RecipeSummary } from "@/lib/recipe-discovery"

// Capabilities shared by most of a category say nothing about one recipe.
const categoryTerms = new Set(["Conversational AI", "Voice Agent", "Agora RTC"])
const styles = ["mark", "code", "sticker"] as const

function hash(slug: string) {
  let value = 2166136261
  for (const char of slug) value = Math.imul(value ^ char.charCodeAt(0), 16777619)
  value ^= value >>> 15
  return Math.imul(value, 2246822519) >>> 0
}

function styleFor(slug: string, title: string) {
  const mixed = hash(slug)
  const style = styles[mixed % styles.length]
  // The code layout gives the name under half the frame; long names take a wider layout.
  return style === "code" && title.length > 23 ? (mixed & 2 ? "mark" : "sticker") : style
}

// Tile posters draw one of four motifs in one of six hues, both from the slug,
// so a row of entries without images does not repeat one panel.
const motifs = ["rings", "bars", "dots", "beam"] as const
const hues = [215, 268, 178, 32, 345, 238]

// Poster drawn from recipe metadata for entries without a usable project image.
// It behaves like media: fixed colors in both themes and scaled with the frame.
// It is decorative; the surrounding link and the card heading carry the name.
// `tile` is the poster for browse rows and thumbnails: a distinguishing
// capability over a motif, legible at a fraction of a card's width.
export function RecipeGeneratedCover({ recipe, title, variant = "poster" }: { recipe: RecipeSummary; title: string; variant?: "poster" | "tile" }) {
  if (variant === "tile") {
    const mixed = hash(recipe.slug)
    // The card beneath carries the name; the poster shows what sets the entry apart.
    const feature = recipe.capabilities.find(value => !categoryTerms.has(value) && !recipe.platforms.includes(value)) ?? recipe.platforms[0] ?? title
    return <span className="recipe-generated-cover" data-style="tile" data-motif={motifs[mixed % motifs.length]} style={{ "--hue": hues[(mixed >>> 4) % hues.length] } as CSSProperties} aria-hidden="true">
      {recipe.platforms[0] && recipe.platforms[0] !== feature && <span className="recipe-generated-cover__label">{recipe.platforms[0]}</span>}
      <span className="recipe-generated-cover__name" data-length={feature.length <= 12 ? "short" : feature.length <= 22 ? "medium" : "long"}>{feature}</span>
    </span>
  }
  const style = styleFor(recipe.slug, title)
  const features = recipe.capabilities.filter(value => !categoryTerms.has(value) && value.toLowerCase() !== title.toLowerCase()).slice(0, 2)
  const name = <span className="recipe-generated-cover__name" data-length={title.length <= 14 ? "short" : title.length <= 24 ? "medium" : "long"}>{title}</span>
  const tags = features.length > 0 && <span className="recipe-generated-cover__tags">{features.map(value => <span key={value}>{value}</span>)}</span>
  return <span className="recipe-generated-cover" data-style={style} aria-hidden="true">
    {style === "sticker" ? <span className="recipe-generated-cover__sticker">{name}</span> : style === "code" ? <span className="recipe-generated-cover__panel">{name}{tags}</span> : name}
    {style !== "code" && tags}
    {style === "mark" && <span className="recipe-generated-cover__mark" />}
    {style === "code" && <span className="recipe-generated-cover__code">
      <span><i>recipe</i>: <b>{recipe.slug}</b></span>
      <span><i>category</i>: {recipe.tags.includes("voice-ai") ? "voice-ai" : "rtc"}</span>
      <span><i>platforms</i>: [{recipe.platforms.slice(0, 2).join(", ")}]</span>
      <span><i>difficulty</i>: {recipe.difficulty}</span>
      <span><i>author</i>: <b>{recipe.author}</b></span>
    </span>}
  </span>
}
