// Public entries must keep a public implementation repository. The build hides
// an entry only on a definitive "not found" answer; rate limits, server errors,
// and network failures keep the last recorded state.

export function githubRepositoryUrl(meta) {
  for (const source of [meta.mainRepoUrl, meta.recipeUrl]) {
    const match = source?.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i)
    if (match) return `https://github.com/${match[1]}/${match[2]}`
  }
  return null
}

// Returns "available", "unavailable", or "unknown" with a short reason.
// Without a token, the anonymous repository page avoids the 60 requests/hour
// REST API limit; GitHub serves 404 for private, deleted, and missing
// repositories and redirects renamed ones. With GITHUB_TOKEN, the REST API is
// used and a repository the token can see but marks private still counts as
// unavailable to the public.
export async function checkRepository(url, { fetch = globalThis.fetch, token } = {}) {
  const [, owner, repo] = new URL(url).pathname.split("/")
  const target = token ? `https://api.github.com/repos/${owner}/${repo}` : url
  let response
  try {
    response = await fetch(target, {
      method: token ? "GET" : "HEAD",
      redirect: "follow",
      headers: {
        "User-Agent": "agora-recipes-build",
        ...(token ? { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` } : {}),
      },
    })
  } catch (error) {
    return { status: "unknown", reason: `network error: ${error instanceof Error ? error.message : String(error)}` }
  }
  if (response.status === 404 || response.status === 410) return { status: "unavailable", reason: `HTTP ${response.status}` }
  if (!response.ok) return { status: "unknown", reason: `HTTP ${response.status}` }
  if (token) {
    try {
      if ((await response.json()).private === true) return { status: "unavailable", reason: "private repository" }
    } catch {
      return { status: "unknown", reason: "unreadable API response" }
    }
  }
  return { status: "available", reason: `HTTP ${response.status}` }
}

// Combine a check with the previous artifact's recorded state.
export function resolveRepository(url, check, previous) {
  if (check.status !== "unknown") return { url, available: check.status === "available" }
  const known = previous?.url === url && typeof previous.available === "boolean" ? previous.available : true
  return { url, available: known }
}

export async function checkRepositories(urls, options = {}, concurrency = 8) {
  const queue = [...new Set(urls)]
  const results = new Map()
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) {
      const url = queue.shift()
      results.set(url, await checkRepository(url, options))
    }
  }))
  return results
}
