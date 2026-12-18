"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type FocusEvent, type PointerEvent, type TouchEvent } from "react"
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { ButtonGroup } from "./button-group"
import { IconButton } from "./icon-button"

/** Who changed the selection: the visitor, or the rotation. */
export type SpotlightReason = "visitor" | "rotation"
type SpotlightState = {
  index: number; count: number; loop: boolean
  /** Rotation is offered: an interval is set and motion is allowed. */
  rotates: boolean
  /** The visitor has not paused it. */
  playing: boolean
  /** The clock is counting right now. */
  running: boolean
  select: (index: number, reason?: SpotlightReason) => void
  step: (direction: -1 | 1, reason?: SpotlightReason) => void
  toggle: () => void
}
const SpotlightContext = createContext<SpotlightState | null>(null)

function useSpotlight() {
  const spotlight = useContext(SpotlightContext)
  if (!spotlight) throw new Error("Spotlight parts must be used within <Spotlight>")
  return spotlight
}

/**
 * One featured item at a time. The owner renders the selected item; the
 * progress segments, the picker and the previous/next pair change `index`.
 *
 * `rotate` (milliseconds per item) turns it into a rotating carousel that
 * wraps around. The active `SpotlightProgress` segment is its clock: it fills
 * over the interval and the next item follows. The clock holds while a mouse
 * is over the spotlight, while keyboard focus is inside it, while the page is
 * hidden or the spotlight is mostly off screen, while `hold` is set, and after
 * the visitor presses `SpotlightPlayPause`. With reduced motion there is no
 * rotation at all. A horizontal swipe steps one item.
 */
function Spotlight({ index, count, onIndexChange, rotate, loop = rotate !== undefined, hold = false, className, style, onPointerEnter, onPointerLeave, onFocus, onBlur, onTouchStart, onTouchEnd, ...props }: Omit<ComponentProps<"section">, "onChange"> & {
  index: number; count: number; onIndexChange: (index: number, reason: SpotlightReason) => void
  rotate?: number; loop?: boolean; hold?: boolean
}) {
  const root = useRef<HTMLElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const [playing, setPlaying] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  // Until measured, assume the conditions that keep the clock still.
  const [ambient, setAmbient] = useState({ reduced: true, visible: false, shown: false })

  useEffect(() => {
    const element = root.current
    if (rotate === undefined || !element) return
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
      const shown = entries[entries.length - 1].intersectionRatio >= .5
      setAmbient(current => current.shown === shown ? current : { ...current, shown })
    }, { threshold: [0, .5, 1] }) : undefined
    const environment = () => setAmbient(current => ({ shown: observer ? current.shown : true, reduced: motion.matches, visible: document.visibilityState === "visible" }))
    environment()
    motion.addEventListener("change", environment)
    document.addEventListener("visibilitychange", environment)
    observer?.observe(element)
    return () => { motion.removeEventListener("change", environment); document.removeEventListener("visibilitychange", environment); observer?.disconnect() }
  }, [rotate])

  const select = useCallback((next: number, reason: SpotlightReason = "visitor") => {
    const target = loop && count ? (next % count + count) % count : next
    if (target >= 0 && target < count && target !== index) onIndexChange(target, reason)
  }, [count, index, loop, onIndexChange])
  const step = useCallback((direction: -1 | 1, reason?: SpotlightReason) => select(index + direction, reason), [index, select])
  const toggle = useCallback(() => setPlaying(value => !value), [])

  const rotates = rotate !== undefined && count > 1 && !ambient.reduced
  const running = rotates && playing && !hovered && !focused && !hold && ambient.visible && ambient.shown
  const state = useMemo(() => ({ index, count, loop, rotates, playing, running, select, step, toggle }), [index, count, loop, rotates, playing, running, select, step, toggle])

  return <SpotlightContext.Provider value={state}>
    <section ref={root} data-slot="spotlight" data-rotates={rotates || undefined} data-running={running || undefined} className={cn("ag-spotlight", className)}
      style={rotate === undefined ? style : { "--spotlight-interval": `${rotate}ms`, ...style } as CSSProperties}
      onPointerEnter={(event: PointerEvent<HTMLElement>) => { if (event.pointerType === "mouse") setHovered(true); onPointerEnter?.(event) }}
      onPointerLeave={(event: PointerEvent<HTMLElement>) => { setHovered(false); onPointerLeave?.(event) }}
      onFocus={(event: FocusEvent<HTMLElement>) => { if (event.target.matches(":focus-visible")) setFocused(true); onFocus?.(event) }}
      onBlur={(event: FocusEvent<HTMLElement>) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); onBlur?.(event) }}
      onTouchStart={(event: TouchEvent<HTMLElement>) => { const touch = event.touches.length === 1 ? event.touches[0] : undefined; swipe.current = touch ? { x: touch.clientX, y: touch.clientY } : null; onTouchStart?.(event) }}
      onTouchEnd={(event: TouchEvent<HTMLElement>) => {
        const start = swipe.current, touch = event.changedTouches[0]
        swipe.current = null
        if (start && touch) {
          const x = touch.clientX - start.x, y = touch.clientY - start.y
          if (Math.abs(x) > 48 && Math.abs(x) > 2 * Math.abs(y)) step(x < 0 ? 1 : -1)
        }
        onTouchEnd?.(event)
      }}
      {...props} />
  </SpotlightContext.Provider>
}

