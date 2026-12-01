import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { recipeInitCommand, buildRecipePrompt } from '../lib/recipe-prompt.mjs'
import { showsDocumentLanguageNote } from '../lib/documents.ts'
import { commandBlockCli, commandBlockHints, commandBlockRegion, commandBlockRegions, commandBlockViews } from '../lib/command-block.mjs'
import { promptLinks } from '../lib/prompt-links.mjs'
import { createHash } from 'node:crypto'

const read = relative => readFileSync(new URL(relative, import.meta.url), 'utf8')
const ts = (await import('typescript')).default
const installModule = ts.transpileModule(read('../components/cli-install.tsx'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
const install = { exports: {} }
new Function('require', 'exports', installModule)(() => ({}), install.exports)
const { cliInstallGuides } = install.exports
const commands = region => cliInstallGuides[region].steps.map(step => step.command)

test('the CLI command uses the verified setup directory, otherwise a neutral app directory', () => {
  assert.equal(recipeInitCommand({ setup: { directory: 'my-shopping-app', testRequest: 'Find shoes' } }, 'agora-voice-shopping-assistant-demo'), 'agora init my-shopping-app --recipe agora-voice-shopping-assistant-demo')
  assert.equal(recipeInitCommand({}, 'tool-calling'), 'agora init my-app --recipe tool-calling')
  assert.equal(recipeInitCommand({ setup: { directory: '' } }, 'tool-calling'), 'agora init my-app --recipe tool-calling')
})

test('the recipe page and its Markdown export share one CLI command helper', () => {
  for (const file of ['../components/pages/recipe-page.tsx', '../lib/recipe-markdown.ts']) {
    const source = read(file)
    assert.match(source, /recipeInitCommand\(/, file)
    assert.doesNotMatch(source, /agora init my-\$\{/, `${file} must not build its own directory name`)
  }
})

test('the guide-language note appears only for a known language that differs from the site', () => {
  assert.equal(showsDocumentLanguageNote(undefined, 'en'), false)
  assert.equal(showsDocumentLanguageNote('en', 'en'), false)
  assert.equal(showsDocumentLanguageNote('zh-Hans', 'en'), true)
  assert.equal(showsDocumentLanguageNote('en', 'ja'), true)
})

const document = { rawUrl: 'https://raw.githubusercontent.com/example/project/main/README.md' }
const meta = { title: 'Example', recipeUrl: 'https://github.com/example/project/blob/main/README.md', mainRepoUrl: 'https://github.com/example/project' }
const setupMeta = { ...meta, setup: { directory: 'my-app', testRequest: 'Hello' } }
const sha256 = text => createHash('sha256').update(text).digest('hex')
const ownKeys = 'This project uses Agora (China). Agora (China) does not provide managed model keys. Before starting the app, read the implementation guide and the env example to find which model provider keys are required (for example LLM, STT, TTS). Ask me for my own keys, write them only to the local env file, and never print them in chat.'

test('the run block offers CLI first when the recipe has cli, otherwise Prompt, and nothing without either', () => {
  assert.deepEqual(commandBlockViews(true, true), ['cli', 'prompt'])
  assert.deepEqual(commandBlockViews(false, true), ['prompt'])
  assert.deepEqual(commandBlockViews(true, false), ['cli'])
  assert.deepEqual(commandBlockViews(false, false), [])
  assert.equal(buildRecipePrompt({ title: 'Demo only' }, document, 'demo-only'), '', 'entries without a guide have no prompt and no block')
  const page = read('../components/pages/recipe-page.tsx')
  assert.doesNotMatch(page, /detail-actions|label="Copy prompt"|Try demo/, 'the hero has no action row, Copy prompt button or Demo button')
  const block = read('../components/recipe-command-block.tsx')
  assert.match(block, /<CopyTextButton [^>]*primary compact action=\{action\}/, 'the block Copy is always the primary action')
  assert.doesNotMatch(block, /primary=\{/, 'primary no longer depends on the Demo')
})

test('the install hint needs cli; only zh-Hans offers the region switch', () => {
  assert.deepEqual(commandBlockHints(false), [])
  assert.deepEqual(commandBlockHints(true), ['install'])
  assert.deepEqual(commandBlockRegions('zh-Hans'), ['cn', 'global'])
  for (const locale of ['en', 'zh-Hant', 'ja', 'hi', 'es', 'pt-BR']) assert.deepEqual(commandBlockRegions(locale), [], locale)
  const block = read('../components/recipe-command-block.tsx')
  assert.match(block, /<span className="command-block__start">\s*\{picker\}/, 'the region picker starts the field\'s action row and never changes the text area')
  assert.match(block, /<SelectTrigger variant="ghost"/, 'the region picker is the kit ghost Select')
  assert.doesNotMatch(block, /China region setup|RegionSetup/, 'the separate region popover is gone')
  const simplified = JSON.parse(read('../content/i18n/zh-Hans.json')).ui
  assert.equal(simplified['New to Agora CLI?'], '第一次用 Agora CLI？')
  assert.equal(simplified['Agora (China)'], 'Agora（中国区域）')
  assert.equal(simplified['Agora (Global)'], 'Agora（全球）')
  assert.equal(simplified['# Agora (China) needs your own model API keys'], '# Agora（中国区域）需自备模型 API Key')
})

test('the China note is shown above the commands but never copied', () => {
  const block = read('../components/recipe-command-block.tsx')
  assert.match(block, /cliText = region === "cn"/, 'the note is part of the displayed CLI text')
  assert.match(block, /value=\{key === "cli" \? cliText : activePrompt\}/, 'the field shows the note')
  assert.match(block, /useCopyAction\(content,/, 'Copy uses the commands, not the displayed text')
  assert.equal(commandBlockCli('agora init my-app --recipe x', 'cn'), 'agora login --region cn\nagora init my-app --recipe x', 'the copy payload holds only the commands')
})

test('zh-Hans starts on Agora (China); every other locale is always Agora (Global)', () => {
  assert.equal(commandBlockRegion('zh-Hans'), 'cn')
  for (const locale of ['en', 'zh-Hant', 'ja', 'hi', 'es', 'pt-BR']) assert.equal(commandBlockRegion(locale), 'global', locale)
  const block = read('../components/recipe-command-block.tsx')
  assert.match(block, /useState<CliRegion>\(commandBlockRegion\(locale\)/, 'the region is component state seeded from the locale')
  assert.doesNotMatch(block, /localStorage|sessionStorage|searchParams|geolocation/, 'no storage, URL parameter or location detection')
  assert.match(block, /<Select value=\{region\}/, 'the region choice is a Select driven by the component state')
  assert.match(read('../components/pages/recipe-page.tsx'), /chinaPrompt=\{locale === "zh-Hans"/, 'the China prompt is computed only for zh-Hans pages')
})

test('the Agora (China) CLI view logs in to the cn control plane before init, and copies both lines', () => {
  const init = 'agora init my-shopping-app --recipe agora-voice-shopping-assistant-demo'
  assert.equal(commandBlockCli(init, 'global'), init)
  assert.equal(commandBlockCli(init, 'cn'), `agora login --region cn\n${init}`)
  assert.match(read('../components/recipe-command-block.tsx'), /const content = view === "cli" \? cli : activePrompt/, 'Copy copies the displayed CLI text')
})

test('the global prompt stays byte-identical to staging for API, CLI and Markdown consumers', () => {
  assert.equal(sha256(buildRecipePrompt(setupMeta, document, 'example')), '9cd7346246a14739cfae8375c03d7eae5c87b59701f53dbfc35f898927e7b371')
  assert.equal(sha256(buildRecipePrompt(meta, document, 'example')), '00f54d576174875cbab1594d5a29c613da4679bb14a56a3cfb02a110e5353371')
  assert.equal(buildRecipePrompt(setupMeta, document, 'example', 'global'), buildRecipePrompt(setupMeta, document, 'example'))
})

test('the Agora (China) prompt opens with one preface and says the key rule once', () => {
  const setup = buildRecipePrompt(setupMeta, document, 'example', 'cn')
  assert.ok(setup.startsWith('This project uses Agora (China). Every agora login must use --region cn. Agora (China) has no managed model keys, so I supply my own model provider keys: find which ones are required (for example LLM, STT, TTS) in the implementation guide and the env example, ask me for them, write them only to the local env file, and never print them in chat.\n\nHelp me create and run the Example using Agora CLI.'))
  assert.match(setup, /Guide me through browser login when required\. Log in with agora login --region cn\./)
  assert.equal(setup.match(/managed model keys/g).length, 1, 'the key rule is not repeated in the body')
  assert.equal(setup.slice(setup.indexOf('Help me create')), buildRecipePrompt(setupMeta, document, 'example').replace('Guide me through browser login when required.', 'Guide me through browser login when required. Log in with agora login --region cn.'), 'after the preface the body is the global body with the cn login')
  const generic = buildRecipePrompt(meta, document, 'example', 'cn')
  assert.ok(generic.startsWith('This project uses Agora (China). Agora (China) has no managed model keys'), 'the generic prompt never logs in, so its preface omits the login sentence')
  assert.ok(generic.endsWith(buildRecipePrompt(meta, document, 'example')))
  assert.doesNotMatch(generic, /--region cn/)
})

test('the forbidden brand wording never appears in UI dictionaries or prompts', () => {
  const forbidden = /声网|聲網|shengwang/i
  for (const locale of ['zh-Hans', 'zh-Hant', 'ja', 'hi', 'es', 'pt-BR']) {
    const ui = JSON.parse(read(`../content/i18n/${locale}.json`)).ui
    for (const [key, value] of Object.entries(ui)) {
      // Existing editorial Topic copy predates this rule and is tracked separately.
      if (key.startsWith('Explore demos shared at Agora’s iRTE2026')) continue
      assert.doesNotMatch(`${key} ${value}`, forbidden, `${locale}: ${key}`)
    }
  }
  for (const file of ['../lib/recipe-prompt.mjs', '../components/recipe-command-block.tsx', '../components/cli-install.tsx']) assert.doesNotMatch(read(file), forbidden, file)
  for (const region of ['global', 'cn']) for (const m of [meta, setupMeta]) assert.doesNotMatch(buildRecipePrompt(m, document, 'example', region), forbidden)
})

test('prompt deep links follow each vendor’s documented format, IDEs first, and omit targets over their limit', () => {
  const links = promptLinks('Build it & test?')
  assert.deepEqual(links.map(link => link.id), ['cursor', 'vscode', 'zed', 'claude-code', 'codex'])
  const href = Object.fromEntries(links.map(link => [link.id, link.href]))
  assert.equal(href.cursor, 'https://cursor.com/link/prompt?text=Build%20it%20%26%20test%3F')
  assert.equal(href.vscode, 'vscode://agents/new?prompt=Build%20it%20%26%20test%3F')
  assert.equal(href.zed, 'zed://agent?prompt=Build%20it%20%26%20test%3F')
  assert.equal(href['claude-code'], 'claude-cli://open?q=Build%20it%20%26%20test%3F')
  assert.equal(href.codex, 'codex://new?prompt=Build%20it%20%26%20test%3F')
  assert.deepEqual(links.filter(link => link.external).map(link => link.id), ['cursor'], 'only the https link opens a new tab')
  assert.deepEqual(promptLinks(''), [])
  const claudeEdge = 'a'.repeat(5000)
  assert.ok(promptLinks(claudeEdge).some(link => link.id === 'claude-code'))
  assert.deepEqual(promptLinks(`${claudeEdge}a`).map(link => link.id), ['cursor', 'vscode', 'zed', 'codex'], 'Claude Code q is limited to 5,000 characters')
  const cursorEdge = 'a'.repeat(10000 - 'https://cursor.com/link/prompt?text='.length)
  assert.ok(promptLinks(cursorEdge).some(link => link.id === 'cursor'))
  assert.ok(!promptLinks(`${cursorEdge}a`).some(link => link.id === 'cursor'), 'Cursor URLs are limited to 10,000 characters')
  assert.ok(!promptLinks('你'.repeat(1700)).some(link => link.id === 'claude-code'), 'limits count the encoded text')
})

test('the Prompt menu holds only Open in destinations, each with a leading icon, joined to Copy without a separator', () => {
  const block = read('../components/recipe-command-block.tsx')
  assert.doesNotMatch(block, /Copy prompt|ButtonGroupSeparator/)
  assert.match(block, /label=\{t\("Open prompt in…"\)\}/)
  assert.match(block, /<Icon aria-hidden="true" \/>\{t\(link\.label\)\}/)
  for (const id of ['cursor', 'vscode', 'zed', 'claude-code', 'codex']) assert.match(block, new RegExp(`(^|[{ ,])"?${id}"?: `), `icon for ${id}`)
  const glyphs = read('../components/brand-glyphs.tsx')
  assert.match(glyphs, /CC0 1\.0/, 'glyph source and license are recorded')
  assert.match(glyphs, /fill="currentColor"/)
})

test('compact Copy keeps one label in every state and reserves no width', () => {
  const panel = read('../components/code-panel.tsx')
  assert.match(panel, /compact\s*\? <span className="copy-action__label"><span aria-hidden="false">\{t\(label\)\}<\/span><\/span>/)
})

test('the global Install popover lists the published Agora CLI installers and docs', () => {
  assert.deepEqual(commands('global'), ['curl -fsSL https://dl.agora.io/cli/install.sh | sh', 'irm https://dl.agora.io/cli/install.ps1 | iex', 'agora login'])
  assert.equal(cliInstallGuides.global.docsUrl, 'https://docs.agora.io/en/introduction/agora-cli')
})

test('the Agora (China) Install popover installs from the mirror, logs in with --region cn, and has no unverified docs link', () => {
  assert.deepEqual(commands('cn'), [
    'curl -fsSL https://dl.agora.io/cli/install.sh | AGORA_INSTALL_SOURCE=s3 sh',
    "$env:AGORA_INSTALL_SOURCE = 's3'; irm https://dl.agora.io/cli/install.ps1 | iex",
    'agora login --region cn',
  ])
  assert.equal(cliInstallGuides.cn.docsUrl, undefined)
  assert.match(read('../components/recipe-command-block.tsx'), /<CliInstall region=\{region\}/, 'the Install hint follows the block region')
})

// Render the real cover with stand-ins for framework-only modules.
const preview = ts.transpileModule(read('../components/recipe-preview.tsx'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
const { createRequire } = await import('node:module')
const requireReal = createRequire(import.meta.url)
const React = requireReal('react')
const { renderToStaticMarkup } = requireReal('react-dom/server')
const h = React.createElement
const stubs = {
  'next/image': { default: props => h('img', { src: props.src, alt: props.alt }) },
  '@/components/attribution-link': { AttributionLink: props => h('a', props) },
  '@/components/locale-provider': { useI18n: () => ({ t: (key, values = {}) => key.replace(/\{(\w+)\}/g, (_, name) => values[name]) }) },
  '@/components/design-system/glass-surface': { GlassSurface: ({ className, children }) => h('span', { className, 'data-material': 'liquid' }, children) },
  '@/components/ui/dialog': { DialogTrigger: ({ children }) => children },
  '@/components/recipe-video-dialog': { RecipeVideoDialog: ({ children }) => children },
  '@/components/recipe-generated-cover': { RecipeGeneratedCover: () => h('div', { 'data-generated-cover': true }) },
}
const previewModule = { exports: {} }
new Function('require', 'exports', preview)(name => stubs[name] ?? requireReal(name), previewModule.exports)
const cover = recipe => renderToStaticMarkup(h(previewModule.exports.RecipePreview, { recipe }))
const base = { slug: 'example', title: 'Example', showcase: { title: 'Example', thumbnail: '/x.png', thumbnailAlt: 'Example', labels: [] } }

test('the detail cover carries the Demo as a labelled glass action for every media combination', () => {
  const demoOnly = cover({ ...base, demoUrl: 'https://demo.example.com' })
  assert.match(demoOnly, /<a class="detail-preview__cover"[^>]*href="https:\/\/demo.example.com"/, 'without video the whole cover opens the Demo')
  assert.match(demoOnly, /data-material="liquid"[^>]*>.*Try demo<\/span>/, 'a persistent labelled glass Try demo action')
  assert.doesNotMatch(demoOnly, /Open demo|recipe-cover__demo/, 'no hover-only caption on the detail page')

  const videoOnly = cover({ ...base, showcase: { ...base.showcase, videoUrl: 'https://cdn.example.com/a.mp4', videoDuration: '1:10' } })
  assert.match(videoOnly, /<button[^>]*class="detail-preview__cover"/)
  assert.match(videoOnly, /1:10/)
  assert.doesNotMatch(videoOnly, /Try demo/)

  const both = cover({ ...base, demoUrl: 'https://demo.example.com', showcase: { ...base.showcase, videoUrl: 'https://cdn.example.com/a.mp4', videoDuration: '1:10' } })
  assert.match(both, /<button[^>]*class="detail-preview__cover"[^]*1:10[^]*<\/button><a class="detail-preview__demo"[^>]*aria-label="Try Example demo \(opens in a new tab\)"/, 'video stays on the cover button; Demo is a separate named sibling link')

  const noThumbnail = cover({ slug: 'example', title: 'Example', demoUrl: 'https://demo.example.com' })
  assert.match(noThumbnail, /data-generated-cover/, 'a Demo without media uses the generated cover')
  assert.match(noThumbnail, /Try demo/)
  assert.equal(cover({ slug: 'example', title: 'Example' }), '', 'no media and no Demo: no preview')
  assert.doesNotMatch(read('../components/recipe-preview.tsx'), /ExternalLink/)
})

test('a generated poster on the detail preview keeps its content above the media actions', () => {
  const css = read('../app/globals.css')
  assert.match(css, /\.detail-preview \{ --preview-action-offset: 12px; --preview-action-size: 36px;/, 'one source for the action geometry')
  assert.match(css, /\.detail-preview__action \{ position: absolute; bottom: var\(--preview-action-offset\); left: var\(--preview-action-offset\); \}/)
  assert.match(css, /\.detail-preview__demo \{ position: absolute; right: calc\(var\(--preview-action-offset\) - 5px\); bottom: calc\(var\(--preview-action-offset\) - 5px\);/, 'the 46px Demo hit area ends inside the band')
  assert.match(css, /@media \(max-width: 640px\) \{[^]*?\.detail-preview \{ --preview-action-offset: 10px; \}/, 'phones move the actions, and the band follows')
  assert.match(css, /\.detail-preview__frame:has\(\.detail-preview__action\) \.recipe-generated-cover \{ --poster-action-band: calc\(var\(--preview-action-offset\) \+ var\(--preview-action-size\) \+ 8px\); \}/)
  for (const [selector, inset] of [['.recipe-generated-cover', '6.5cqw'], ['.recipe-generated-cover__panel', '6cqw'], ['.recipe-generated-cover__code', '5cqw']]) {
    const rule = css.match(new RegExp(`^${selector.replace(/[.]/g, '\\.')} \\{[^}]*\\}`, 'm'))?.[0] ?? ''
    assert.match(rule, new RegExp(`padding: [^;]*max\\(${inset.replace('.', '\\.')}, var\\(--poster-action-band, 0px\\)\\);`), `${selector} reserves the band at its bottom`)
  }
  assert.match(css, /\.detail-preview__frame:has\(\.detail-preview__action\) :is\(\.recipe-generated-cover:not\(\[data-style=code\]\), \.recipe-generated-cover__panel\) \{ flex-wrap: wrap; column-gap: 100cqw; \}/, 'a tag row without room wraps out of the frame')
  assert.match(css, /\.detail-preview__frame:has\(\.detail-preview__action\) \.recipe-generated-cover__name \{ flex-shrink: 0; \}/, 'the name never shrinks')
})

// Render the real run block with stand-ins for the kit, so its markup can be asserted per view.
const blockSource = ts.transpileModule(read('../components/recipe-command-block.tsx'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
const element = tag => ({ children, className, asChild, value }) => asChild ? children : h(tag, { className, 'data-value': value }, children)
const kit = new Proxy({}, { get: (_, name) => name === '__esModule' ? undefined : name === 'IconButton' ? ({ label, className, children }) => h('button', { className, 'aria-label': label, 'data-kit': 'IconButton' }, children) : name === 'InputGroupTextarea' ? ({ value }) => h('textarea', { readOnly: true, value }) : element(`ds-${name}`) })
const blockStubs = {
  '@/components/locale-provider': { useI18n: () => ({ t: (key, values = {}) => key.replace(/\{(\w+)\}/g, (_, name) => values[name]), locale: 'en' }) },
  '@/components/code-panel': {
    useCopyAction: () => ({ state: 'idle', copy: () => {} }),
    CopyTextButton: ({ text, subject, primary, compact }) => h('copy-button', { subject, primary: String(Boolean(primary)), compact: String(Boolean(compact)), length: text.length }),
    CodePanel: ({ code, variant, wrap, copyable }) => h('code-panel', { variant, wrap: String(Boolean(wrap)), copyable: String(copyable) }, code),
  },
  '@/components/cli-install': { CliInstall: () => null },
  '@/components/brand-glyphs': { ClaudeGlyph: () => null, CursorGlyph: () => null, ZedGlyph: () => null },
  '@/lib/command-block.mjs': { commandBlockCli, commandBlockHints, commandBlockRegion, commandBlockRegions, commandBlockViews },
  '@/lib/prompt-links.mjs': { promptLinks },
  'lucide-react': new Proxy({}, { get: (_, name) => name === '__esModule' ? undefined : () => h('svg', { 'data-icon': name }) }),
}
const blockModule = { exports: {} }
new Function('require', 'exports', blockSource)(name => blockStubs[name] ?? (name.startsWith('@/components/ui/') ? kit : requireReal(name)), blockModule.exports)
const runBlock = props => renderToStaticMarkup(h(blockModule.exports.RecipeCommandBlock, props))
const prompt = 'Help me create and run the Example using Agora CLI.'

test('the expand action and full-prompt dialog belong to the Prompt view only', () => {
  const promptOnly = runBlock({ prompt })
  assert.equal(promptOnly.match(/aria-label="View full prompt"/g)?.length, 1, 'one View full prompt action')
  assert.match(promptOnly, /<button class="command-block__expand" aria-label="View full prompt" data-kit="IconButton"><svg data-icon="Maximize2">/, 'a Maximize2 icon button at the addon start')
  assert.ok(promptOnly.indexOf('command-block__expand') < promptOnly.indexOf('<copy-button'), 'the expand action precedes the Copy group')
  const dialog = promptOnly.slice(promptOnly.indexOf('<ds-DialogContent'))
  assert.match(dialog, /<ds-DialogHeader><ds-DialogTitle>Prompt<\/ds-DialogTitle><\/ds-DialogHeader>/, 'the header title reuses the tab label')
  assert.match(dialog, new RegExp(`<ds-DialogBody><code-panel variant="embedded" wrap="true" copyable="false">${prompt}</code-panel></ds-DialogBody>`), 'the body is the embedded wrapping CodePanel with the full prompt')
  assert.match(dialog, new RegExp(`<ds-DialogFooter><copy-button subject="Recipe prompt" primary="true" compact="true" length="${prompt.length}"></copy-button></ds-DialogFooter>`), 'one primary compact Copy in the footer')

  const cliFirst = runBlock({ command: 'agora init my-app --recipe example', prompt })
  assert.doesNotMatch(cliFirst, /View full prompt|ds-DialogContent/, 'the CLI view has no expand action')
  assert.doesNotMatch(runBlock({ command: 'agora init my-app --recipe example' }), /View full prompt/)
})

test('the read-only field keeps a minimum of --composer-lines lines and grows as the flexible part', () => {
  const controls = read('../components/design-system/controls.css')
  const rule = controls.match(/\.ag-input-group \.ag-composer-textarea\[readonly\] \{([^}]*)\}/)[1]
  assert.match(rule, /flex: 1 1 0;/)
  assert.match(rule, /min-height: calc\(var\(--composer-lines, 3\) \* 1\.65em \+ 12px\);/)
  assert.match(rule, /height: auto;/)
  assert.match(controls, /\.ag-input-group:has\(\.ag-composer-textarea\[readonly\]\) \{ flex-direction: column;/)
  const page = read('../app/globals.css')
  assert.match(page, /\.detail-overview--media:has\(> \.detail-overview__content > \.detail-command\) \{ align-items: stretch; \}/, 'media columns with a run block share one height')
  assert.match(page, /\.detail-overview--media:has\(> \.detail-overview__content > \.detail-command\) \.detail-preview__cover \{ flex: 1 0 auto; \}/, 'the preview frame is 16:9 at minimum and grows with the text column')
  assert.match(page, /\.detail-preview__cover > :is\(img, \.recipe-generated-cover\) \{ position: absolute; inset: 0; \}/, 'image and generated poster fill a grown frame')
  assert.match(page, /\.detail-preview__cover img \{[^}]*object-fit: cover;/, 'the image crops, never letterboxes or stretches')
  assert.match(page, /\.detail-overview\.detail-overview--run-block \.detail-command \{[^}]*align-self: stretch;/, 'the guide-only run block stretches')
  assert.match(page, /\.detail-overview\.detail-overview--run-block \.detail-meta \{ align-self: end; \}/, 'a taller run block pins the guide-only meta row to the bottom')
  assert.match(page, /\.detail-overview \.command-block__field \{ --composer-lines: 2; \}/, 'two-column heroes need two lines')
  assert.doesNotMatch(page, /\.recipe-help-dialog/, 'the help dialog width is the registered reading size')
  const twoColumn = page.slice(page.indexOf('@media (min-width: 901px) {'), page.indexOf('\n}\n', page.indexOf('@media (min-width: 901px) {')))
  for (const rule of ['.detail-overview--media { grid-template-columns: repeat(2,minmax(0,1fr));', '.detail-overview.detail-overview--run-block > .detail-overview__content { grid-template-columns: repeat(2,minmax(0,1fr));', '.detail-preview__cover { flex: 1 0 auto; }', '--composer-lines: 2;'])
    assert.ok(twoColumn.includes(rule), `two columns, growth and the two-line field exist only from 901px: ${rule}`)
  const tablet = page.slice(page.indexOf('@media (max-width: 900px) {'))
  assert.match(tablet, /\.detail-overview--media \{ grid-template-columns: minmax\(0,1fr\);/, 'one column at 900px and below')
  assert.match(tablet, /\.recipe-detail \.detail-preview \{ grid-row: 1; \}/, 'the preview leads the one-column hero')
  assert.match(tablet, /\.detail-overview:not\(\.detail-overview--media\) > \.detail-overview__content \{ display: block; \}/, 'guide-only pages stack at 900px and below')
  assert.match(page, /\.command-block__view:not\(\[hidden\]\) \{[^}]*min-block-size: auto;/, 'the tab panel never shrinks below its field')
})

test('dialogs register one reading size used by the full prompt and the help steps', () => {
  assert.match(read('../components/design-system/panels.css'), /\.ag-dialog-panel\[data-size=reading\] \{ max-width: 720px; \}/)
  assert.match(read('../components/ui/dialog.tsx'), /data-size=\{size\}/)
  assert.match(read('../components/recipe-command-block.tsx'), /<DialogContent size="reading"[^>]*data-dialog="full-prompt">/)
  assert.match(read('../components/how-to-use-recipes.tsx'), /<DialogContent size="reading"/)
  assert.match(read('../components/design-system/showcase.tsx'), /<DialogContent size="reading" data-reference="dialog-reading">/)
})

test('the hero meta row keeps its icons on the first line and drops the date when narrow', () => {
  const page = read('../components/pages/recipe-page.tsx')
  assert.match(page, /<div className="detail-meta detail-meta--recipe"><span className="detail-meta__items">[^]*<\/time><\/span>\s*<span className="detail-meta__actions">/, 'items are grouped apart from the icon actions')
  const css = read('../app/globals.css')
  assert.match(css, /\.detail-meta--recipe > \.detail-meta__actions \{[^}]*flex: none;/)
  assert.match(css, /@container \(max-width: 500px\) \{ \.detail-meta__items > time \{ display: none; \} \}/)
})
