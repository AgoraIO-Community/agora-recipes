"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type RefObject } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { ButtonGroup } from "./button-group"
import { IconButton } from "./icon-button"

type Edges = { start: boolean; end: boolean }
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
  const [edges, setEdges] = useState<Edges>({ start: true, end: true })

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const measure = () => {
      const offset = Math.abs(element.scrollLeft)
      const start = offset <= 1
      const end = offset >= element.scrollWidth - element.clientWidth - 1
      setEdges(current => current.start === start && current.end === end ? current : { start, end })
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

/** Previous/next stay focusable at either end, so keyboard focus is never dropped. */
function ShelfControls({ previousLabel, nextLabel, className }: { previousLabel: string; nextLabel: string; className?: string }) {
  const { edges, step } = useShelf()
  return <ButtonGroup data-slot="shelf-controls" className={cn("ag-shelf-controls", className)}>
    <IconButton variant="outline" label={previousLabel} aria-disabled={edges.start || undefined} onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></IconButton>
    <IconButton variant="outline" label={nextLabel} aria-disabled={edges.end || undefined} onClick={() => step(1)}><ChevronRight aria-hidden="true" /></IconButton>
  </ButtonGroup>
}

function ShelfViewport({ className, ...props }: ComponentProps<"ul">) {
  const { viewport } = useShelf()
  return <ul ref={viewport} role="list" data-slot="shelf-viewport" className={cn("ag-shelf-viewport", className)} {...props} />
}

function ShelfItem({ className, ...props }: ComponentProps<"li">) {
  return <li data-slot="shelf-item" className={cn("ag-shelf-item", className)} {...props} />
}

export { Shelf, ShelfHeader, ShelfHeading, ShelfActions, ShelfControls, ShelfViewport, ShelfItem }
