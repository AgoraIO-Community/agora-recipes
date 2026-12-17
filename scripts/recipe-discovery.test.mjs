import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import { BROWSE_RANK_LIMIT, BROWSE_ROW_LIMIT, browseRows, catalogMode, catalogVisibleCount, defaultFilters, discoverRecipes, readDiscoveryFilters, starterCategories, writeDiscoveryFilters } from '../lib/recipe-discovery.ts'
import { categories } from '../lib/categories.mjs'

const curated = JSON.parse(readFileSync(new URL('../content/showcase.json', import.meta.url)))
const recipes = readdirSync(new URL('../content/recipes/', import.meta.url), { withFileTypes: true })
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
  .map(({ name: slug }) => {
    const metadata = JSON.parse(readFileSync(new URL(`../content/recipes/${slug}/recipe.json`, import.meta.url)))
    const recommendedOrder = curated.findIndex(entry => entry.slug === slug)
    // Media remains searchable when an entry leaves the editorial recommendations.
    return { ...metadata, slug, ...(metadata.media ? { showcase: metadata.media } : {}), ...(recommendedOrder < 0 ? {} : { recommendedOrder }) }
  })
const search = (query, extra = {}) => discoverRecipes(recipes, { ...defaultFilters, query, ...extra })

test('automatic batches survive shared URLs and stay bounded by the filtered result count', () => {
  for (const value of ['', 'loaded=bad', 'loaded=-1', 'loaded=12.5', 'loaded=Infinity', 'loaded=9007199254740992']) assert.equal(catalogVisibleCount(new URLSearchParams(value), 110), 12)
  assert.equal(catalogVisibleCount(new URLSearchParams('loaded=36'), 110), 36)
  assert.equal(catalogVisibleCount(new URLSearchParams('loaded=120'), 110), 110)
  assert.equal(catalogVisibleCount(new URLSearchParams('loaded=36'), 8), 8)
  assert.equal(catalogVisibleCount(new URLSearchParams(), 0), 0)
  assert.equal(catalogVisibleCount(new URLSearchParams('all=1'), 110), 110, 'old expanded catalog links remain valid')
})

test('new language introductions and domain terms are searchable without losing Hindi vowel marks', () => {
  const localized = ['hi', 'es', 'pt-BR'].flatMap(locale => {
    const dictionary = JSON.parse(readFileSync(new URL(`../content/i18n/${locale}.json`, import.meta.url)))
    return recipes.map(recipe => ({ ...recipe, ...dictionary.entries[recipe.slug] }))
  })
  for (const query of ['transcripción', 'transcrição', 'मीटिंग', 'पॉडकास्ट']) assert.ok(discoverRecipes(localized, { ...defaultFilters, query }).length, query)
  const fixtures = ['की', 'का'].map((title, index) => ({ ...recipes[0], slug: `hindi-${index}`, title, tagline: '', description: '', tags: [], platforms: [], useCases: [], capabilities: [], author: '', mainRepoUrl: '' }))
  assert.deepEqual(discoverRecipes(fixtures, { ...defaultFilters, query: 'का' }).map(recipe => recipe.slug), ['hindi-1'])
})

test('shared catalog URLs preserve combined filters, Unicode queries, and their results', () => {
  const filters = { ...defaultFilters, query: '会议 Gemini', topic: 'voice', platforms: ['Python', 'iOS'], useCases: ['Meetings'], capabilities: ['Gemini', 'STT'], previewOnly: true, sort: 'updated' }
  const restored = readDiscoveryFilters(new URLSearchParams(writeDiscoveryFilters(filters).toString()))
  assert.deepEqual(restored, filters)
  assert.deepEqual(discoverRecipes(recipes, restored), discoverRecipes(recipes, filters))
})
test('invalid single-value URL filters fall back safely and repeated values are deduplicated', () => {
  assert.deepEqual(readDiscoveryFilters(new URLSearchParams('topic=unknown&category=invalid&sort=invalid&platform=Python&platform=Python&platform=')), { ...defaultFilters, platforms: ['Python'] })
})
test('clearing catalog filters removes obsolete parameters while keeping unrelated URL state', () => {
  const params = writeDiscoveryFilters(defaultFilters, new URLSearchParams('q=python&platform=Python&capability=STT&demo=1&sort=title&all=1&utm_source=rte'))
  assert.equal(params.toString(), 'all=1&utm_source=rte')
})

