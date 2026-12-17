"use client"

import { createContext, useContext, useEffect, useMemo, useRef, type ComponentProps } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { ButtonGroup } from "./button-group"
import { IconButton } from "./icon-button"

type SpotlightState = { index: number; count: number; select: (index: number) => void }
const SpotlightContext = createContext<SpotlightState | null>(null)

function useSpotlight() {
  const spotlight = useContext(SpotlightContext)
  if (!spotlight) throw new Error("Spotlight parts must be used within <Spotlight>")
  return spotlight
}

/**
 * One featured item at a time, chosen by its visitor. The owner renders the
 * selected item; the picker and previous/next pair only change `index`. It
 * never advances on its own and stops at either end.
 */
function Spotlight({ index, count, onIndexChange, className, ...props }: ComponentProps<"section"> & { index: number; count: number; onIndexChange: (index: number) => void }) {
  const state = useMemo(() => ({ index, count, select: (next: number) => { if (next >= 0 && next < count && next !== index) onIndexChange(next) } }), [index, count, onIndexChange])
  return <SpotlightContext.Provider value={state}>
    <section data-slot="spotlight" className={cn("ag-spotlight", className)} {...props} />
  </SpotlightContext.Provider>
}

/** Previous/next stay focusable at either end, so keyboard focus is never dropped. */
function SpotlightControls({ previousLabel, nextLabel, className }: { previousLabel: string; nextLabel: string; className?: string }) {
  const { index, count, select } = useSpotlight()
  return <ButtonGroup data-slot="spotlight-controls" className={cn("ag-spotlight-controls", className)}>
    <IconButton variant="outline" label={previousLabel} aria-disabled={index === 0 || undefined} onClick={() => select(index - 1)}><ChevronLeft aria-hidden="true" /></IconButton>
    <IconButton variant="outline" label={nextLabel} aria-disabled={index === count - 1 || undefined} onClick={() => select(index + 1)}><ChevronRight aria-hidden="true" /></IconButton>
  </ButtonGroup>
}

/** Thumbnail choices for every item. A single-row picker keeps the selection in view. */
function SpotlightPicker({ className, ...props }: ComponentProps<"ul">) {
  const { index } = useSpotlight()
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const element = list.current
    const item = element?.children[index] as HTMLElement | undefined
    if (!element || !item || element.scrollWidth <= element.clientWidth) return
    const frame = element.getBoundingClientRect(), box = item.getBoundingClientRect()
    const shift = box.left < frame.left ? box.left - frame.left - 16 : box.right > frame.right ? box.right - frame.right + 16 : 0
    if (shift) element.scrollBy({ left: shift, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
  }, [index])
  return <ul ref={list} role="list" data-slot="spotlight-picker" className={cn("ag-spotlight-picker", className)} {...props} />
}

function SpotlightPickerItem({ index, label, className, children, ...props }: Omit<ComponentProps<"button">, "type"> & { index: number; label: string }) {
  const spotlight = useSpotlight()
  const selected = spotlight.index === index
  return <li data-slot="spotlight-picker-item">
    <button type="button" className={cn("ag-spotlight-thumb", className)} aria-label={label} aria-current={selected ? "true" : undefined} onClick={() => spotlight.select(index)} {...props}>{children}</button>
  </li>
}

export { Spotlight, SpotlightControls, SpotlightPicker, SpotlightPickerItem }
