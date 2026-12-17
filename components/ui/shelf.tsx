"use client"

import { Children, cloneElement, createContext, isValidElement, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactElement, type RefObject } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { GlassSurface } from "@/components/design-system/glass-surface"

type Edges = { start: boolean; end: boolean; measured?: boolean }
type Pages = { count: number; current: number }
type ShelfState = { viewport: RefObject<HTMLUListElement | null>; edges: Edges; looping: boolean; pages: Pages; step: (direction: -1 | 1) => void }
const ShelfContext = createContext<ShelfState | null>(null)
// The gutter the row bleeds through. Its padding resolves to pixels; the matching
// scroll padding may stay a percentage expression.
const insetOf = (element: HTMLElement) => Number.parseFloat(getComputedStyle(element).paddingInlineStart) || 0
const motion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" as const : "smooth" as const

function useShelf() {
  const shelf = useContext(ShelfContext)
  if (!shelf) throw new Error("Shelf parts must be used within <Shelf>")
  return shelf
}

/**
 * One horizontally scrolling row. The native scroller owns touch, trackpad and
 * keyboard focus scrolling; it only ever moves in response to the visitor.
 *
 * `loop` wraps the row: once it nears the page, a copy of the items is added on
 * each side and the scroll position is recentred by one set width while the row
 * is at rest, so swiping or stepping never reaches an end. The row opens flush:
 * the copies before the first item stay invisible until the visitor moves the
 * row, so nothing peeks in at its start. The copies are hidden from assistive
 * technology and the tab order; they stay clickable, because the seam between
 * the last and first item is always on screen somewhere. A row whose items fit
 * does not loop.
 */
