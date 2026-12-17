# Agora Recipes

## Platform

web

## Users

RTE conference visitors arriving by QR code need to understand what they can build and find an existing demo. Returning developers need to find a specific capability and its implementation guide.

## Product Purpose

A searchable catalog of Agora voice AI and real-time communication recipes. Recipe pages combine implementation metadata with markdown fetched from the implementation repository at build time. Copying a recipe prompt into a coding agent is the primary build action; full prompts and CLI commands are available on demand, with the implementation guide and its outline directly below.

## Capabilities and Constraints

The local catalog includes every recipe. The homepage opens on a browse hub: a full-bleed cinematic hero showing one curated project at a time with a filmstrip for the rest, a static introduction with a category index that jumps to each group, then static editorial bands between looping rows of large cards. The bands are a Start building index of SDK quickstarts and model starters, one curated collection with links to the others, and the catalog in numbers; the rows are Recently updated, a numbered Popular Use Cases row in the collection's own order, and one row per remaining category with a See all action. Searching, See all, Browse all, or any filter, sort or list-view choice shows the directory grid instead, and clearing them returns to the hub. Row cards show a 16:9 cover, the name and one line of technology; directory entries keep the full card layout, including technology, difficulty, author details, and available preview actions. Real media keeps its full-width cover on desktop and phones. Cards in a grid share a height, with bounded covers and copy. Missing or failed images use a static generated poster from the shared kit; on row cards it shows a distinguishing capability over a varied motif instead of repeating the name. Card titles, metadata and authors retain the same alignment. The hero changes only when the visitor picks a project, and rows wrap around only as the visitor swipes or steps them; nothing advances on its own. In the directory, more entries load automatically in batches on scroll; search and filters always cover every recipe. Video plays on-site and live demos open externally. Video cards reveal a play label on mouse hover, then start a muted inline preview after two seconds; leaving restores the poster. Touch and reduced-motion/data preferences keep explicit playback. Curated Collections provide independent collections and activity/history pages; the homepage remains one catalog, with a compact Collections navigation item. No new demo services or deployment are in scope. Catalog and curation remain in the repository; database and upload infrastructure remain out of scope. Recipe submissions use PRs to staging, with an optional AI prompt that prepares catalog JSON and opens the PR. Issues are for bugs and questions; no site account or intake backend is added.

Appearance always follows the system setting, before first paint and on live changes. There is no manual theme toggle; old saved overrides are ignored. On desktop the homepage search sits in the header beside the navigation; on phones the same input docks there, with a filter action, after it scrolls away. Catalog entries load automatically in batches of 12 as the visitor scrolls. Platform filters in the refinement sheet support multiple selections. Any recipe can provide an optional HTTPS Demo link, independently of homepage curation. Local search includes descriptions and card summaries, tolerates small typos, and recognizes common English/Chinese domain terms. Search and filters retain the selected layout. Cards are the default; an explicit card/list control selects compact rows on desktop and two-column text cards on phones. Category and the Voice AI / RTC product area are refinements in the sheet and removable conditions beside the result count; earlier `category=voice-ai` and `category=rtc` links still apply that product area. Most popular uses a dated GitHub-star snapshot refreshed with `npm run stars:refresh`; recommendations and topic shortcuts remain editorial selections. The browse hub, search, filters, sorting, and loaded count are shareable in the URL; detail links preserve their validated source catalog address and restore a scroll snapshot scoped to that exact address. Direct links use the locale catalog fallback. Advanced filters use a bounded sheet with searchable groups and result counts. It does not require a hosted search service.

Entries may provide any combination of Demo, video, source, and Recipe. Only configured guides are fetched during builds. Entries without guides remain outside Recipe-specific APIs and Markdown routes. Media is editable in entry metadata; the recommendation file owns ordered slug references only. Material filters use AND while platform selections retain OR.

Content cards never show curated Collection names, badges, or links, except the Popular Use Cases label. Curated Collection pages use explicit entry membership, optional activity sections and edition awards, and the shared header navigation. Confirmed author README language selection, localized sharing, and seven bounded analytics event families sent to the existing Vercel project and the requested PostHog project extend the same build and component patterns. Keep legacy `?topic=` quick filters independent from curated Collections. See [P0 verification and release notes](docs/phase-one-p0.md) for build/browser verification, the existing Analytics audit, and remaining release dependencies.

## Brand Commitments

Collection covers express a curated theme with original #Topic illustrations or
attributed activity artwork. They do not depict an individual recipe's interface
or create technical tags. Keep author screenshots and recordings on recipe cards.

Use Agora Website typography and solid materials for ordinary controls and complete Liquid Glass for floating actions, menus, and dialogs. Open the homepage on the cinematic hero, then a short left-aligned introduction with the category index, followed by static bands and looping rows with generous space between them. Category, product-area, technology, use-case, and capability filters belong in the refinement sheet. Provide complete system-selected light and dark appearances, use real media and opaque reading surfaces, and keep phone cards in two columns. Compactness comes from clear grouping and progressive disclosure, with readable text and space between groups. Controls share 6px corners and neutral solid states; showcase surfaces use 16px corners on desktop and 12px on phones. Keep forms and reading opaque inside floating surfaces. Light floating panels use one continuous opaque interior, with the complete optical effect confined to a narrow outer rim; menu selection uses a quiet neutral fill. Keep cards, images, links, controls, labels, and icons stationary on hover. Use color, border, underline, and opacity for hover feedback; reserve motion for explicit state changes and honor reduced motion. Avoid ambient animation. English is the default. Navigation, controls, and entry introductions also support zh-Hans, zh-Hant, ja, hi, es, and pt-BR through separate presentation dictionaries. Author credit, submitted URLs, and original guide documents remain unchanged.

## Evidence on Hand

The curated recipes include Agora Rotary Dial Phone, Agora Podcasts, Aria Voice Sales Agent, Agora Meeting Copilot, WorldCupVoice, React Live Video, Agora Arena, and Draw & Guess. They have existing screenshots, video, or GIF assets. Meeting Copilot requires an API key for its AI experience. WorldCupVoice has an existing video but no verified public live demo. Public entry pages and video playback were checked; complete voice and multi-device RTC sessions were not verified.

## Product Principles

- Explain the outcome before implementation details.
- Let visitors see or try existing work before reading a recipe.
- Keep media availability and setup requirements truthful.
- Keep curation lightweight and editable in the repository.