test('default catalog includes every recipe with curated recommendations first', () => {
  const results = discoverRecipes(recipes, defaultFilters)
  assert.equal(results.length, recipes.length)
  assert.deepEqual(results.slice(0, curated.length).map(recipe => recipe.slug), curated.map(entry => entry.slug))
  assert.ok(results.slice(curated.length).every(recipe => recipe.recommendedOrder === undefined))
})
test('Shopping and Support occupy the third and fourth recommendations in both catalog views', () => {
  for (const view of ['cards', 'list']) {
    assert.deepEqual(discoverRecipes(recipes, { ...defaultFilters, view }).slice(2, 4).map(recipe => recipe.slug), [
      'agora-voice-shopping-assistant-demo',
      'agora-customer-support-assistant-demo',
    ])
  }
})
test('list/card preference survives filtering, sorting, and shared URLs independently', () => {
  for (const sort of ['recommended', 'updated', 'title', 'stars']) {
    for (const view of ['cards', 'list']) {
      const filters = { ...defaultFilters, view, sort, category: 'sdk-quickstarts', tags: ['rtc'], platforms: ['Python'], query: 'voice' }
      assert.deepEqual(readDiscoveryFilters(writeDiscoveryFilters(filters)), filters)
    }
  }
  assert.equal(readDiscoveryFilters(new URLSearchParams('view=unknown')).view, 'cards')
})
test('GitHub-star sort keeps zero-star projects above unknown counts and breaks ties by title', () => {
  const fixtures = [
    { ...recipes[0], slug: 'unknown', title: 'A missing count', githubStars: undefined, recommendedOrder: 0 },
    { ...recipes[0], slug: 'zero', title: 'Zero', githubStars: 0 },
    { ...recipes[0], slug: 'b', title: 'B', githubStars: 12 },
    { ...recipes[0], slug: 'a', title: 'A', githubStars: 12 },
    { ...recipes[0], slug: 'popular', title: 'Popular', githubStars: 150 },
  ]
  assert.deepEqual(discoverRecipes(fixtures, { ...defaultFilters, sort: 'stars' }).map(recipe => recipe.slug), ['popular', 'a', 'b', 'zero', 'unknown'])
  assert.deepEqual(discoverRecipes(fixtures, { ...defaultFilters, sort: 'stars', view: 'list' }).map(recipe => recipe.slug), ['popular', 'a', 'b', 'zero', 'unknown'])
})
test('search spans fields, supports multiple words, and includes Chinese aliases', () => {
  assert.ok(search('Python CRM').some(recipe => recipe.slug === 'aria-voice-sales-agent'))
  assert.equal(search('财富热线')[0].slug, 'agora-rotary-dial-phone')
  assert.equal(search('  ARIA—sales  ')[0].slug, 'aria-voice-sales-agent')
  assert.ok(search('zicojiao podcasts').some(recipe => recipe.slug === 'agora-podcasts'))
  assert.ok(search('webhooks').some(recipe => recipe.slug === 'webhooks' && recipe.recommendedOrder === undefined))
})
test('topic, product area, category, platform, and preview filters combine without hiding valid matches', () => {
  const results = search('', { topic: 'tools', platforms: ['Python'], tags: ['rtc'], previewOnly: true })
  assert.deepEqual(results.map(recipe => recipe.slug), ['aria-voice-sales-agent'])
  const category = recipes.find(recipe => recipe.slug === 'aria-voice-sales-agent').category
  assert.deepEqual(search('', { topic: 'tools', platforms: ['Python'], tags: ['rtc'], category, previewOnly: true }).map(recipe => recipe.slug), ['aria-voice-sales-agent'])
  assert.equal(search('', { topic: 'tools', platforms: ['Python'], tags: ['rtc'], category: categories.find(item => item.id !== category).id, previewOnly: true }).length, 0)
  assert.equal(search('not-a-real-recipe-zzzz').length, 0)
})
test('descriptions, card summaries, natural phrases, and domain aliases are searchable', () => {
  assert.ok(search('pricing objections').some(recipe => recipe.slug === 'aria-voice-sales-agent'))
  assert.ok(search('how can I update my customer relationship management').some(recipe => recipe.slug === 'aria-voice-sales-agent'))
  assert.ok(search('会议助手').some(recipe => recipe.slug === 'agora-meeting-copilot'))
  assert.ok(search('语音转文字').some(recipe => recipe.slug === 'agora-meeting-copilot'))
  assert.ok(search('escape room').some(recipe => recipe.slug === 'agora-rotary-dial-phone'))
})
test('minor typos and swapped letters match across fields without fuzzy short-code matches', () => {
  assert.ok(search('pyhton CRM').some(recipe => recipe.slug === 'aria-voice-sales-agent'))
  assert.ok(search('transcripton').some(recipe => recipe.slug === 'agora-meeting-copilot'))
  assert.ok(search('pricng objecrtions').some(recipe => recipe.slug === 'aria-voice-sales-agent'))
  assert.equal(search('qzx').length, 0)
  assert.equal(search('pricing nonexistentcapability').length, 0)
})
test('exact title and description matches rank ahead of approximate matches', () => {
  const base = { ...recipes[0], title: '', tagline: '', description: '', author: '', slug: '', mainRepoUrl: '', tags: [], platforms: [], useCases: [], capabilities: [], showcase: undefined, recommendedOrder: undefined }
  const fixtures = [
    { ...base, slug: 'fuzzy', description: 'Transcripton' },
    { ...base, slug: 'description', description: 'Transcription' },
    { ...base, slug: 'title', title: 'Transcription' },
  ]
  assert.deepEqual(discoverRecipes(fixtures, { ...defaultFilters, query: 'transcription' }).map(recipe => recipe.slug), ['title', 'description', 'fuzzy'])
})
test('explicit date and alphabetical sorts override pinned order', () => {
  const alphabetical = search('', { sort: 'title' })
  assert.deepEqual(alphabetical.map(recipe => recipe.title), recipes.map(recipe => recipe.title).sort((a, b) => a.localeCompare(b)))
  const dates = search('', { sort: 'updated' }).map(recipe => recipe.updated)
  assert.deepEqual(dates, [...dates].sort().reverse())
})
test('all curated assets refer to known unique recipes, local or HTTPS posters, and canonical HTTPS media', () => {
  assert.equal(new Set(curated.map(entry => entry.slug)).size, curated.length)
  for (const recommendation of curated) {
    const entry = { slug: recommendation.slug, ...recipes.find(recipe => recipe.slug === recommendation.slug).media }
    assert.ok(recipes.some(recipe => recipe.slug === entry.slug))
    if (entry.thumbnail.startsWith('/')) {
      assert.ok(readFileSync(new URL(`../public${entry.thumbnail}`, import.meta.url)).length < 150_000)
    } else {
      const thumbnail = new URL(entry.thumbnail)
      assert.equal(thumbnail.protocol, 'https:')
      assert.equal(thumbnail.username, '')
      assert.equal(thumbnail.password, '')
      assert.equal(thumbnail.search, '')
      assert.equal(new URL(entry.thumbnailSource).protocol, 'https:')
    }
    for (const url of [entry.demoUrl, entry.videoUrl].filter(Boolean)) {
      assert.equal(new URL(url).protocol, 'https:')
      assert.equal(new URL(url).search, '')
    }
  }
  assert.equal(curated.find(entry => entry.slug === 'worldcupvoice').demoUrl, undefined)
})

