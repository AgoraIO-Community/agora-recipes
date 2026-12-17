# AGENTS.md

This file guides AI agents and human contributors working in `agora-recipes`.

## Scope

This repository is the Next.js catalog site for Voice AI and RTC projects and recipes. Contributors add entry metadata under `content/recipes/`. For entries with a guide, the build step fetches the configured Markdown and writes static artifacts under `content/generated/recipes/`.

Runnable implementations live elsewhere. In `recipe.json`, `mainRepoUrl` points to the implementation repository and `recipeUrl` points to the public Markdown guide. Demo-only, video-only, and source-only entries do not require a guide.

## How to Work in This Repo

### Owner UI decisions — do not regress

- Follow the system light/dark preference before first paint and on live changes. Do not add a manual theme toggle or restore previously saved overrides. Read DESIGN.md when changing theme colors or shared control materials.
- Keep the Agora site header and navigation on the homepage and recipe detail pages. By default the homepage is the browse hub. It opens on a full-bleed cinematic hero under a clear header: one project from the recommendation list at a time, its cover edge to edge, a large title and its actions at the lower left. The list leads with illustrated, high-impact covers. The hero has no label above the title. It is an auto-rotating carousel, about 5.5 seconds a project with a quick cross-fade, and it must keep: a visible pause/resume control; a hold on mouse hover, on keyboard focus inside it, while its video dialog is open, while the tab is hidden and while it is off screen; no rotation at all with reduced motion; and polite announcements for the visitor's own choices only. One thin progress segment per project shows position and jumps when pressed, beside previous/next and a small Up next preview; do not bring back the thumbnail filmstrip. Hero actions are Watch video, Try demo, then View recipe / View project, each with its icon. A static introduction with the page title and a quiet category index follows; the index lists every category in `lib/categories.mjs` with its count, jumps to its row or group, and ends with Browse all. Below it, static editorial bands alternate with horizontally scrolling rows of large cards: a Start building strip of light tiles, one per SDK platform and one per model provider (names as text wordmarks, no logo images, no heavy panels), Recently updated, a numbered Popular Use Cases row in the collection's curated order, one row per remaining category in that order with a See all action, a collection band between rows, and a closing band with the catalog in numbers and Browse all. The hub shows no view or sort controls; the filter entry sits beside the category index. A search query, See all, Browse all, a Start building tile, or any filter, sort, or list-view choice replaces the hub with the search-and-filter directory and its toolbar; clearing them returns to the hub, and both states live in the URL. Every row opens flush with its first card at the page gutter and peeks only at its end; it fades clipped edges once moved, overlays row-height previous/next actions, and shows quiet page markers in its header. Rows loop only in response to visitor input: swiping, scrolling or previous/next wraps past the last card to the first, and no row auto-advances. On desktop the homepage search lives in the header beside the navigation; on phones it follows the introduction and docks in the header after it scrolls out of view. Keep its draft and focus. In the directory, automatically reveal catalog batches on scroll and retain loaded count and source scroll position for returns. Category, the Voice AI / RTC product area, platform, use-case, and capability filters belong in the bounded refinement sheet. Keep secondary links in the footer. The hero rotation is the only motion that starts by itself; add no other ambient animation.
- Opening a recipe from a card plays a page transition where the browser supports it: the page cross-fades and the opened cover morphs into the recipe page's preview. Keep it off with reduced motion and harmless where unsupported.
- Keep the homepage light: catalog pages ship entry summaries without descriptions or search vocabulary, which load with the static search index on search intent. Do not put per-entry search text back into page props.
- Ordinary controls use solid materials: solid buttons, inputs, neutral selections, and connected reader control groups. Floating media actions, menus, and dialogs use the complete Liquid Glass optical engine; do not substitute blur-only shells. Form and reading planes stay opaque, with solid accessibility fallbacks. Keep cards, images, control bounds, labels, and ordinary icons stationary on hover and focus; use color, border, underline, and opacity for feedback, plus the shared pointer light (`Glow`), a subtle glow that follows the mouse along a cover or tile edge or inside a primary action without moving anything. A main CTA may use the shared bounded `ButtonArrow` motion defined in DESIGN.md. Metadata tags remain noninteractive except the Popular Use Cases collection label, which links to its localized collection page; preserve platform multi-select and compact two-column phone browsing.
- Preserve the Agora visual identity while refining components. Card titles always open details. Covers open video when available, otherwise Demo, then details. Keep Demo independent from the video poster through a separate labeled action. Preserve access to video, Demo, and details in grid and list views; DESIGN.md defines the responsive placement.

### Implementation practices

