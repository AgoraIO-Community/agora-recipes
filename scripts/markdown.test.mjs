import assert from "node:assert/strict"
import { access, readFile } from "node:fs/promises"
import test from "node:test"
import React from "react"
import { renderToReadableStream } from "react-dom/server"
import ts from "typescript"

// Load the actual TSX component without adding a test runner dependency.
async function componentModule(filename) {
  const fileUrl = new URL(filename, import.meta.url)
  const source = await readFile(fileUrl, "utf8")
  let compiled = ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext },
  }).outputText
  compiled = compiled.replace(/^import "server-only";?$/gm, "")
  for (const [, quote, name] of [...compiled.matchAll(/from (["'])([^"']+)\1/g)]) {
    const local = name.startsWith(".") || name.startsWith("@/")
    const moduleUrl = name.startsWith("@/") ? new URL(`../${name.slice(2)}`, import.meta.url) : new URL(name, fileUrl)
    let resolved
    if (local) {
      let filename = `${moduleUrl}.tsx`
      try { await access(new URL(filename)) }
      catch { filename = `${moduleUrl}.ts` }
      resolved = await componentModule(filename)
    } else resolved = import.meta.resolve(name === "next/navigation" ? "next/navigation.js" : name)
    compiled = compiled.replace(`from ${quote}${name}${quote}`, `from "${resolved}"`)
  }
  return `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
}
const { Markdown } = await import(await componentModule("../components/markdown.tsx"))
const { RecipeDocument } = await import(await componentModule("../components/recipe-document.tsx"))
const render = async (source, props = {}) => new Response(await renderToReadableStream(React.createElement(Markdown, { source, ...props }))).text()

test("an unavailable guide keeps language recovery without empty document controls", async () => {
  const html = await new Response(await renderToReadableStream(React.createElement(RecipeDocument, {
    markdown: "",
    rawUrl: "https://raw.githubusercontent.com/example/project/main/README.ja.md",
    languageControl: React.createElement("button", { "aria-label": "Guide language" }, "日本語"),
  }, React.createElement("p", null, "The guide couldn’t be loaded")))).text()
  assert.match(html, /aria-label="Guide language"/)
  assert.match(html, /日本語/)
  assert.doesNotMatch(html, /data-slot="dropdown-menu-trigger"|data-slot="button-group"/)
  assert.match(html, /data-document-raw-url="https:\/\/raw.githubusercontent.com\/example\/project\/main\/README.ja.md"/)
  assert.match(html, /The guide couldn’t be loaded/)
  assert.doesNotMatch(html, /role="tablist"|aria-label="Copy Markdown"|data-slot="tabs-content"/)
})

test("an unavailable guide without language choices omits the empty toolbar", async () => {
  const html = await new Response(await renderToReadableStream(React.createElement(RecipeDocument, {
    markdown: "",
    rawUrl: "https://raw.githubusercontent.com/example/project/main/README.md",
  }, React.createElement("a", { href: "https://github.com/example/project/blob/main/README.md" }, "Open source guide")))).text()
  assert.match(html, /Open source guide/)
  assert.doesNotMatch(html, /data-slot="toolbar"|data-slot="button-group"|role="tablist"/)
})

test("an available guide retains its view switcher and copy action", async () => {
  const html = await new Response(await renderToReadableStream(React.createElement(RecipeDocument, {
    markdown: "# Guide",
  }, React.createElement("h2", null, "Guide content")))).text()
  assert.match(html, /role="tablist"/)
  assert.match(html, /aria-label="Copy Markdown"/)
  assert.match(html, /Guide content/)
  assert.doesNotMatch(html, /data-slot="dropdown-menu-trigger"/)
  const panels = html.match(/<div[^>]*role="tabpanel"[^>]*>/g)
  assert.ok(panels.some(panel => panel.includes('hidden=""')))
})

test("renders README HTML wrappers, line breaks, and expandable details", async () => {
  const html = await render('<div align="center">\n\n# Hello\n\n</div>\n\nOne<br/>Two\n\n<details><summary>More</summary>Details</details>')
  assert.match(html, /<div align="center">/)
  assert.match(html, /<h1 id="hello">Hello<\/h1>/)
  assert.match(html, /One<br\/>Two/)
  assert.match(html, /<details\b[^>]*><summary\b[^>]*>More/)
  assert.match(html, /<\/summary>Details<\/details>/)
  assert.doesNotMatch(html, /&lt;div/)
})

test("preserves literal HTML in inline and fenced code", async () => {
  const html = await render('`<div align="center">`\n\n```html\n<div>Example</div>\n```')
  assert.match(html, /<code>&lt;div align=&quot;center&quot;&gt;<\/code>/)
  assert.match(html.replace(/<\/?span\b[^>]*>/g, ""), /(?:&lt;|&#x3C;)div(?:&gt;|>)Example(?:&lt;|&#x3C;)\/div(?:&gt;|>)/i)
  assert.match(html, /aria-label="Copy html"/)
})

test("removes executable HTML, event handlers, and unsafe links", async () => {
  const html = await render('<script>alert(1)</script>\n\n<img src="https://example.com/a.png" onerror="alert(2)">\n\n<a href="javascript:alert(3)">Click</a>\n\n<iframe src="https://example.com"></iframe>')
  assert.doesNotMatch(html, /<script|<iframe|onerror|javascript:|alert\(/)
  assert.match(html, />Click<\/a>/)
})

test("resolves HTML and Markdown images relative to the GitHub recipe", async () => {
  const html = await render('<img src="assets/logo.png" alt="Logo">\n\n![Demo](../demo.png)', {
    sourceUrl: "https://github.com/owner/repo/blob/main/docs/README.md",
  })
  assert.match(html, /src="https:\/\/raw.githubusercontent.com\/owner\/repo\/main\/docs\/assets\/logo.png"/)
  assert.match(html, /src="https:\/\/raw.githubusercontent.com\/owner\/repo\/main\/demo.png"/)
})

for (const [name, demoUrl, otherUrl] of [
  ["hash route", "https://example.org/app#/demo", "https://example.org/app#/billing"],
  ["extra query parameter", "https://example.org/app", "https://example.org/app?view=billing"],
  ["different query value", "https://example.org/app?view=demo", "https://example.org/app?view=billing"],
]) {
  test(`guide links require the configured demo URL when checking the ${name}`, async () => {
    const html = await render(`[Try demo](${demoUrl}) and [Billing](${otherUrl})`, { demoUrl })
    const [demo, billing] = html.match(/<a\b[^>]*>/g)
    assert.match(demo, /rel="noopener"/)
    assert.match(demo, /referrerPolicy="origin"/i)
    assert.match(billing, /rel="noreferrer"/)
    assert.doesNotMatch(billing, /referrerPolicy=/i)
  })
}

test("preserves metadata, heading links, nested lists, and tables", async () => {
  const html = await render('---\nrecipe_version: 1\n---\n\n# Setup\n\n[Setup](#setup)\n\n- Parent\n  - Child\n\n| A | B |\n| --- | --- |\n| 1 | 2 |', { headingOffset: 1 })
  assert.match(html, /data-recipe-frontmatter/)
  assert.match(html, /<h2 id="setup">Setup<\/h2>/)
  assert.match(html, /href="#setup"/)
  assert.match(html, /Parent\s*<ul>/)
  assert.match(html, /<td>1<\/td>/)
})

test("affected catalog recipes no longer show HTML wrappers as text", async () => {
  for (const slug of ["agora-matchcast", "agora-meeting-copilot", "aria-voice-sales-agent", "worldcupvoice"]) {
    const artifact = JSON.parse(await readFile(new URL(`../content/generated/recipes/${slug}.json`, import.meta.url), "utf8"))
    const html = await render(artifact.recipeDocument.markdown, { sourceUrl: artifact.recipeDocument.viewUrl })
    const prose = html.replace(/<code\b[^>]*>[\s\S]*?<\/code>/g, "")
    assert.doesNotMatch(prose, /&lt;\/?(?:div|br|details|summary)(?:&gt;|\s|\/)/, slug)
  }
})


test("routes Mermaid fences to a diagram while leaving regular code alone", async () => {
  const html = await render('```mermaid\nflowchart LR\nA --> B\n```\n\n```js\nconst value = 1\n```')
  assert.match(html, /<figure[^>]*aria-label="Recipe diagram"/)
  assert.match(html, /Loading diagram/)
  assert.match(html, /Diagram source/)
  assert.match(html.replace(/<\/?span\b[^>]*>/g, ""), /const value = 1/)
  assert.match(html, /aria-label="Copy js"/)
})

test('Chinese and Japanese guide headings retain usable anchors for the selected document outline', async () => {
  const html = await render('## 使用方法\n\n## はじめに', { headingOffset: 1 })
  assert.match(html, /id="使用方法"/)
  assert.match(html, /id="はじめに"/)
})
