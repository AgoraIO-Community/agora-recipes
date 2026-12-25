# Official recipe previews · v1

Use [the public catalog](https://recipes.agora.io/api/v1/recipes) during a static build. No token is required. Public recipes are visible entries with guides whose author is exactly `Agora`. Community projects, unavailable private repositories and demo-only entries do not qualify. Use the slug for identity. Titles, ordering and destinations can change.

## Responses

- `GET /api/v1/recipes` returns `{schemaVersion: 1, items, total, type}`. The optional `type` query accepts `all` (default), `ai` and `rtc`. Invalid values return HTTP 400 with `RECIPE_TYPE_INVALID`. The list is sorted by title with slug as the tiebreaker.
- `GET /api/v1/recipes/{slug}` returns `{schemaVersion: 1, recipe}`. The detail extends the same summary with `recipeRawUrl`, `primaryPrompt` and optional `cli` configuration. Missing or ineligible entries return HTTP 404 with `RECIPE_NOT_FOUND`.
- Successful responses allow browser and shared caching for 300 seconds and stale revalidation for 3,600 seconds. Allow for that window after deployment. Consumers should reject unknown schema versions and ignore additive fields.

| Summary fields | Meaning |
|---|---|
| slug, title, tagline, description | Stable identifier, display name, one-line pitch and short experience description |
| author, official | Always Agora and true on both public routes |
| type, platforms, useCases, capabilities | Product family (rtc for the rtc tag, otherwise ai) and three arrays of display labels |
| difficulty, updated | Guide difficulty and editorial date in YYYY-MM-DD format |
| mainRepoUrl, recipeUrl | Source repository and original guide document. Keep using recipeUrl for Markdown |
| recipePageUrl, docsUrl | Human-facing Recipes page derived from SITE_URL and slug, and the product quickstart |
| demoUrl | Optional HTTPS standalone demo destination |
| embeddable, embedUrl | Explicit embed approval defaults to false. Only approved entries with demoUrl get an embedUrl, derived by setting embed=true |
| cliAvailable, cliCommand | Derived from official status, a guide with validated CLI configuration and a shell-safe slug. The command is omitted when unavailable. Provider and application configuration can still be required |

The summary serializer selects fields explicitly. It never includes instructions, model prompts, raw code, environment mappings, project secrets or the full setup object. The Console link is constant and belongs in the consumer.

## Withdrawing a demo

To withdraw a demo, delete `demoUrl` from its `recipe.json` and set `embeddable` to `false` or remove it. The build rejects `embeddable: true` without a `demoUrl`.

The recipe stays in the list and detail responses with `"embeddable": false`. `demoUrl` and `embedUrl` are omitted, not set to `null`. Its guide, source and CLI fields are unchanged. Consumers must treat a missing `demoUrl` as withdrawn, hide that demo and keep the others. To stop framing but keep the standalone link, keep `demoUrl` and set `embeddable` to `false`.

A withdrawal reaches consumers after the catalog deploys, the cache window passes and the consumer rebuilds.

## Example list items

```json
{
  "slug": "agora-clinic-appointment-assistant-demo",
  "title": "Clinic Appointment Assistant",
  "tagline": "Find an opening and manage a fictional clinic visit by voice.",
  "description": "Ask about clinic hours and compare available times. Confirming a booking creates a real event on the demo Cal.com calendar. Verify your email to look up, reschedule or cancel a visit. No medical care is provided.",
  "platforms": [
    "TypeScript"
  ],
  "useCases": [
    "Healthcare",
    "Appointment Scheduling",
    "Voice AI"
  ],
  "capabilities": [
    "Conversational AI",
    "Voice Agent",
    "Agora RTC",
    "Next.js",
    "Tool Calling",
    "Cal.com",
    "Availability Search",
    "Appointment Management"
  ],
  "mainRepoUrl": "https://github.com/AgoraIO-Community/agora-clinic-appointment-assistant-demo",
  "recipeUrl": "https://github.com/AgoraIO-Community/agora-clinic-appointment-assistant-demo/blob/main/RECIPE.md",
  "author": "Agora",
  "updated": "2026-12-17",
  "difficulty": "Intermediate",
  "type": "ai",
  "demoUrl": "https://agora-clinic-appointment-assistant.vercel.app/",
  "embeddable": true,
  "embedUrl": "https://agora-clinic-appointment-assistant.vercel.app/?embed=true",
  "recipePageUrl": "https://recipes.agora.io/recipes/agora-clinic-appointment-assistant-demo",
  "docsUrl": "https://docs.agora.io/en/ai/get-started/quickstart",
  "cliAvailable": true,
  "cliCommand": "agora init my-app --recipe agora-clinic-appointment-assistant-demo",
  "official": true
}
```

```json
{
  "slug": "agora-voice-shopping-assistant-demo",
  "title": "Voice Shopping Assistant",
  "tagline": "Shop the Northline sample storefront by voice.",
  "description": "Ask Jamie to compare products, show colors and update your cart. Review a simulated checkout without placing an order or making a payment. The recipe includes an optional read-only Shopify catalog.",
  "platforms": [
    "TypeScript"
  ],
  "useCases": [
    "Voice Shopping",
    "E-commerce",
    "Voice AI"
  ],
  "capabilities": [
    "Conversational AI",
    "Voice Agent",
    "Agora RTC",
    "Next.js",
    "Tool Calling",
    "Product Search",
    "Product Comparison",
    "Cart Management"
  ],
  "mainRepoUrl": "https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo",
  "recipeUrl": "https://github.com/AgoraIO-Community/agora-voice-shopping-assistant-demo/blob/main/RECIPE.md",
  "author": "Agora",
  "updated": "2026-12-17",
  "difficulty": "Intermediate",
  "type": "ai",
  "demoUrl": "https://agora-voice-shopping-assistant-demo.vercel.app/",
  "embeddable": false,
  "recipePageUrl": "https://recipes.agora.io/recipes/agora-voice-shopping-assistant-demo",
  "docsUrl": "https://docs.agora.io/en/ai/get-started/quickstart",
  "cliAvailable": true,
  "cliCommand": "agora init my-app --recipe agora-voice-shopping-assistant-demo",
  "official": true
}
```

## Static consumer

The website owns the curated slugs, labels, grouping and order. Keep an audited mapping of slugs to approved demo origins to bound delegation of microphone permissions. The Agora website reads the list once per build in `scripts/sync-recipe-previews.mjs` and never fetches the catalog on a page visit.

Fetch with a timeout. Reject an unknown schema version, an incomplete list, duplicate slugs, unapproved origins and inconsistent capability flags. Skip a curated entry that is missing from the list or withdrawn, and keep the others. If the fetch or validation fails, reuse the last validated snapshot.

Create the iframe only on a user action. Delegate microphone permission using `allow="microphone"` on an HTTPS page with a compatible parent Permissions Policy. Provide an external link, remove the frame on navigation and stop the session in the child. Use demoUrl alone while embedding is disabled. Verify the actual deployed origin and session behavior before enabling an embed. A successful page load alone cannot establish cross-site cookie support.