test('platform choices use OR and combine with search and capability requirements', () => {
  const results = search('', { platforms: ['Python', 'iOS'] })
  assert.ok(results.some(recipe => recipe.platforms.includes('Python')))
  assert.ok(results.some(recipe => recipe.platforms.includes('iOS')))
  assert.ok(results.every(recipe => recipe.platforms.includes('Python') || recipe.platforms.includes('iOS')))
  assert.ok(search('CRM', { platforms: ['iOS', 'Python'] }).some(recipe => recipe.slug === 'aria-voice-sales-agent'))
  const fixture = { ...recipes[0], platforms: ['Web'], useCases: ['Meeting'], capabilities: ['Transcription'], demoUrl: undefined, showcase: undefined }
  assert.equal(discoverRecipes([fixture], { ...defaultFilters, capabilities: ['Transcription', 'Translation'] }).length, 0)
  assert.equal(discoverRecipes([fixture], { ...defaultFilters, platforms: ['Web'], useCases: ['Meeting', 'Education'], capabilities: ['Transcription'] }).length, 1)
})
test('demo availability is independent of homepage recommendations', () => {
  const fixture = { ...recipes[0], slug: 'native-demo', recommendedOrder: undefined, showcase: undefined, demoUrl: 'https://testflight.apple.com/join/example' }
  assert.equal(discoverRecipes([fixture], { ...defaultFilters, previewOnly: true }).length, 1)
  assert.equal(discoverRecipes([{ ...fixture, demoUrl: undefined }], { ...defaultFilters, previewOnly: true }).length, 0)
  assert.ok(recipes.filter(recipe => recipe.demoUrl).length >= 5)
})


