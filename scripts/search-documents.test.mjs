import assert from 'node:assert/strict'
import test from 'node:test'
import { searchableGuide } from '../lib/search-documents.ts'
import { discoverRecipes, defaultFilters } from '../lib/recipe-discovery.ts'

const base = { title:'Project', tagline:'Description', description:'Existing materials', updated:'2026-01-01', slug:'body-match', tags:['voice-ai'], platforms:['Python'], useCases:[], capabilities:[], author:'Public author', guideSearchText:'Inventory recovery uses stockledgerrepair to restore a booth.\nShared credentials stay on the server.' }

test('static guide text includes code and link labels without HTML or executable payloads', () => {
 const markdown='<div>Inventory recovery</div>\n\n```sh\nstockledgerrepair --restore\n```\n[Rehearsal steps](https://example.com/private-path)\n<script>executeBadStuff()</script>'
 const text=searchableGuide(markdown)
 assert.match(text,/Inventory recovery/)
 assert.match(text,/stockledgerrepair --restore/)
 assert.match(text,/Rehearsal steps/)
 assert.doesNotMatch(text,/<div>|<script>|executeBadStuff|private-path/)
})
test('guide-only terms and incremental prefixes return a source excerpt; metadata matches rank first', () => {
 const title={...base,slug:'title-match',title:'Stockledgerrepair',guideSearchText:undefined}
 const results=discoverRecipes([base,title],{...defaultFilters,query:'stockledger'})
 assert.deepEqual(results.map(r=>r.slug),['title-match','body-match'])
 assert.match(results[1].searchExcerpt,/stockledgerrepair/)
 assert.equal(results[0].searchExcerpt,undefined)
 assert.equal(discoverRecipes([base],{...defaultFilters,query:'Python stockledgerrepair'}).length,1)
 assert.equal(discoverRecipes([base],{...defaultFilters,query:'stockledgerrepair',platforms:['iOS']}).length,0)
})
test('Chinese and Japanese queries, Topic aliases, prefixes and typos match public multilingual metadata', () => {
 const entry={...base,title:'Dumpling Booth',searchTerms:['饺子铺','餃子鋪','iRTE2026 · Agora Real-Time Intelligence Conference','语音互动','音声のエージェント'],guideSearchText:undefined}
 for(const query of ['饺','饺子','餃子','dumpl','dumplnig','iRTE 2026','rte2026','语音','音声','我想做一个语音智能体']) assert.equal(discoverRecipes([entry],{...defaultFilters,query}).length,1,query)
 assert.equal(discoverRecipes([entry],{...defaultFilters,query:'definitelynotinthisentry'}).length,0)
})

test('a contiguous guide phrase ranks above scattered metadata words', () => {
 const scattered={...base,slug:'scattered',title:'Inventory tools',capabilities:['Recovery'],guideSearchText:undefined}
 const exact={...base,slug:'phrase',title:'Booth setup'}
 assert.deepEqual(discoverRecipes([scattered,exact],{...defaultFilters,query:'inventory recovery'}).map(r=>r.slug),['phrase','scattered'])
})

