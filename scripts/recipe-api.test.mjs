import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import ts from "typescript"
import { buildRecipePrompt } from "../lib/recipe-prompt.mjs"

// Exercise the actual handlers with a small in-memory catalog and no Next runtime.
function moduleUrl(file, imports = {}) {
  const source = readFileSync(new URL("../" + file, import.meta.url), "utf8")
    .replace('import "server-only"', "")
    .replace(/from "(@\/lib\/[^"]+)"/g, (_, name) => 'from "' + imports[name] + '"')
  return data(ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext,
  }}).outputText)
}
function data(source) {
  return "data:text/javascript;base64," + Buffer.from(source).toString("base64")
}
const apiUrl = moduleUrl("lib/recipe-api.ts", { "@/lib/site": moduleUrl("lib/site.ts") })
const { toRecipeApiDetail, toRecipeApiSummary } = await import(apiUrl)
const read = slug => ({ slug, ...JSON.parse(readFileSync(new URL("../content/recipes/" + slug + "/recipe.json", import.meta.url))) })
const first = { ...read("agora-clinic-appointment-assistant-demo"), primaryPrompt: "SECRET", recipeDocument: { rawUrl: "https://example.org/doc", markdown: "SECRET" } }
const community = { ...first, slug: "community", author: "agora" }
const rtc = { ...first, slug: "rtc-only", tags: ["rtc"], cli: undefined, demoUrl: undefined, embeddable: undefined }
const imports = {
  "@/lib/recipe-api": apiUrl,
  "@/lib/recipes": data(`export const getAllRecipes = () => ${JSON.stringify([community,first,rtc])}
    export const getRecipe = slug => getAllRecipes().find(item => item.slug === slug)`),
}
const list = (await import(moduleUrl("app/api/v1/recipes/route.ts", imports))).GET
const detail = (await import(moduleUrl("app/api/v1/recipes/[slug]/route.ts", imports))).GET
const request = type => new Request("https://recipes.agora.io/api/v1/recipes?type=" + type)
const get = slug => detail(request("all"), { params: Promise.resolve({ slug }) })

test("v1 remains official only, typed, cacheable and backward compatible", async () => {
  const result = list(request("all"))
  assert.equal(result.headers.get("cache-control"), "public, max-age=300, s-maxage=300, stale-while-revalidate=3600")
  const catalog = await result.json()
  assert.equal(catalog.schemaVersion, 1)
  assert.equal(catalog.total, 2)
  assert.equal(catalog.items.length, 2)
  assert.equal((await get(community.slug)).status, 404)
  assert.equal((await get("missing")).status, 404)
  assert.equal(list(request("other")).status, 400)
  for (const type of ["ai", "rtc"]) {
    const { items } = await list(request(type)).json()
    assert.deepEqual(items.map(item => item.type), [type])
  }
  const old = (await (await get(first.slug)).json()).recipe
  assert.equal(old.primaryPrompt, first.primaryPrompt)
  assert.deepEqual(old.cli, first.cli)
  assert.equal(old.recipeRawUrl, first.recipeDocument.rawUrl)
  assert.equal(old.recipeUrl, first.recipeUrl)
  assert.doesNotMatch(JSON.stringify(catalog), /SECRET|primaryPrompt|recipeDocument|recipeRawUrl|examplePath|appCertificateKey|setup|markdown|"cli":/)
})

test("CLI and iframe are independent opt-ins and disabled values are omitted", () => {
  const item = toRecipeApiSummary({ ...first, demoUrl: "https://example.org/demo?a=1" })
  assert.equal(item.embedUrl, "https://example.org/demo?a=1&embed=true")
  assert.equal(toRecipeApiSummary({ ...first, embeddable: false }).embedUrl, undefined)
  for (const recipe of [community, rtc, { ...first, slug: "bad;command" }]) {
    const summary = JSON.parse(JSON.stringify(toRecipeApiSummary(recipe)))
    assert.equal(summary.cliAvailable, false)
    assert.ok(!("cliCommand" in summary))
  }
  assert.equal(toRecipeApiSummary(community).embeddable, false)
  assert.equal(toRecipeApiSummary(rtc).embeddable, false)
})

