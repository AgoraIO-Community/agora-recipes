import assert from "node:assert/strict"
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import ts from "typescript"

// Exercise the real filesystem loader with isolated catalog fixtures, without
// a test-runner dependency or importing Next's server-only marker into Node.
const source = (await readFile(new URL("../lib/recipes.ts", import.meta.url), "utf8"))
  .replace('import "server-only"', "")
  .replace('"./recipe-prompt.mjs"', JSON.stringify(new URL("../lib/recipe-prompt.mjs", import.meta.url).href))
const valid = JSON.parse(await readFile(new URL("../content/recipes/aria-voice-sales-agent/recipe.json", import.meta.url), "utf8"))

test("catalog live-demo links never navigate to downloadable video files", async () => {
  const root = new URL("../content/recipes/", import.meta.url)
  for (const directory of await readdir(root, { withFileTypes: true })) {
    if (!directory.isDirectory() || directory.name.startsWith(".")) continue
    const entry = JSON.parse(await readFile(new URL(`${directory.name}/recipe.json`, root), "utf8"))
    if (!entry.demoUrl) continue
    assert.doesNotMatch(new URL(entry.demoUrl).pathname, /\.(?:mp4|webm|mov|m4v)$/i, `${directory.name}: recordings belong in media.videoUrl, not demoUrl`)
  }
})