function Shelf({ className, loop = false, ...props }: ComponentProps<"section"> & { loop?: boolean }) {
  const viewport = useRef<HTMLUListElement>(null)
  const [edges, setEdges] = useState<Edges>({ start: true, end: false })
  const [looping, setLooping] = useState(false)
  const [moved, setMoved] = useState(false)
  const [pages, setPages] = useState<Pages>({ count: 1, current: 0 })
  const live = useRef(false)
  // Where the looping row first rests: its first item at the start.
  const home = useRef(0)
  // Scroll position before the copies arrived.
  const before = useRef(0)
  const pending = useRef<number | null>(null)

  // Width of one set of items: the distance between an item and its copy.
  const period = useCallback(() => {
    const element = viewport.current
    if (!element) return 0
    const items = element.children as HTMLCollectionOf<HTMLElement>, count = items.length / 3
    return Number.isInteger(count) && count > 0 ? items[2 * count].offsetLeft - items[count].offsetLeft : 0
  }, [])
  // Rest in the middle of the scroll range, leaving the most room either way.
  const recentre = useCallback(() => {
    const element = viewport.current, width = period()
    if (!element || !width) return
    const start = (element.scrollWidth - element.clientWidth - width) / 2
    const sets = Math.floor((element.scrollLeft - start) / width)
    if (sets) element.scrollLeft -= sets * width
  }, [period])

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    let idle: ReturnType<typeof setTimeout> | undefined, touching = false, engaged = false
    // Pages: how many steps of whole items the row holds, and which one leads.
    const paginate = () => {
      const first = element.querySelector<HTMLElement>(":scope > :not([data-clone])"), second = first?.nextElementSibling as HTMLElement | null
      const total = element.querySelectorAll(":scope > :not([data-clone])").length
      if (!first || !total) return
      const inset = insetOf(element)
      const width = first.offsetWidth, pitch = second ? Math.abs(second.offsetLeft - first.offsetLeft) || width : width
      const fit = Math.max(1, Math.floor((element.clientWidth - 2 * inset + pitch - width) / pitch))
      const count = Math.ceil(total / fit)
      const lead = Math.round((Math.abs(element.scrollLeft) - (first.offsetLeft - element.offsetLeft - inset)) / pitch)
      const item = live.current ? (lead % total + total) % total : Math.min(total - 1, Math.max(0, lead))
      const ended = !live.current && Math.abs(element.scrollLeft) >= element.scrollWidth - element.clientWidth - 1
      const current = ended ? count - 1 : Math.min(count - 1, Math.floor(item / fit))
      setPages(value => value.count === count && value.current === current ? value : { count, current })
    }
    const measure = () => {
      paginate()
      if (live.current) {
        // Widened until the items fit: the copies would repeat on screen.
        const set = period()
        if (set && set <= element.clientWidth - 2 * (insetOf(element))) setLooping(false)
        setEdges(current => current.measured && !current.start && !current.end ? current : { start: false, end: false, measured: true })
        return
      }
      const offset = Math.abs(element.scrollLeft)
      const start = offset <= 1
      const end = offset >= element.scrollWidth - element.clientWidth - 1
      setEdges(current => current.measured && current.start === start && current.end === end ? current : { start, end, measured: true })
    }
    const settle = () => {
      pending.current = null
      if (!live.current || touching) return
      // A keyboard-focused item keeps its place; the next step recentres instead.
      const focused = document.activeElement
      if (focused && element.contains(focused) && focused.matches(":focus-visible")) return
      recentre()
    }
    const scrolled = () => {
      measure()
      if (!live.current) { before.current = element.scrollLeft; return }
      // The copies before the first item appear once the visitor moves the row.
      if (Math.abs(element.scrollLeft - home.current) > 2) setMoved(true)
      // Copies share their images with the originals; load every copy once the
      // row moves so recentring never lands on an unloaded image.
      if (!engaged) { engaged = true; for (const image of element.querySelectorAll<HTMLImageElement>("img[loading=lazy]")) image.loading = "eager" }
      if (element.scrollLeft <= 1 || element.scrollLeft >= element.scrollWidth - element.clientWidth - 1) recentre()
      clearTimeout(idle)
      idle = setTimeout(settle, 140)
    }
    // Observation reports the first measurement; item changes report the next.
    const resize = new ResizeObserver(measure)
    const observe = () => { resize.disconnect(); resize.observe(element); for (const item of element.children) resize.observe(item) }
    const items = new MutationObserver(() => { engaged = false; observe() })
    observe()
    items.observe(element, { childList: true })
    // Keyboard focus on a clipped item brings the whole item to the row's start.
    const reveal = (event: FocusEvent) => {
      const target = event.target as HTMLElement
      const item = target.closest<HTMLElement>("[data-slot=shelf-item]")
      if (!item || !target.matches(":focus-visible")) return
      const inset = insetOf(element)
      const frame = element.getBoundingClientRect(), box = item.getBoundingClientRect()
      if (box.left >= frame.left + inset - 1 && box.right <= frame.right - inset + 1) return
      item.scrollIntoView({ inline: "start", block: "nearest", behavior: motion() })
    }
    const touch = () => { touching = true }
    const release = () => { touching = false; clearTimeout(idle); idle = setTimeout(settle, 140) }
    element.addEventListener("scroll", scrolled, { passive: true })
    element.addEventListener("focusin", reveal)
    element.addEventListener("touchstart", touch, { passive: true })
    element.addEventListener("touchend", release, { passive: true })
    element.addEventListener("touchcancel", release, { passive: true })
    // Copies mount as the row nears the page, before a visitor can reach it.
    const near = loop && "IntersectionObserver" in window ? new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting) || live.current) return
      const inset = insetOf(element)
      if (getComputedStyle(element).direction !== "rtl" && element.scrollWidth - inset > element.clientWidth + 1) setLooping(true)
    }, { rootMargin: "100% 0px" }) : undefined
    near?.observe(element)
    return () => {
      clearTimeout(idle); resize.disconnect(); items.disconnect(); near?.disconnect()
      element.removeEventListener("scroll", scrolled); element.removeEventListener("focusin", reveal)
      element.removeEventListener("touchstart", touch); element.removeEventListener("touchend", release); element.removeEventListener("touchcancel", release)
    }
  }, [loop, period, recentre])

  // The copies arrive before paint: move by one set so the same items stay in view.
  useLayoutEffect(() => {
    const element = viewport.current
    if (!element) return
    live.current = looping
    pending.current = null
    // Set rather than add: a browser that anchors scrolling has already moved it.
    if (looping) { home.current = period(); element.scrollLeft = before.current + home.current }
    else element.scrollLeft = 0
    setMoved(false)
  }, [looping, period])

  const step = useCallback((direction: -1 | 1) => {
    const element = viewport.current
    if (!element) return
    const style = getComputedStyle(element)
    const page = element.clientWidth - 2 * insetOf(element)
    // Advance by the items that fit whole, so a clipped item is next to lead the row.
    const first = element.querySelector<HTMLElement>(":scope > :not([data-clone])"), second = first?.nextElementSibling as HTMLElement | null
    const width = first?.offsetWidth || page
    const pitch = first && second ? Math.abs(second.offsetLeft - first.offsetLeft) : width
    const distance = direction * Math.max(1, Math.floor((page + pitch - width) / pitch)) * pitch
    if (!live.current) {
      element.scrollBy({ left: distance * (style.direction === "rtl" ? -1 : 1), behavior: motion() })
      return
    }
    setMoved(true)
    // Finish a step still in flight, then move to the equivalent position that
    // has room for this one.
    const set = period(), end = element.scrollWidth - element.clientWidth
    let from = pending.current ?? element.scrollLeft
    while (set && from + distance > end) from -= set
    while (set && from + distance < 0) from += set
    if (Math.abs(from - element.scrollLeft) > 1) element.scrollLeft = from
    pending.current = from + distance
    element.scrollTo({ left: pending.current, behavior: motion() })
  }, [period])

  const state = useMemo(() => ({ viewport, edges, looping, pages, step }), [edges, looping, pages, step])
  return <ShelfContext.Provider value={state}>
    <section data-slot="shelf" data-scrollable={!(edges.start && edges.end)} data-looping={looping || undefined} data-moved={looping && moved || undefined} className={cn("ag-shelf", className)} {...props} />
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
 * Quiet page markers for the row header: one short bar per step of whole
 * items, the current one lit. They follow scrolling, swiping and the
 * previous/next actions, and wrap with a looping row. Decorative: the list
 * already gives assistive technology its position. Absent when the items fit.
 */