test("the six demos recommend the standard development command after init", () => {
  for (const name of ["financial-verification", "recruitment-screening-assistant", "vehicle-service", "rental-follow-up", "dental-reminder", "service-feedback-survey"]) {
    const meta = read(`agora-${name}-demo`)
    const summary = toRecipeApiSummary(meta)
    const recipeDocument = { rawUrl: meta.recipeUrl }
    const primaryPrompt = buildRecipePrompt(meta, recipeDocument, meta.slug)
    const detail = toRecipeApiDetail({ ...meta, recipeDocument, primaryPrompt })
    assert.equal(summary.cliCommand, `agora init my-app --recipe ${meta.slug}`)
    assert.equal(detail.cliCommand, summary.cliCommand)
    assert.ok(!("cli" in summary))
    assert.equal(detail.cli.runCommand, "pnpm run dev", meta.slug)
    const guidance = [detail.tagline, detail.description, detail.primaryPrompt, detail.cli.installCommand].join("\n")
    if (name === "financial-verification") {
      assert.doesNotMatch(guidance, /dev:voice|cloudflared|tunnel|AGENT_TOOL_SERVER_URL/i)
    }
    if (name === "recruitment-screening-assistant" || name === "vehicle-service") {
      assert.doesNotMatch(guidance, /\b(?:3212|3213)\b/)
    }
  }
})

test("bank profile verification stays on the form before voice actions", () => {
  const bank = toRecipeApiSummary(read("agora-financial-verification-demo"))
  assert.match(bank.tagline, /verify .* on screen/i)
  assert.match(bank.description, /only .*on-screen form/i)
})

test("dental rescheduling requires the owner to confirm the new time on screen", () => {
  const dental = toRecipeApiSummary(read("agora-dental-reminder-demo"))
  assert.match(dental.description, /only the owner.*confirm the new time on screen/i)
})

test("the dental setup prompt uses the directory shown in the copyable CLI command", () => {
  const meta = read("agora-dental-reminder-demo")
  const prompt = buildRecipePrompt(meta, { rawUrl: meta.recipeUrl }, meta.slug)
  assert.ok(prompt.includes(`${toRecipeApiSummary(meta).cliCommand} --project`))
})

test("a withdrawn demo omits its links and leaves the recipe and other demos in place", async () => {
  const { demoUrl: _demo, ...withdrawn } = { ...first, slug: "withdrawn", embeddable: false }
  const url = moduleUrl("app/api/v1/recipes/route.ts", { ...imports,
    "@/lib/recipes": data(`export const getAllRecipes = () => ${JSON.stringify([withdrawn, first])}`) })
  const { items, total } = await (await import(url)).GET(request("all")).json()
  assert.equal(total, 2)
  const item = items.find(entry => entry.slug === "withdrawn")
  assert.equal(item.embeddable, false)
  assert.ok(!("demoUrl" in item))
  assert.ok(!("embedUrl" in item))
  assert.equal(item.recipeUrl, first.recipeUrl)
  assert.equal(item.cliAvailable, true)
  assert.equal(items.find(entry => entry.slug === first.slug).embedUrl, first.demoUrl + "?embed=true")
  // Even an unvalidated opt-in cannot produce an embed without a demo.
  assert.equal(toRecipeApiSummary({ ...withdrawn, embeddable: true }).embeddable, false)
})

test("the ten launch entries have complete, correctly routed preview metadata", () => {
  for (const name of ["voice-shopping-assistant","customer-support-assistant","clinic-appointment-assistant","restaurant-ordering","hotel-reception-assistant","travel-booking-assistant","rental-follow-up","speaking-coach","recruitment-screening-assistant","dental-reminder"]) {
    const slug = "agora-" + name + "-demo"
    const item = toRecipeApiSummary(read(slug))
    for (const key of ["title","tagline","description","platforms","useCases","capabilities","difficulty","updated"]) assert.ok(item[key]?.length, slug + " " + key)
    assert.equal(item.official, true)
    assert.equal(item.mainRepoUrl, "https://github.com/AgoraIO-Community/" + slug)
    assert.equal(item.recipeUrl, item.mainRepoUrl + "/blob/main/RECIPE.md")
    assert.equal(new URL(item.recipePageUrl).pathname, "/recipes/" + slug)
    assert.equal(new URL(item.docsUrl).origin, "https://docs.agora.io")
    assert.equal(new URL(item.demoUrl).protocol, "https:")
    assert.equal(item.cliAvailable, true)
    assert.equal(item.cliCommand, "agora init my-app --recipe " + slug)
    assert.equal(item.embedUrl, item.embeddable ? item.demoUrl + "?embed=true" : undefined)
  }
})