test('materials combine without treating them as exclusive content types', () => {
  const fixtures = [
    { ...recipes[0], slug: 'all', demoUrl: 'https://example.com', recipeUrl: 'https://example.com/guide', mainRepoUrl: 'https://github.com/example/project', showcase: { videoUrl: 'https://example.com/video.mp4' } },
    { ...recipes[0], slug: 'demo-only', demoUrl: 'https://example.com', recipeUrl: undefined, mainRepoUrl: undefined, showcase: undefined },
  ]
  assert.deepEqual(discoverRecipes(fixtures, { ...defaultFilters, materials: ['demo'] }).map(r => r.slug).sort(), ['all', 'demo-only'])
  assert.deepEqual(discoverRecipes(fixtures, { ...defaultFilters, materials: ['demo', 'recipe'] }).map(r => r.slug), ['all'])
  const filters = { ...defaultFilters, materials: ['video', 'source'] }
  assert.deepEqual(readDiscoveryFilters(writeDiscoveryFilters(filters)), filters)
})

test('category ids filter the directory and survive shared URLs', () => {
  for (const { id } of categories) {
    const results = search('', { category: id })
    assert.deepEqual(results.map(recipe => recipe.slug).sort(), recipes.filter(recipe => recipe.category === id).map(recipe => recipe.slug).sort())
    assert.equal(readDiscoveryFilters(new URLSearchParams(`category=${id}`)).category, id)
    assert.equal(writeDiscoveryFilters({ ...defaultFilters, category: id }).toString(), `category=${id}`)
  }
  assert.equal(readDiscoveryFilters(new URLSearchParams('category=unknown')).category, 'all')
})
test('product areas use the tag facet, match any selected area, and keep legacy category links working', () => {
  assert.deepEqual(readDiscoveryFilters(new URLSearchParams('tag=rtc')), { ...defaultFilters, tags: ['rtc'] })
  assert.deepEqual(readDiscoveryFilters(new URLSearchParams('tag=rtc&tag=voice-ai&tag=rtc&tag=other')).tags, ['voice-ai', 'rtc'])
  for (const tag of ['voice-ai', 'rtc']) {
    const legacy = readDiscoveryFilters(new URLSearchParams(`category=${tag}`))
    assert.deepEqual(legacy, { ...defaultFilters, tags: [tag] }, 'a legacy product-area link is not a category')
    assert.equal(writeDiscoveryFilters(legacy, new URLSearchParams(`category=${tag}`)).toString(), `tag=${tag}`, 'the next URL update uses the tag facet')
    assert.deepEqual(discoverRecipes(recipes, legacy).map(recipe => recipe.slug).sort(), recipes.filter(recipe => recipe.tags.includes(tag)).map(recipe => recipe.slug).sort())
  }
  assert.equal(search('', { tags: ['voice-ai', 'rtc'] }).length, recipes.length)
  assert.deepEqual(readDiscoveryFilters(new URLSearchParams('category=healthcare-wellness&tag=voice-ai')), { ...defaultFilters, category: 'healthcare-wellness', tags: ['voice-ai'] })
})
test('the homepage browses rows until a query, refinement, sort, view, or loaded count asks for the directory', () => {
  for (const value of ['', 'utm_source=rte', 'q=', 'q=%20', 'category=unknown', 'topic=unknown', 'sort=recommended', 'view=cards', 'tag=other', 'demo=0', 'all=0']) assert.equal(catalogMode(new URLSearchParams(value)), 'browse', value)
  for (const value of ['q=voice', 'category=healthcare-wellness', 'category=rtc', 'category=voice-ai', 'tag=rtc', 'topic=voice', 'platform=Python', 'useCase=Meetings', 'capability=STT', 'material=demo', 'demo=1', 'sort=stars', 'view=list', 'loaded=12', 'loaded=36', 'all=1']) assert.equal(catalogMode(new URLSearchParams(value)), 'search', value)
  assert.equal(catalogMode(writeDiscoveryFilters(defaultFilters, new URLSearchParams('q=voice&category=sdk-quickstarts&tag=rtc&sort=title&view=list&utm_source=rte'))), 'browse', 'clearing every condition returns to the rows')
})
test('browse rows lead with the curated order, then every category in its declared order', () => {
  const rows = browseRows(recipes)
  assert.deepEqual(rows.featured.map(recipe => recipe.slug), curated.map(entry => entry.slug))
  assert.deepEqual(rows.categories.map(row => row.id), categories.map(category => category.id))
  assert.deepEqual(rows.recent.map(recipe => recipe.slug), search('', { sort: 'updated' }).slice(0, BROWSE_ROW_LIMIT).map(recipe => recipe.slug), 'the recent row uses the Recently updated sort')
  for (const row of rows.categories) {
    const all = search('', { category: row.id })
    assert.equal(row.total, all.length)
    assert.ok(row.entries.length > 0 && row.entries.length <= BROWSE_ROW_LIMIT)
    assert.deepEqual(row.entries.map(recipe => recipe.slug), all.slice(0, BROWSE_ROW_LIMIT).map(recipe => recipe.slug), 'rows use the default directory order')
  }
  assert.deepEqual(browseRows(recipes.filter(recipe => recipe.category !== 'devices-robotics')).categories.map(row => row.id), categories.map(category => category.id).filter(id => id !== 'devices-robotics'), 'an empty category has no row')
})
test('the numbered row keeps the Popular Use Cases order and the hub counts what the catalog has', () => {
  const members = JSON.parse(readFileSync(new URL('../content/topics/popular-use-cases/topic.json', import.meta.url))).members.map(member => member.slug)
  const ranked = recipes.map(recipe => members.includes(recipe.slug) ? { ...recipe, popularOrder: members.indexOf(recipe.slug) } : recipe)
  const rows = browseRows(ranked)
  assert.deepEqual(rows.popular.map(recipe => recipe.slug), members.slice(0, BROWSE_RANK_LIMIT), 'the collection order is the row order')
  assert.deepEqual(browseRows(recipes).popular, [], 'entries outside the collection are never numbered')
  assert.deepEqual(rows.stats, { projects: recipes.length, demos: recipes.filter(recipe => recipe.demoUrl).length, videos: recipes.filter(recipe => recipe.showcase?.videoUrl).length })
  for (const id of starterCategories) assert.ok(categories.some(category => category.id === id), `${id} is a declared category`)
})

