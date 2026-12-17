"use client"

import { useCallback, useEffect, useState } from "react"
import { readSearchIndex, type SearchIndex } from "@/lib/search-documents"

let request: Promise<SearchIndex> | undefined
function loadDocuments() {
  if (request) return request
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8_000)
  request = fetch("/search-index.json", { signal: controller.signal, referrerPolicy: "no-referrer" }).then(async response => {
    if (!response.ok) throw new Error("Guide search asset is unavailable")
    return readSearchIndex(await response.json())
  }).catch(error => { request = undefined; throw error }).finally(() => clearTimeout(timeout))
  return request
}

/** The static search index: guide text and each entry's multilingual vocabulary, fetched once on first use. */
export function useGuideSearch(query: string) {
  const [requested, setRequested] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ index?: SearchIndex; error?: boolean; attempt: number }>({ attempt: -1 })
  const preload = useCallback(() => setRequested(true), [])
  const retry = useCallback(() => { setRequested(true); setAttempt(value => value + 1) }, [])
  const shouldLoad = requested || Boolean(query.trim())
  useEffect(() => {
    if (!shouldLoad) return
    let cancelled = false
    void loadDocuments().then(index => { if (!cancelled) setResult({ index, attempt }) }).catch(() => { if (!cancelled) setResult({ error: true, attempt }) })
    return () => { cancelled = true }
  }, [shouldLoad, attempt])
  const status = !shouldLoad ? "idle" : result.attempt !== attempt ? "loading" : result.error ? "error" : "ready"
  return { index: result.index, status, preload, retry }
}