- Before changing JSX, component styling, geometry, icons, or motion, read `DESIGN.md` and `components/design-system/README.md`. Use the development-only `/design-system` page as the visual reference for shared controls and states.
- Compose the registered kit in `components/ui/`. Extend shared variants and tokens before adding a new page-level control. Add a reference example when extending the kit; feature code must not bypass it through raw interaction-library imports or unregistered templates.
- Ordinary buttons, toggles, single-line inputs/input groups/selects, and reader tabs share 32px desktop geometry, 13px regular labels, 16px icons, and 6px corners; phone/coarse-pointer targets are at least 46px. Selected states use a neutral fill and fine border. Compare actual outer bounds and center lines; avoid padded trays and per-action offsets that change visible heights.
- Control state feedback belongs in `controls.css`. Button and Select triggers share hover, held-press, open, icon-ink, and focus rules. Use the shared state tokens; preserve selection, invalid, disabled, and busy precedence. Verify unlike primitives together in the reference command group before adding feature styles.
- Use arrows by intent: retain functional back/top/disclosure/sort icons; opt into `ButtonArrow` for at most one main navigation CTA per action group. Resource navigation, menu rows, card titles, repeated Demo links and related lists do not carry decorative arrows. External destinations retain accessible new-tab labels. Do not add raw forward/outbound arrow icons in feature code.
- Use the shared Header / Body / Footer slots for dialogs, sheets, and form popovers. Close actions belong in header flow, and Body is the only opaque scroller. Extend `panels.css` instead of adding feature-specific panel padding, close offsets, nested reading cards, or extra scroll containers.
- Keep one visible entry per task. Retain view → sort → filter order, text actions before language/menu utilities, and Demo → Guide → Source material order. Card Demo links carry a clear label. The same wordmark, metadata placement, control materials, and action order apply across routes and locales.
- Verify shared UI changes on the reference page and affected product routes: light/dark system appearance, 320px and 390px phones, tablet and desktop breakpoints, long translated labels, keyboard dismissal/focus return, and relevant disabled/busy/error/recovery states. Include actual captures in the review evidence. Describe visual decisions through project-owned tokens, components, and behavior. Keep external visual-reference names and URLs out of project code, documentation, comments, and review evidence; retain dependency attribution and required license notices.

- Keep changes focused and minimal. Prefer extending the existing content and component patterns over adding new abstractions.
- Do not manually edit generated output such as `.next/`, `node_modules/`, or lockfiles unless the task explicitly requires it.
- Use the existing scripts in `package.json`:
  - `npm run dev` starts the local Next.js app.
  - `npm run recipes:build` fetches recipe markdown and writes static generated recipe artifacts.
  - `npm run build` refreshes generated recipe artifacts and generates static recipe pages.
  - `npm run lint` runs ESLint for code changes when dependencies are installed.
- For content-only recipe additions, run `npm run build` before opening a PR.
- For TypeScript, React, styling, or routing changes, run both `npm run lint` and `npm run build`.

## Contributing Flow

1. Fork the upstream repository.
2. Create a branch from `staging`.
3. Make the smallest change that solves the task.
4. Run the relevant verification commands.
5. Open a pull request back to the upstream `staging` branch.

Do not target `main` unless a maintainer explicitly asks you to. PR descriptions should explain what changed, link the verified public materials provided, and include the commands you ran.

Recipe submissions go directly through PRs. Issues are for bugs and questions.

## How Recipes Are Loaded

Recipes are discovered from immediate subdirectories of `content/recipes/`. The folder name is the recipe slug and becomes the route at `/recipes/<slug>`.

```text
content/recipes/
  python-quickstart/
    recipe.json
```

No code registration is needed when adding a recipe. The loader derives the recipe list, filters, related recipes, and static route params from the files on disk.

Only immediate subdirectories are loaded. Directory names beginning with `.` are ignored. The app does not fetch Markdown at runtime. During CI/build, `scripts/build-recipes.mjs` fetches configured guides and writes `content/generated/recipes/<slug>.json`; entries without `recipeUrl` do not fetch a guide.

## Adding a Recipe

1. Choose a stable kebab-case slug, such as `python-quickstart`.
2. Create `content/recipes/<slug>/`.
3. Copy `templates/recipe.json` for an entry with a guide, or `templates/demo.json` for an entry without a guide, into `content/recipes/<slug>/recipe.json`.
4. Replace every `TODO` and placeholder URL with real metadata.
5. Include the verified materials available: `demoUrl`, `media.videoUrl`, `mainRepoUrl`, or `recipeUrl`. At least one is required; omit unavailable materials.
6. For a guide, set `recipeUrl` to its public Markdown URL, preferably a GitHub `blob` URL, and supply `difficulty`. A guide outside GitHub also requires `mainRepoUrl`.
7. Run `npm run build` from the `agora-recipes` directory.
8. Open a PR from your fork to the upstream `staging` branch.

Do not add local Markdown content for a new catalog entry. Entries with `recipeUrl` render the fetched guide and its raw/copy actions. Entries without a guide do not expose the guide reader or recipe prompt.

