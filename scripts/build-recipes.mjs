import { contentModifiedAt } from "../lib/recipe-freshness.mjs"
import { discoverDocumentLanguages } from "../lib/document-languages.mjs"
import { buildRecipePrompt } from "../lib/recipe-prompt.mjs"
import { checkRepositories, githubRepositoryUrl, resolveRepository } from "../lib/repository-availability.mjs"
import fs from "node:fs/promises"
import path from "node:path"

const ROOT_DIR = process.cwd()
const CONTENT_DIR = path.join(ROOT_DIR, "content", "recipes")
const languageMappings = JSON.parse(await fs.readFile(new URL("../content/document-languages.json", import.meta.url), "utf8"))
const fetchCache = new Map()
const OUTPUT_DIR = path.join(ROOT_DIR, "content", "generated", "recipes")

async function main() {
  const { contentDir, outputDir } = parseArgs(process.argv.slice(2))
  const slugs = await getRecipeSlugs(contentDir)

  const previous = new Map()
  for (const slug of slugs) {
    try { previous.set(slug, JSON.parse(await fs.readFile(path.join(outputDir, `${slug}.json`), "utf8"))) } catch (error) { if (error.code !== "ENOENT") throw error }
  }
  await fs.rm(outputDir, { recursive: true, force: true })
  await fs.mkdir(outputDir, { recursive: true })
  await fs.writeFile(path.join(outputDir, ".gitkeep"), "", "utf8")

  const repositoryUrls = new Map()
  for (const slug of slugs) {
    const url = githubRepositoryUrl(JSON.parse(await fs.readFile(path.join(contentDir, slug, "recipe.json"), "utf8")))
    if (url) repositoryUrls.set(slug, url)
  }
  const checks = await checkRepositories(repositoryUrls.values(), { token: process.env.GITHUB_TOKEN || undefined })
  console.log(`[recipes] checked ${checks.size} GitHub repositor${checks.size === 1 ? "y" : "ies"}${process.env.GITHUB_TOKEN ? " with GITHUB_TOKEN" : " anonymously"}`)

  const results = []
  for (const slug of slugs) {
    const url = repositoryUrls.get(slug)
    let repository
    if (url) {
      const check = checks.get(url)
      repository = resolveRepository(url, check, previous.get(slug)?.repository)
      if (check.status === "unknown") console.warn(`[recipes] ${slug}: could not verify ${url} (${check.reason}); keeping ${repository.available ? "visible" : "hidden"}`)
      if (!repository.available) console.warn(`[recipes] ${slug}: hidden because ${url} is private, deleted, or missing${check.status === "unknown" ? " (last known state)" : ` (${check.reason})`}`)
    }
    const artifact = await buildRecipeArtifact({ slug, contentDir, previous: previous.get(slug), repository })
    await writeJson(path.join(outputDir, `${slug}.json`), artifact)
    results.push(artifact)
  }

  console.log(
    `[recipes] generated ${results.length} artifact${results.length === 1 ? "" : "s"} in ${path.relative(ROOT_DIR, outputDir)}`,
  )
  for (const artifact of results) {
    if (artifact.recipeDocument.fetchError && artifact.repository?.available !== false) {
      console.warn(
        `[recipes] ${artifact.slug}: ${artifact.recipeDocument.fetchError}`,
      )
    }
  }
}

function parseArgs(args) {
  let contentDir = CONTENT_DIR
  let outputDir = OUTPUT_DIR

  for (const arg of args) {
    if (arg.startsWith("--content-dir=")) {
      contentDir = path.resolve(ROOT_DIR, arg.slice("--content-dir=".length))
    } else if (arg.startsWith("--output-dir=")) {
      outputDir = path.resolve(ROOT_DIR, arg.slice("--output-dir=".length))
    }
  }

  return { contentDir, outputDir }
}

async function getRecipeSlugs(contentDir) {
  const entries = await fs.readdir(contentDir, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))
}

