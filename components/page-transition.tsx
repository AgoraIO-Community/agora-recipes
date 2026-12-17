"use client"

/// <reference types="react/canary" />
import { useEffect, useRef, ViewTransition, type ReactNode } from "react"
import { usePathname } from "next/navigation"

/**
 * Cross-fades the page when the route changes, where the browser supports
 * view transitions. Query-only changes (search, filters, the hub and
 * directory views) do not animate. A recipe cover marked by
 * `markCoverTransition` morphs into the recipe page's preview.
 *
 * Link navigations animate through React. Back and Forward render at once,
 * outside a React transition, so the browser's own view transition wraps
 * them here: the history event is replayed inside it.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  // The path on screen; a history step to another path is a page change.
  const rendered = useRef(pathname)
  useEffect(() => { rendered.current = pathname }, [pathname])
  useEffect(() => {
    if (typeof document.startViewTransition !== "function") return
    let replaying = false
    const traverse = (event: PopStateEvent) => {
      // Query-only steps, such as hub and directory, are not page changes.
      // A swipe-back gesture the browser already animated is left alone.
      if (replaying || event.hasUAVisualTransition || rendered.current === window.location.pathname || window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.visibilityState !== "visible") return
      event.stopImmediatePropagation()
      const replay = () => { replaying = true; try { window.dispatchEvent(new PopStateEvent("popstate", { state: event.state })) } finally { replaying = false } }
      try {
        // The new page commits, restores its scroll position and paints once before the snapshot.
        document.startViewTransition(() => { replay(); return new Promise<void>(resolve => { const done = setTimeout(resolve, 160); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(done); resolve() })) }) })
      } catch { replay() }
    }
    window.addEventListener("popstate", traverse, true)
    return () => window.removeEventListener("popstate", traverse, true)
  }, [])
  return <ViewTransition key={pathname} enter="page-enter" exit="page-exit" default="none">{children}</ViewTransition>
}
