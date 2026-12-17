"use client"

import { useEffect, useRef, useState, type RefObject } from "react"
import { Search, SlidersHorizontal, X } from "lucide-react"
import { useI18n } from "./locale-provider"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "./ui/input-group"
import { Label } from "./ui/label"
import { ButtonCount } from "./ui/button"

/** The same input moves into the header; its draft, focus, and IME session survive. */
export function CatalogSearch({ value, composing, inputRef, onChange, onComposition, onSubmit, onFocus, onFilter, filterCount, pinned = false, browsing = false }: {
  /** The hub is showing; the hero may sit under the header. */
  browsing?: boolean;
  /** Desktop keeps the input in the header from the start instead of docking it on scroll. */
  pinned?: boolean;
  value: string; composing: boolean; inputRef: RefObject<HTMLInputElement | null>;
  onChange: (value: string, immediate?: boolean) => void; onComposition: (value: boolean) => void;
  onSubmit: () => void; onFocus: () => void; onFilter: (button: HTMLButtonElement) => void; filterCount: number;
}) {
  const { t } = useI18n()
  const anchor = useRef<HTMLDivElement>(null)
  const [docked, setDocked] = useState(false)
  const [held, setHeld] = useState(false)
  const [overHero, setOverHero] = useState(false)
  const [filterInHeader, setFilterInHeader] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const header = document.querySelector<HTMLElement>(".site-header")
    const slot = header?.querySelector<HTMLElement>(".header-search-slot")
    const toolbar = document.querySelector<HTMLElement>(".catalog-bar")
    const holder = anchor.current
    if (!header || !slot || !holder) return
    const desktop = window.matchMedia("(min-width: 901px)")
    const measure = () => {
      const hold = pinned && desktop.matches
      const next = hold || holder.getBoundingClientRect().bottom <= header.getBoundingClientRect().bottom
      setHeld(hold)
      // Over the cinematic hero the header is clear, so the field takes the hero's fixed dark tokens.
      setOverHero(hold && header.dataset.scrolled !== "true" && Boolean(document.querySelector(".browse-hero")))
      root.dataset.catalogSearch = next ? "docked" : "inline"
      if (next) {
        const rect = slot.getBoundingClientRect()
        holder.style.setProperty("--search-top", `${rect.top}px`)
        holder.style.setProperty("--search-left", `${rect.left}px`)
        holder.style.setProperty("--search-width", `${rect.width}px`)
      }
      setDocked(next)
      // Keep exactly one visible entry as the phone toolbar passes behind the
      // header. Visibility preserves its geometry for a stable handoff.
      const trigger = toolbar?.querySelector<HTMLElement>(".catalog-filter-trigger")
      const headerOwnsFilter = next && Boolean(trigger && trigger.getBoundingClientRect().top < header.getBoundingClientRect().bottom)
      setFilterInHeader(headerOwnsFilter)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(header)
    observer.observe(slot)
    if (toolbar) observer.observe(toolbar)
    const state = new MutationObserver(measure)
    state.observe(header, { attributes: true, attributeFilter: ["data-scrolled"] })
    window.addEventListener("scroll", measure, { passive: true })
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      state.disconnect()
      window.removeEventListener("scroll", measure)
      window.removeEventListener("resize", measure)
      delete root.dataset.catalogSearch
    }
  }, [pinned, browsing])
  return <div ref={anchor} className="catalog-search-anchor" data-pinned={pinned || undefined}>
    <form role="search" className={overHero ? "catalog-search ag-dark-scope" : "catalog-search"} data-docked={docked || undefined} onSubmit={event => { event.preventDefault(); if (!composing) onSubmit() }}>
      <Label htmlFor="recipe-search" className="sr-only">{t("Search projects, guides, or authors")}</Label>
      <InputGroup size={docked ? "default" : "search"}><InputGroupAddon><Search aria-hidden="true" /></InputGroupAddon>
        <InputGroupInput ref={inputRef} id="recipe-search" type="search" placeholder={t("Search projects, guides, or authors…")} aria-keyshortcuts="Meta+K Control+K" autoComplete="off" value={value} onFocus={onFocus}
          onCompositionStart={() => onComposition(true)} onCompositionEnd={event => { onComposition(false); onChange(event.currentTarget.value) }}
          onKeyDown={event => { if (!event.nativeEvent.isComposing && event.key === "Escape") { if (value) { event.preventDefault(); onChange("", true) } else event.currentTarget.blur() } }}
          onChange={event => onChange(event.target.value)} />
        <InputGroupAddon align="inline-end">
          {value ? <InputGroupButton size="icon-sm" aria-label={t("Clear search")} onClick={() => onChange("", true)}><X aria-hidden="true" /></InputGroupButton> : (!docked || held) && <kbd className="catalog-search__shortcut" aria-hidden="true">⌘ K</kbd>}
          {filterInHeader && <InputGroupButton className="catalog-search-filter" size="icon-sm" aria-label={filterCount ? t("Filters, {count} active", { count: filterCount }) : t("Filters")} onClick={event => onFilter(event.currentTarget)}><SlidersHorizontal aria-hidden="true" /><ButtonCount value={filterCount} /></InputGroupButton>}
        </InputGroupAddon>
      </InputGroup>
    </form>
  </div>
}