function ShelfPages({ className }: { className?: string }) {
  const { pages, edges } = useShelf()
  if (!edges.measured || edges.start && edges.end || pages.count < 2) return null
  return <span data-slot="shelf-pages" className={cn("ag-shelf-pages", className)} aria-hidden="true">
    {Array.from({ length: pages.count }, (_, page) => <span key={page} data-current={page === pages.current || undefined} />)}
  </span>
}

/**
 * Row-height previous/next action over one edge of the row. At an end of a
 * bounded row it is `aria-disabled` and hidden from pointers, yet stays in the
 * tab order so keyboard focus is never dropped. A looping row has no end.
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
  const { viewport, edges, looping } = useShelf()
  const copies = (side: string) => looping && Children.map(children, (child, index) => isValidElement(child) ? cloneElement(child as ReactElement<Record<string, unknown>>, { key: `${side}-${index}`, "data-clone": side, "aria-hidden": true }) : null)
  // Copies leave the tab order, including anything their content mounts later.
  useEffect(() => {
    const element = viewport.current
    if (!looping || !element) return
    const exclude = () => { for (const control of element.querySelectorAll<HTMLElement>("[data-clone] :is(a,button,input,select,textarea,summary,video,[tabindex]):not([tabindex='-1'])")) control.tabIndex = -1 }
    exclude()
    const content = new MutationObserver(exclude)
    content.observe(element, { childList: true, subtree: true })
    return () => content.disconnect()
  }, [looping, viewport])
  return <div data-slot="shelf-frame" className="ag-shelf-frame" data-start={edges.start} data-end={edges.end}>
    {edges.measured && <ShelfArrow direction={-1} label={previousLabel} />}
    <ul ref={viewport} role="list" data-slot="shelf-viewport" className={cn("ag-shelf-viewport", className)} {...props}>{copies("before")}{children}{copies("after")}</ul>
    {edges.measured && <ShelfArrow direction={1} label={nextLabel} />}
  </div>
}

function ShelfItem({ className, ...props }: ComponentProps<"li">) {
  return <li data-slot="shelf-item" className={cn("ag-shelf-item", className)} {...props} />
}

export { Shelf, ShelfHeader, ShelfHeading, ShelfActions, ShelfPages, ShelfViewport, ShelfItem }
