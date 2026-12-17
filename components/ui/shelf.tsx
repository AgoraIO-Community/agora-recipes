"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type RefObject } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { GlassSurface } from "@/components/design-system/glass-surface"

type Edges = { start: boolean; end: boolean; measured?: boolean }
type ShelfState = { viewport: RefObject<HTMLUListElement | null>; edges: Edges; step: (direction: -1 | 1) => void }
const ShelfContext = createContext<ShelfState | null>(null)

function useShelf() {
  const shelf = useContext(ShelfContext)
  if (!shelf) throw new Error("Shelf parts must be used within <Shelf>")
  return shelf
}

/**
 * One horizontally scrolling row. The native scroller owns touch, trackpad and
 * keyboard focus scrolling; it only ever moves in response to the visitor.
 */
function Shelf({ className, ...props }: ComponentProps<"section">) {
  const viewport = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState<Edges>({ start: true, end: false })

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const measure = () => {
      const offset = Math.abs(element.scrollLeft)
      const start = offset <= 1
      const end = offset >= element.scrollWidth - element.clientWidth - 1
      setEdges(current => current.measured && current.start === start && current.end === end ? current : { start, end, measured: true })
    }
    // Observation reports the first measurement; item changes report the next.
    const resize = new ResizeObserver(measure)
    const observe = () => { resize.disconnect(); resize.observe(element); for (const item of element.children) resize.observe(item) }
    const items = new MutationObserver(observe)
    observe()
    items.observe(element, { childList: true })
    // Keyboard focus on a clipped item brings the whole item to the row's start.
    const reveal = (event: FocusEvent) => {
      const target = event.target as HTMLElement
      const item = target.closest<HTMLElement>("[data-slot=shelf-item]")
      if (!item || !target.matches(":focus-visible")) return
      const inset = Number.parseFloat(getComputedStyle(element).scrollPaddingInlineStart) || 0
      const frame = element.getBoundingClientRect(), box = item.getBoundingClientRect()
      if (box.left >= frame.left + inset - 1 && box.right <= frame.right - inset + 1) return
      item.scrollIntoView({ inline: "start", block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })
    }
    element.addEventListener("scroll", measure, { passive: true })
    element.addEventListener("focusin", reveal)
    return () => { resize.disconnect(); items.disconnect(); element.removeEventListener("scroll", measure); element.removeEventListener("focusin", reveal) }
  }, [])

  const step = useCallback((direction: -1 | 1) => {
    const element = viewport.current
    if (!element) return
    const style = getComputedStyle(element)
    const page = element.clientWidth - 2 * (Number.parseFloat(style.scrollPaddingInlineStart) || 0)
    // Advance by the items that fit whole, so a clipped item is next to lead the row.
    const [first, second] = element.children as HTMLCollectionOf<HTMLElement>
    const width = first?.offsetWidth || page
    const pitch = second ? Math.abs(second.offsetLeft - first.offsetLeft) : width
    element.scrollBy({
      left: direction * (style.direction === "rtl" ? -1 : 1) * Math.max(1, Math.floor((page + pitch - width) / pitch)) * pitch,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    })
  }, [])

  const state = useMemo(() => ({ viewport, edges, step }), [edges, step])
  return <ShelfContext.Provider value={state}>
    <section data-slot="shelf" data-scrollable={!(edges.start && edges.end)} className={cn("ag-shelf", className)} {...props} />
  </ShelfContext.Provider>
}

function ShelfHeader({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="shelf-header" className={cn("ag-shelf-header", className)} {...props} />
}

function ShelfHeading({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="shelf-heading" className={cn("ag-shelf-heading", className)} {...props} />
}

function ShelfActions({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="shelf-actions" className={cn("ag-shelf-actions", className)} {...props} />
}

/**
 * Row-height previous/next action over one edge of the row. At that end it is
 * `aria-disabled` and hidden from pointers, yet stays in the tab order so
 * keyboard focus is never dropped.
 */
function ShelfArrow({ direction, label }: { direction: -1 | 1; label: string }) {
  const { edges, step } = useShelf()
  const ended = direction < 0 ? edges.start : edges.end
  const Icon = direction < 0 ? ChevronLeft : ChevronRight
  return <button type="button" data-slot="shelf-arrow" data-direction={direction < 0 ? "previous" : "next"} className="ag-shelf-arrow" aria-label={label} aria-disabled={ended || undefined} onClick={() => { if (!ended) step(direction) }}>
    <GlassSurface material="liquid" className="ag-floating-control ag-shelf-arrow__glass"><Icon aria-hidden="true" /></GlassSurface>
  </button>
}

/**
 * The native snap scroller inside its frame. The frame fades each clipped edge
 * and carries the overlaid previous/next actions, named for the row. The
 * actions need script to scroll, so they mount with the first measurement.
 */
function ShelfViewport({ className, previousLabel, nextLabel, children, ...props }: ComponentProps<"ul"> & { previousLabel: string; nextLabel: string }) {
  const { viewport, edges } = useShelf()
  return <div data-slot="shelf-frame" className="ag-shelf-frame" data-start={edges.start} data-end={edges.end}>
    {edges.measured && <ShelfArrow direction={-1} label={previousLabel} />}
    <ul ref={viewport} role="list" data-slot="shelf-viewport" className={cn("ag-shelf-viewport", className)} {...props}>{children}</ul>
    {edges.measured && <ShelfArrow direction={1} label={nextLabel} />}
  </div>
}

function ShelfItem({ className, ...props }: ComponentProps<"li">) {
  return <li data-slot="shelf-item" className={cn("ag-shelf-item", className)} {...props} />
}

export { Shelf, ShelfHeader, ShelfHeading, ShelfActions, ShelfViewport, ShelfItem }