async function buildRecipeArtifact({ slug, contentDir, previous, repository }) {
  const metaPath = path.join(contentDir, slug, "recipe.json")
  const meta = JSON.parse(await fs.readFile(metaPath, "utf8"))
  if (meta.recipeUrl && !meta.mainRepoUrl) {
    const match = meta.recipeUrl.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\//)
    if (match) meta.mainRepoUrl = `https://github.com/${match[1]}`
  }
  const hidden = repository?.available === false
  const recipeRawUrl = githubViewUrlToRawUrl(meta.recipeUrl ?? "")
  const recipeViewUrl = rawGithubUrlToViewUrl(recipeRawUrl)
  // A hidden entry keeps no copy of its former guide.
  const { markdown, fetchError } = hidden ? { markdown: "", fetchError: recipeRawUrl ? "Repository is private or unavailable." : null } : recipeRawUrl ? await fetchRecipeMarkdown(recipeRawUrl) : { markdown: "", fetchError: null }
  const languageInfo = recipeRawUrl && !hidden ? await discoverDocumentLanguages({ sourceUrl: recipeViewUrl, markdown, mapping: languageMappings[slug], fetchDocument: fetchDocumentVersion }) : undefined
  const documentLanguages = languageInfo && (languageInfo.originalLanguage || Object.keys(languageInfo.versions).length) ? languageInfo : undefined
  const normalizedMarkdown = markdown
    ? expandMarkdownLinks(markdown, recipeViewUrl)
    : ""
  const recipeDocument = {
    rawUrl: recipeRawUrl,
    viewUrl: recipeViewUrl,
    markdown: normalizedMarkdown,
    ...(fetchError ? { fetchError } : {}),
  }

  const artifact = {
    schemaVersion: 1,
    slug,
    generatedAt: new Date().toISOString(),
    source: {
      mainRepoUrl: meta.mainRepoUrl,
      recipeUrl: meta.recipeUrl,
      recipeRawUrl,
    },
    ...(repository ? { repository } : {}),
    recipeDocument,
    ...(documentLanguages ? { documentLanguages } : {}),
    primaryPrompt: buildRecipePrompt(meta, recipeDocument, slug),
  }
  artifact.contentUpdatedAt = contentModifiedAt(artifact, previous, meta.updated, new Date().toISOString())
  if (previous && JSON.stringify({ ...artifact, generatedAt: "" }) === JSON.stringify({ ...previous, generatedAt: "" })) artifact.generatedAt = previous.generatedAt
  return artifact
}

function expandMarkdownLinks(markdown, recipeViewUrl) {
  const baseUrl = new URL(".", recipeViewUrl)

  return markdown.replace(
    /(!?\[[^\]]*])\(([^)\s]+)(\s+"[^"]*")?\)/g,
    (match, label, href, title = "") => {
      const expanded = expandLinkTarget(href, baseUrl)
      return expanded ? `${label}(${expanded}${title})` : match
    },
  )
}

function expandLinkTarget(href, baseUrl) {
  if (
    href.startsWith("#") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:") ||
    href.startsWith("http://") ||
    href.startsWith("https://")
  ) {
    return null
  }

  return new URL(href, baseUrl).toString()
}

async function fetchRequiredText(url, label) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "agora-recipes-build",
    },
  })

  if (!res.ok) {
    throw new Error(`${label} fetch failed: ${res.status} ${res.statusText}`)
  }

  return res.text()
}

async function fetchDocumentVersion(viewUrl) {
  const rawUrl = githubViewUrlToRawUrl(viewUrl)
  const { markdown, fetchError } = await fetchRecipeMarkdown(rawUrl)
  return { rawUrl, viewUrl, markdown: markdown ? expandMarkdownLinks(markdown, viewUrl) : "", ...(fetchError ? { fetchError } : {}) }
}

async function fetchRecipeMarkdown(url) {
  if (!fetchCache.has(url)) fetchCache.set(url, fetchRecipeMarkdownOnce(url))
  return fetchCache.get(url)
}

async function fetchRecipeMarkdownOnce(url) {
  try {
    return {
      markdown: await fetchRequiredText(url, "recipe"),
      fetchError: null,
    }
  } catch (err) {
    return {
      markdown: "",
      fetchError: err instanceof Error ? err.message : String(err),
    }
  }
}

function githubViewUrlToRawUrl(viewUrl) {
  const match = viewUrl.match(
    /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/,
  )
  if (!match) return viewUrl

  const [, org, repo, branch, filePath] = match
  return `https://raw.githubusercontent.com/${org}/${repo}/${branch}/${filePath}`
}

function rawGithubUrlToViewUrl(rawUrl) {
  const match = rawUrl.match(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/,
  )
  if (!match) return rawUrl

  const [, org, repo, branch, filePath] = match
  return `https://github.com/${org}/${repo}/blob/${branch}/${filePath}`
}

async function writeJson(filePath, value) {
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8")
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