test('the Start building strip links every SDK quickstart platform and model provider to matching entries', async () => {
  const { starterTiles } = await import('../lib/recipe-discovery.ts')
  const { platforms, providers } = starterTiles(recipes)
  const sdks = recipes.filter(recipe => recipe.category === 'sdk-quickstarts'), models = recipes.filter(recipe => recipe.category === 'model-starters')
  assert.deepEqual([...new Set(platforms.map(tile => tile.platform))].sort(), [...new Set(sdks.map(recipe => recipe.platforms[0]))].sort(), 'one tile per leading platform')
  for (const tile of platforms) {
    const matches = discoverRecipes(recipes, { ...defaultFilters, category: 'sdk-quickstarts', platforms: [tile.platform] })
    assert.equal(tile.count, matches.length, `${tile.platform}: the count is what its directory link shows`)
    assert.equal(tile.entry?.slug, matches.length === 1 ? matches[0].slug : undefined, `${tile.platform}: a single quickstart opens directly`)
  }
  assert.ok(sdks.every(recipe => platforms.some(tile => recipe.platforms.includes(tile.platform))), 'every quickstart is reachable from a tile')
  assert.ok(providers.length >= 3)
  for (const tile of providers) {
    const matches = discoverRecipes(recipes, { ...defaultFilters, category: 'model-starters', capabilities: [tile.capability] })
    assert.equal(tile.count, matches.length, tile.label)
    assert.ok(tile.count > 0 && tile.platforms.length > 0, tile.label)
  }
  assert.ok(models.every(recipe => providers.some(tile => recipe.capabilities.includes(tile.capability))), 'every model starter is reachable from a provider tile')
  assert.deepEqual(starterTiles([]), { platforms: [], providers: [] })
})