## Generated Recipe Artifacts

`npm run recipes:build` reads `content/recipes/<slug>/recipe.json`, converts `recipeUrl` from a GitHub `blob` URL to the matching `raw.githubusercontent.com` URL, fetches the markdown, expands relative markdown links to absolute GitHub links, and writes `content/generated/recipes/<slug>.json`.

Generated artifacts include:

- `source.mainRepoUrl` — the implementation repository URL.
- `source.recipeUrl` — the configured GitHub markdown URL.
- `source.recipeRawUrl` — the derived raw markdown URL.
- `recipeDocument.rawUrl` — the raw markdown URL used by the "Raw" button.
- `recipeDocument.viewUrl` — the GitHub view URL for the recipe file.
- `recipeDocument.markdown` — fetched markdown with relative links expanded.
- `primaryPrompt` — the full recipe prompt copied from the recipe page.

If the configured file path is wrong, the raw GitHub fetch fails. The build records the fetch error in the generated artifact so the catalog can still render the recipe metadata, but the markdown section will show that the recipe document is unavailable.

Repositories must stay public; the build hides entries whose repository is private or deleted. The build checks each GitHub repository once (anonymously, or through the REST API when `GITHUB_TOKEN` is set) and records `repository.available` in the artifact. Only a 404 (or a private repository seen through the token) hides the entry from every public surface and clears its guide copy; redirects for renamed repositories stay visible, and rate limits, server errors, or network failures keep the last recorded state. Do not delete the `recipe.json` of a hidden entry.

## `recipe.json` Contract

Read [Add Catalog Metadata in CONTRIBUTING.md](CONTRIBUTING.md#add-catalog-metadata) for the full contract and examples. Use the templates above to produce complete, valid JSON with English catalog metadata and unchanged public author credit.

Required string fields must be non-empty:

- `title`
- `tagline`
- `description`
- `author`
- `updated`

Required array fields must be JSON arrays of non-empty strings:

- `tags`
- `platforms`
- `useCases`
- `capabilities`

At least one verified public material is required: `demoUrl`, `media.videoUrl`, `mainRepoUrl`, or `recipeUrl`. Material URLs use absolute HTTPS URLs without embedded credentials. A thumbnail alone is not a material.

Guide-specific fields:

- `recipeUrl` is optional. When supplied, it points to the public Markdown guide.
- `difficulty` is required when `recipeUrl` is present and optional otherwise. Whenever supplied, it must be `Beginner`, `Intermediate`, or `Advanced`.
- `mainRepoUrl` is optional without a guide. For a GitHub guide, the loader can infer it from `recipeUrl`; a guide outside GitHub requires an explicit implementation repository root.
- `cli` configuration is only valid when `recipeUrl` is present.

`category` is required: exactly one id from `lib/categories.mjs` (`sdk-quickstarts`, `model-starters`, `agent-building-blocks`, `customer-service-commerce`, `healthcare-wellness`, `education-coaching`, `productivity-assistants`, `games-entertainment`, `captions-translation`, `video-audio-streaming`, `devices-robotics`). See the category table in CONTRIBUTING.md.

`tags` must be non-empty and contain only `voice-ai`, `rtc`, or both.

Optional `demoUrl` is an absolute HTTPS link to an existing web demo or native distribution page such as TestFlight. Omit it when no usable demo exists; it does not require homepage recommendation.

`updated` must be a valid `YYYY-MM-DD` date. `platforms` should use clear language or runtime labels such as `TypeScript`, `Python`, `Go`, `iOS`, or `Android`; reuse existing labels when possible so filters stay useful.

## Recipe Quality Checklist

- The slug is kebab-case and matches the implementation repo path where practical.
- The title and tagline are concise and user-facing.
- The description explains the workflow, not just the technologies.
- `tags` places the recipe in the correct landing-page selection.
- `category` is the one group a visitor would browse to find it.
- `platforms`, `useCases`, and `capabilities` use existing labels when appropriate.
- At least one public material is provided; unavailable optional fields are omitted.
- When supplied, `mainRepoUrl` points to the implementation repository root.
- The implementation repository is public. Repositories must stay public; the build hides entries whose repository is private or deleted.
- When supplied, `recipeUrl` points to public Markdown, preferably a GitHub `blob` URL, with a valid `difficulty`.
- Relative links inside a guide make sense when resolved from its source folder.
- Images come from the project's GitHub repo as a commit-pinned `raw.githubusercontent.com` URL, or from S3. Do not add images to `public/` or link them from a deployed demo (for example a Vercel public folder). See [Image hosting in CONTRIBUTING.md](CONTRIBUTING.md#image-hosting).
- `updated` reflects the date of the recipe metadata change.
- `npm run build` succeeds.