async function load(meta, catalog = false) {
  const root = await mkdtemp(path.join(tmpdir(), "recipes-meta-"))
  try {
    const directory = path.join(root, "content", "recipes", "demo-fixture")
    await mkdir(directory, { recursive: true })
    await writeFile(path.join(directory, "recipe.json"), JSON.stringify(meta))
    const compiled = ts.transpileModule(source.replaceAll("process.cwd()", JSON.stringify(root)), {
      compilerOptions: { module: ts.ModuleKind.ESNext },
    }).outputText
    const { getAllRecipes, getAllEntries } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`)
    return catalog ? { entries: getAllEntries(), recipes: getAllRecipes() } : getAllRecipes()[0]
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test("optional demo links survive loading without a showcase entry", async () => {
  const noDemo = { ...valid }
  delete noDemo.demoUrl
  assert.equal((await load(noDemo)).demoUrl, undefined)
  for (const demoUrl of [valid.demoUrl, "https://testflight.apple.com/join/example"]) {
    assert.equal((await load({ ...valid, demoUrl })).demoUrl, demoUrl)
  }
})

test("demo links reject unsafe schemes, relative URLs, credentials, and wrong types", async () => {
  for (const demoUrl of ["http://example.com", "javascript:alert(1)", "/demo", "https://user:password@example.com", "", null, 42]) {
    await assert.rejects(load({ ...valid, demoUrl }), /demoUrl must be an absolute HTTPS URL without credentials/)
  }
})


test("Demo-only, video-only, and source-only entries load without a guide and stay outside Recipe APIs", async () => {
  const base = { ...valid }
  for (const key of ["recipeUrl", "mainRepoUrl", "demoUrl", "difficulty", "cli", "media"]) delete base[key]
  for (const material of [{ demoUrl: "https://example.com/demo" }, { mainRepoUrl: "https://github.com/example/project" }, { media: { videoUrl: "https://example.com/demo.mp4" } }]) {
    const { entries, recipes } = await load({ ...base, ...material }, true)
    assert.equal(entries.length, 1)
    assert.equal(recipes.length, 0)
    assert.equal(entries[0].primaryPrompt, "")
    assert.equal(entries[0].recipeDocument.fetchError, undefined)
  }
  await assert.rejects(load(base, true), /needs a Demo, video, source repository, or recipe/)
})

test("both contribution templates produce complete catalog JSON from verified project metadata", async () => {
  for (const name of ["demo", "recipe"]) {
    const template = JSON.parse(await readFile(new URL(`../templates/${name}.json`, import.meta.url), "utf8"))
    const payload = Object.fromEntries(Object.keys(template).map(key => [key, valid[key]]))
    assert.ok(Object.values(payload).every(value => value !== undefined), `${name}: every template field has a project value`)
    const json = JSON.stringify(payload)
    assert.doesNotMatch(json, /TODO:|github\.com\/OWNER\/REPO|example\.com/)
    const { entries, recipes } = await load(JSON.parse(json), true)
    assert.equal(entries.length, 1)
    assert.equal(entries[0].title, valid.title)
    assert.equal(recipes.length, name === "recipe" ? 1 : 0)
    if (name === "demo") {
      assert.equal(entries[0].recipeUrl, undefined)
      assert.equal(entries[0].mainRepoUrl, undefined)
      assert.equal(entries[0].difficulty, undefined)
    }
  }
})

test("a standalone GitHub guide derives its real source repository without changing its source URL", async () => {
  const meta = { ...valid }
  delete meta.mainRepoUrl
  const entry = await load(meta)
  assert.equal(entry.recipeUrl, valid.recipeUrl)
  assert.equal(entry.mainRepoUrl, new URL(valid.recipeUrl).origin + "/" + new URL(valid.recipeUrl).pathname.split("/").slice(1, 3).join("/"))
})

test("guide-specific field requirements stay conditional on the supplied materials", async () => {
  const demo = { ...valid }
  for (const key of ["recipeUrl", "mainRepoUrl", "difficulty", "cli"]) delete demo[key]
  await assert.rejects(load({ ...demo, difficulty: "Expert" }, true), /difficulty must be one of/)
  await assert.rejects(load({ ...valid, difficulty: undefined }), /difficulty must be one of/)
  const externalGuide = { ...valid, recipeUrl: "https://example.com/guide.md" }
  delete externalGuide.mainRepoUrl
  await assert.rejects(load(externalGuide), /needs mainRepoUrl for a guide outside GitHub/)
  const entry = await load({ ...externalGuide, mainRepoUrl: valid.mainRepoUrl })
  assert.equal(entry.recipeUrl, externalGuide.recipeUrl)
  assert.equal(entry.mainRepoUrl, valid.mainRepoUrl)
})

test("media metadata is validated independently from recommendations", async () => {
  await assert.rejects(load({ ...valid, media: { videoUrl: "javascript:alert(1)" } }), /media.videoUrl/)
  for (const thumbnail of ["//example.com/image.png", "https://user:pass@example.com/image.png", "javascript:alert(1)"]) {
    await assert.rejects(load({ ...valid, media: { thumbnail } }), /media.thumbnail/)
  }
  await assert.rejects(load({ ...valid, media: { labels: 42 } }), /media.labels/)
  await assert.rejects(load({ ...valid, media: { thumbnailScale: -1 } }), /thumbnailScale/)
})

const cliRecipe = {
  ...valid,
  tags: ["voice-ai"],
  cli: {
    projectType: "python",
    env: { examplePath: "server/.env.example", targetPath: "server/.env", appIdKey: "AGORA_APP_ID", appCertificateKey: "AGORA_APP_CERTIFICATE" },
    installCommand: "bun run setup",
    runCommand: "bun run dev",
  },
}
const withEngines = engineVersions => ({ ...cliRecipe, cli: { ...cliRecipe.cli, engineVersions } })

test("CLI engine versions load for dual-version and v2-only recipes without changing the base CLI block", async () => {
  const dual = { "2": { ref: "v2" }, "3": { ref: "main" } }
  const entry = await load(withEngines(dual))
  assert.deepEqual(entry.cli.engineVersions, dual)
  assert.equal(entry.cli.env.examplePath, cliRecipe.cli.env.examplePath)
  assert.equal(entry.cli.runCommand, cliRecipe.cli.runCommand)
  assert.deepEqual((await load(withEngines({ "2": { ref: "main" } }))).cli.engineVersions, { "2": { ref: "main" } })
  const override = {
    "2": { ref: "v2" },
    "3": {
      ref: "feat/v3-migration",
      env: { examplePath: "server/.env.example", targetPath: "server/.env.local", appIdKey: "AGORA_APP_ID", appCertificateKey: "AGORA_APP_CERTIFICATE" },
      installCommand: "make setup",
      runCommand: "make dev",
    },
  }
  assert.deepEqual((await load(withEngines(override))).cli.engineVersions, override)
})

test("CLI engine versions reject unsupported keys, invalid or duplicate refs, and partial env overrides", async () => {
  for (const engineVersions of [{}, [], null, "3", { "4": { ref: "main" } }, { v3: { ref: "main" } }, { "1": { ref: "main" } }]) {
    await assert.rejects(load(withEngines(engineVersions)), /cli\.engineVersions/)
  }
  for (const ref of ["", " ", "-main", "main branch", "feature..x", "main.lock", "refs/", "a:b", "a~1", "x^", "a\tb", undefined, 3]) {
    await assert.rejects(load(withEngines({ "3": { ref } })), /ref must be a valid nonempty Git ref/)
  }
  await assert.rejects(load(withEngines({ "2": { ref: "main" }, "3": { ref: "main" } })), /refs must identify distinct versions/)
  await assert.rejects(
    load(withEngines({ "2": { ref: "v2" }, "3": { ref: "main", env: { examplePath: "server/.env.example", targetPath: "server/.env" } } })),
    /env override must include "appIdKey"; it replaces the complete env block/,
  )
  await assert.rejects(
    load(withEngines({ "3": { ref: "main", env: { ...cliRecipe.cli.env, targetPath: "../.env" } } })),
    /env.targetPath must be a relative path inside the recipe/,
  )
  await assert.rejects(load(withEngines({ "3": { ref: "main", runCommand: " " } })), /runCommand must be a nonempty string/)
  await assert.rejects(load(withEngines({ "3": { ref: "main", branch: "main" } })), /unknown field "branch"/)
})

test("CLI engine versions are supported only for AI recipes", async () => {
  await assert.rejects(load({ ...withEngines({ "3": { ref: "main" } }), tags: ["voice-ai", "rtc"] }), /supported only for AI recipes/)
  await assert.rejects(load({ ...withEngines({ "3": { ref: "main" } }), tags: ["rtc"] }), /supported only for AI recipes/)
})

test("every official Agora CLI recipe declares engine versions", async () => {
  const root = new URL("../content/recipes/", import.meta.url)
  let declared = 0
  for (const directory of await readdir(root, { withFileTypes: true })) {
    if (!directory.isDirectory() || directory.name.startsWith(".")) continue
    const entry = JSON.parse(await readFile(new URL(`${directory.name}/recipe.json`, root), "utf8"))
    if (entry.author !== "Agora" || !entry.cli) continue
    const versions = Object.keys(entry.cli.engineVersions ?? {})
    assert.ok(versions.length > 0, `${directory.name}: official CLI recipes declare cli.engineVersions`)
    assert.ok(versions.every(version => version === "2" || version === "3"), `${directory.name}: engine versions are 2 or 3`)
    declared += 1
  }
  assert.ok(declared > 0)
})