test('page summaries ship without description or search vocabulary and expand to the shape cards use', async () => {
 const { compactSummaries, expandSummaries } = await import('../lib/recipe-discovery.ts')
 const showcase={slug:'body-match',title:'Project',summary:'Existing materials',compactSummary:'Description',thumbnail:'/recipes/project.webp',thumbnailAlt:'Project',thumbnailSource:'https://example.com/source',demoNote:'',labels:[],searchTerms:[],videoUrl:'https://example.com/video.mp4'}
 const entry={...base,guideSearchText:undefined,contentUpdatedAt:'2026-02-02',setup:{directory:'demo',testRequest:'Say hello'},searchTerms:['项目','プロジェクト'],showcase}
 const custom={...entry,slug:'custom',showcase:{...showcase,slug:'custom',title:'Short name',compactSummary:'A shorter line',thumbnailAlt:'A screenshot',demoNote:'Needs a key',labels:['Python'],searchTerms:['legacy']}}
 const [compact,kept]=compactSummaries([entry,custom])
 for(const field of ['searchTerms','description','contentUpdatedAt','setup']) assert.equal(field in compact,false,field)
 assert.deepEqual(compact.showcase,{thumbnail:'/recipes/project.webp',videoUrl:'https://example.com/video.mp4'})
 assert.deepEqual(kept.showcase,{title:'Short name',compactSummary:'A shorter line',thumbnail:'/recipes/project.webp',thumbnailAlt:'A screenshot',demoNote:'Needs a key',labels:['Python'],searchTerms:['legacy'],videoUrl:'https://example.com/video.mp4'})
 const [expanded,restored]=expandSummaries([compact,kept])
 const {compactSummary:_summary,...repeated}=showcase
 assert.deepEqual(expanded.showcase,{...repeated,summary:'',thumbnailSource:''},'repeated fields come back from the entry')
 assert.equal(expanded.description,'')
 assert.deepEqual([expanded.title,expanded.tagline,expanded.author,expanded.updated],[entry.title,entry.tagline,entry.author,entry.updated])
 assert.deepEqual({...restored.showcase,summary:showcase.summary,thumbnailSource:showcase.thumbnailSource},custom.showcase)
})
test('the search index restores description and vocabulary matches and keeps results unchanged once loaded', async () => {
 const { readSearchIndex, withSearchIndex } = await import('../lib/search-documents.ts')
 const { compactSummaries, expandSummaries } = await import('../lib/recipe-discovery.ts')
 const describe=entry=>({...entry,searchTerms:[entry.title,entry.tagline,entry.description,...entry.extra]})
 const full=describe({...base,slug:'dumpling',title:'Dumpling Booth',description:'Order from a lantern-lit stall by voice.',guideSearchText:'Fold with stockledgerrepair.',extra:['点心铺','屋台の紹介','Night market showcase']})
 const other=describe({...base,slug:'other',title:'Other',description:'A second entry.',guideSearchText:undefined,extra:[]})
 const shipped=expandSummaries(compactSummaries([full,other].map(({guideSearchText:_guide,extra:_extra,...entry})=>entry)))
 const index=readSearchIndex({version:1,documents:{dumpling:full.guideSearchText},terms:{dumpling:full.searchTerms,other:other.searchTerms}})
 const find=(recipes,query)=>discoverRecipes(recipes,{...defaultFilters,query}).map(r=>r.slug)
 // Before the index loads, the fields every summary carries still answer.
 assert.deepEqual(find(shipped,'dumpling'),['dumpling'])
 assert.deepEqual(find(shipped,'Public author').sort(),['dumpling','other'])
 assert.deepEqual(find(shipped,'python').sort(),['dumpling','other'])
 for(const query of ['点心','屋台','night market','lantern','stockledgerrepair']) assert.deepEqual(find(shipped,query),[],query)
 // Once loaded, every query answers exactly as it did with everything in the page.
 const loaded=withSearchIndex(shipped,index)
 for(const query of ['dumpling','Public author','python','点心','屋台','night market','lantern','lantern stall voice','second entry','stockledgerrepair','definitelynotinthisentry']) assert.deepEqual(find(loaded,query),find([full,other],query),query)
 assert.deepEqual(find(loaded,'lantern'),['dumpling'])
 assert.equal(withSearchIndex(shipped,undefined),shipped)
 assert.deepEqual(readSearchIndex({version:1,documents:{}}).terms,{},'an asset without vocabulary still searches guides')
 for(const bad of [null,{version:2,documents:{}},{version:1,documents:{a:1}},{version:1,documents:{},terms:{a:'x'}},{version:1,documents:{},terms:{a:[1]}}]) assert.throws(()=>readSearchIndex(bad))
})