/** Previous/next stay focusable at either end of a bounded list, so keyboard focus is never dropped. */
function SpotlightControls({ previousLabel, nextLabel, className }: { previousLabel: string; nextLabel: string; className?: string }) {
  const { index, count, loop, step } = useSpotlight()
  return <ButtonGroup data-slot="spotlight-controls" className={cn("ag-spotlight-controls", className)}>
    <IconButton variant="outline" label={previousLabel} aria-disabled={!loop && index === 0 || undefined} onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></IconButton>
    <IconButton variant="outline" label={nextLabel} aria-disabled={!loop && index === count - 1 || undefined} onClick={() => step(1)}><ChevronRight aria-hidden="true" /></IconButton>
  </ButtonGroup>
}

/** The visible pause/resume control every rotating spotlight carries. Absent when nothing rotates. */
function SpotlightPlayPause({ pauseLabel, playLabel, className }: { pauseLabel: string; playLabel: string; className?: string }) {
  const { rotates, playing, toggle } = useSpotlight()
  if (!rotates) return null
  return <IconButton data-slot="spotlight-play-pause" variant="outline" className={className} label={playing ? pauseLabel : playLabel} onClick={toggle}>{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}</IconButton>
}

/**
 * One thin segment per item; pressing one selects it. In a rotating spotlight
 * the selected segment fills over the interval and is the rotation's clock.
 */
function SpotlightProgress({ label, className, ...props }: Omit<ComponentProps<"ul">, "children"> & { label: (index: number) => string }) {
  const { index, count, rotates, select, step } = useSpotlight()
  return <ul role="list" data-slot="spotlight-progress" className={cn("ag-spotlight-progress", className)} {...props}>
    {Array.from({ length: count }, (_, position) => <li key={position}>
      <button type="button" className="ag-spotlight-segment" aria-label={label(position)} aria-current={position === index ? "true" : undefined} onClick={() => select(position)}>
        <span className="ag-spotlight-segment__track">{position === index && <span key={index} className="ag-spotlight-segment__fill" onAnimationEnd={rotates ? event => { if (event.target === event.currentTarget) step(1, "rotation") } : undefined} />}</span>
      </button>
    </li>)}
  </ul>
}

/** A plain action that shows the next item now, for a small preview of what follows. */
function SpotlightNext({ label, className, ...props }: Omit<ComponentProps<"button">, "type" | "onClick"> & { label: string }) {
  const { step } = useSpotlight()
  return <button type="button" data-slot="spotlight-next" className={cn("ag-spotlight-next", className)} aria-label={label} onClick={() => step(1)} {...props} />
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

export { Spotlight, SpotlightControls, SpotlightPlayPause, SpotlightProgress, SpotlightNext, SpotlightPicker, SpotlightPickerItem }
