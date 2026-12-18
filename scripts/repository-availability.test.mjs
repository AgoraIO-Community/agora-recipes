import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'
import ts from 'typescript'
import { checkRepository, githubRepositoryUrl, resolveRepository } from '../lib/repository-availability.mjs'

const exec = promisify(execFile)
const repo = 'https://github.com/example/project'
const respond = status => async () => new Response('', { status })

test('repository URLs come from mainRepoUrl or a GitHub guide; other hosts are unaffected', () => {
  assert.equal(githubRepositoryUrl({ mainRepoUrl: 'https://github.com/example/project.git' }), repo)
  assert.equal(githubRepositoryUrl({ mainRepoUrl: 'https://github.com/example/project/tree/main/app' }), repo)
  assert.equal(githubRepositoryUrl({ recipeUrl: 'https://github.com/example/project/blob/main/README.md' }), repo)
  assert.equal(githubRepositoryUrl({ mainRepoUrl: 'https://huggingface.co/spaces/example/project' }), null)
  assert.equal(githubRepositoryUrl({ demoUrl: 'https://example.com' }), null)
})

test('a 404 repository is definitively unavailable and hides the entry', async () => {
  const check = await checkRepository(repo, { fetch: respond(404) })
  assert.equal(check.status, 'unavailable')
  assert.deepEqual(resolveRepository(repo, check, { url: repo, available: true }), { url: repo, available: false })
})

test('rate limits, server errors, and network failures keep the last known state', async () => {
  const failures = [respond(403), respond(429), respond(500), respond(503), async () => { throw new TypeError('fetch failed') }]
  for (const fetch of failures) {
    const check = await checkRepository(repo, { fetch })
    assert.equal(check.status, 'unknown')
    assert.deepEqual(resolveRepository(repo, check, undefined), { url: repo, available: true })
    assert.deepEqual(resolveRepository(repo, check, { url: repo, available: true }), { url: repo, available: true })
    assert.deepEqual(resolveRepository(repo, check, { url: repo, available: false }), { url: repo, available: false })
  }
})

test('a renamed repository that redirects stays visible', async () => {
  const seen = []
  const fetch = async (url, init) => { seen.push([url, init.method, init.redirect]); return Object.defineProperty(new Response(null, { status: 200 }), 'redirected', { value: true }) }
  const check = await checkRepository(repo, { fetch })
  assert.equal(check.status, 'available')
  assert.deepEqual(seen, [[repo, 'HEAD', 'follow']])
})

test('with GITHUB_TOKEN the REST API is used and private repositories are hidden', async () => {
  const calls = []
  const api = body => async (url, init) => { calls.push([url, init.headers.Authorization]); return new Response(JSON.stringify(body), { status: 200 }) }
  assert.equal((await checkRepository(repo, { fetch: api({ private: true }), token: 't' })).status, 'unavailable')
  assert.equal((await checkRepository(repo, { fetch: api({ private: false }), token: 't' })).status, 'available')
  assert.deepEqual(calls[0], ['https://api.github.com/repos/example/project', 'Bearer t'])
})

test('the build clears a hidden entry guide and the loader removes it from lists and APIs', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'recipe-private-'))
  try {
    const content = path.join(root, 'content', 'recipes'), output = path.join(root, 'content', 'generated', 'recipes')
    const valid = JSON.parse(await readFile(new URL('../content/recipes/aria-voice-sales-agent/recipe.json', import.meta.url), 'utf8'))
    const entries = {
      'gone-private': { mainRepoUrl: 'https://github.com/example/private', recipeUrl: 'https://github.com/example/private/blob/main/README.md' },
      'still-public': { mainRepoUrl: 'https://github.com/example/public', recipeUrl: 'https://github.com/example/public/blob/main/README.md' },
      'rate-limited': { mainRepoUrl: 'https://github.com/example/limited', recipeUrl: 'https://github.com/example/limited/blob/main/README.md' },
    }
    for (const [slug, materials] of Object.entries(entries)) {
      await mkdir(path.join(content, slug), { recursive: true })
      const { demoUrl: _demo, media: _media, cli: _cli, ...meta } = valid
      await writeFile(path.join(content, slug, 'recipe.json'), JSON.stringify({ ...meta, ...materials, title: slug }))
    }
    // A stale previous artifact still holds the formerly public guide.
    await mkdir(output, { recursive: true })
    await writeFile(path.join(output, 'gone-private.json'), JSON.stringify({ slug: 'gone-private', repository: { url: 'https://github.com/example/private', available: true }, recipeDocument: { markdown: '# Stale private guide' } }))
    const stub = path.join(root, 'fetch.mjs')
    await writeFile(stub, `globalThis.fetch=async url=>{url=String(url);if(url==='https://github.com/example/private'||url.includes('/example/private/'))return new Response('',{status:404});if(url==='https://github.com/example/limited')return new Response('',{status:429});return new Response('# Public guide')}`)
    const { GITHUB_TOKEN: _token, ...env } = process.env
    const { stderr } = await exec(process.execPath, ['--import', stub, 'scripts/build-recipes.mjs', `--content-dir=${content}`, `--output-dir=${output}`], { env })
    assert.match(stderr, /gone-private: hidden because https:\/\/github\.com\/example\/private is private, deleted, or missing/)
    assert.match(stderr, /rate-limited: could not verify .* \(HTTP 429\); keeping visible/)

    const hidden = JSON.parse(await readFile(path.join(output, 'gone-private.json'), 'utf8'))
    assert.deepEqual(hidden.repository, { url: 'https://github.com/example/private', available: false })
    assert.equal(hidden.recipeDocument.markdown, '')
    assert.doesNotMatch(JSON.stringify(hidden), /Stale private guide/)
    assert.equal(JSON.parse(await readFile(path.join(output, 'rate-limited.json'), 'utf8')).repository.available, true)

    const source = (await readFile(new URL('../lib/recipes.ts', import.meta.url), 'utf8'))
      .replace('import "server-only"', '')
      .replace('"./recipe-prompt.mjs"', JSON.stringify(new URL('../lib/recipe-prompt.mjs', import.meta.url).href))
      .replace('"./categories.mjs"', JSON.stringify(new URL('../lib/categories.mjs', import.meta.url).href))
      .replaceAll('process.cwd()', JSON.stringify(root))
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
    const recipes = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)
    assert.deepEqual(recipes.getAllEntries().map(entry => entry.slug).sort(), ['rate-limited', 'still-public'])
    assert.deepEqual(recipes.getAllRecipes().map(entry => entry.slug).sort(), ['rate-limited', 'still-public'])
    assert.equal(recipes.getEntry('gone-private'), undefined)
    assert.equal(recipes.getRecipe('gone-private'), undefined)
    assert.ok(recipes.getRelatedEntries('still-public', 10).every(entry => entry.slug !== 'gone-private'))
    assert.deepEqual([...recipes.getHiddenEntrySlugs()], ['gone-private'])
  } finally { await rm(root, { recursive: true, force: true }) }
})
