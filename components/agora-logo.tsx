import Image from "next/image"
import { cn } from "@/lib/utils"

/**
 * Agora brand mark from `public/agora-icon-rgb-blue-v2.svg`.
 * Decorative — the parent <Link> carries the accessible label.
 * The header shows it above the fold, so it loads eagerly; SVG needs no optimization.
 * width/height are the SVG's intrinsic size (aspect ratio only); `.agora-wordmark` sets the rendered size.
 */
export function AgoraLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/agora-wordmark.svg"
      alt=""
      className={cn("agora-wordmark shrink-0", className)}
      aria-hidden="true"
      width={1000}
      height={343}
      loading="eager"
      unoptimized
    />
  )
}
