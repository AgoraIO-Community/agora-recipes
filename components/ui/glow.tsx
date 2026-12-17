"use client"

import type { ComponentProps, PointerEvent } from "react"
import { cn } from "@/lib/utils"

/**
 * Pointer light. A surface marked `data-glow` receives the mouse position as
 * `--glow-x` / `--glow-y`; a `<Glow />` inside it, or the surface's own
 * styles, draw a soft light there on hover. Nothing moves: only light changes.
 * Attach `glowPointer` to one ancestor (or use `<GlowArea>`) rather than to
 * every surface.
 */
export function glowPointer(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse") return
  const surface = (event.target as Element).closest<HTMLElement>("[data-glow]")
  if (!surface) return
  const box = surface.getBoundingClientRect()
  surface.style.setProperty("--glow-x", `${Math.round(event.clientX - box.left)}px`)
  surface.style.setProperty("--glow-y", `${Math.round(event.clientY - box.top)}px`)
}

export function GlowArea({ onPointerMove, ...props }: ComponentProps<"div">) {
  return <div data-slot="glow-area" onPointerMove={event => { glowPointer(event); onPointerMove?.(event) }} {...props} />
}

/** The light itself: `edge` traces the surface's border, otherwise it washes the surface. */
export function Glow({ edge = false, className }: { edge?: boolean; className?: string }) {
  return <span data-slot="glow" data-edge={edge || undefined} className={cn("ag-glow", className)} aria-hidden="true" />
}
