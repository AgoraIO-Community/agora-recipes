# Recipes controls and floating surfaces

The shared component layer implements the Recipes design system. DESIGN.md
owns visual rules; this file describes component integration.

## Solid controls

`controls.css` defines buttons, inputs, toggle groups, underline tabs,
checkboxes, and selection states using Recipes tokens. Existing primitives
preserve native links, keyboard behavior, focus, dismissal, and accessible names.
Buttons, toggles, icon selects, and reader tabs share the header navigation's
32px outer height, 13px regular text, and 6px corners. Single-line Input,
InputGroup, and Select use the same `--field-size` geometry. Phone and coarse-pointer
targets are at least 46px. Selected controls use a fine border and a neutral
fill; toggle groups have no padded tray or selection shadow. Multiline fields
start at 96px. Phone text-entry controls use 16px text. Standalone search is 48px; docked search matches adjacent
actions at 32px on desktop and 46px on phones. Primary fill follows
the foreground in each theme; secondary controls use solid neutral surfaces.

## Composing controls

Use `components/ui/` as the shared component API and the composition rules in
DESIGN.md as its contract. Compose commands with `ButtonGroup`; compose a
persistent choice with `ToggleGroup`; use `Tabs` for reader content. A connected
action group can combine icon buttons, a select trigger, and a menu or sheet
trigger. Preserve the actual button/link/select element through `asChild`.
Use a seam or gap to separate actions from a state selector.

Keep category labels visible. Familiar actions can use `IconButton`, whose
localized accessible name and tooltip agree. An icon select keeps the selected
value accessible and lists complete option names in the menu. Do not add a
second selector for the same intent at the same breakpoint. When a command
moves into a compact sheet header, hide its desktop instance and keep the same
state. Long labels wrap inside bounded panels; phone targets remain at least
46px, including selected-condition chips.

Checkbox option rows pair Label and Checkbox with `facet-option`. Shared styles
own their complete 32px desktop / 46px phone hit area and selected, disabled,
hover, press, and focus feedback; page styles only place the rows.

Use `IconButton count` or `ButtonCount` inside an input action for a command's
active count. Use a small badge on the button's upper-right corner, clear of the
glyph. Preserve the square target and do not use the larger metadata Badge for
this role. Include the count in the accessible command name.

Keep visible copy to identity, content, requirements, state and recovery. Do not
add explanatory footers to pickers, repeat labels as paragraphs, or narrate
internal preparation steps. Show non-default sorting beside removable filters;
removing its condition resets only the sort.

Use `Toolbar` / `ToolbarActions` for catalog and reader control bars: choices
start at the left and commands align to the right. Icon TabsTrigger and
SelectTrigger use `size="icon"`; feature code supplies no width or icon skin.
Button's `edge`, `wrap`, field variant, menu size and resource size cover content
edges, long labels, field pickers and directory rows. InputGroup's search size
owns hero search geometry. Tooltip adapters preserve the target's own slot and
state attributes. Native Disclosure slots own host summary controls, including
reader metadata, diagram source, filters and contribution disclosures.
The inline CodePanel variant keeps a single-line command and its copy action
together in a toolbar; long commands scroll within the code column.
The embedded CodePanel variant belongs in a floating panel Body and delegates
scrolling to that body. Its copy action sits beside the code at the top right,
without a separate header or repeated label. A dedicated grid column keeps the
copy target clear of wrapped commands, including on phones.

Use `Shelf` for a horizontally scrolling row of like items. `ShelfHeader` holds a
`ShelfHeading` and `ShelfActions`, which takes one text action. `ShelfViewport`
is the native snap scroller inside its frame and takes localized previous/next
names that include the row title; `ShelfItem` sizes each entry. The frame fades
each clipped edge with a mask and overlays the two row-height actions, whose
face is a `GlassSurface material="liquid"` floating control. They mount with the
first measurement, appear on fine-pointer hover or their own keyboard focus, and
at an end of a bounded row become `aria-disabled`, hidden from pointers yet
still focusable. `<Shelf loop>` wraps the row: as it nears the page, a copy of
the items mounts on each side, marked `data-clone`, `aria-hidden` and removed
from the tab order, and the scroll position recentres by one set width while
the row rests. The copies stay clickable because the seam between the last and
first item is always on screen somewhere; do not make them `inert`. Their
images load once the row first moves. A keyboard-focused item is never
recentred away. A looping row opens flush with its first item: the copies
before it stay invisible, and the start unfaded, until the visitor first moves
the row (`data-moved`). A row that fits has neither fade nor actions and does
not loop; phones and coarse pointers swipe. `ShelfPages`, placed in
`ShelfActions` before the text action, draws decorative page markers: one bar
per step of whole items, the current one lit. It reads the same measurements
as previous/next, wraps with a looping row, is `aria-hidden`, and renders
nothing when the items fit; phones hide it.
Page CSS sets `--shelf-inset` (the gutter the row bleeds through), `--shelf-gap`,
`--shelf-visible` (how many items show, fractional to clip the last one) and
`--shelf-caption` (text height beneath the items' media, so the actions centre
on the media) on the shelf itself. The row moves only for its visitor: looping
never starts or advances it. Keyboard focus on a clipped item brings it to the
start, and reduced motion moves instantly.

Use `Spotlight` to present one item of a short list at a time. The owner holds
`index` and renders the selected item; `onIndexChange` reports whether the
visitor or the rotation changed it. `SpotlightProgress` draws one thin segment
per item, each a button named for its item and marked `aria-current` when
selected. `SpotlightControls` is the previous/next pair, `SpotlightNext` a
plain action for a preview of the next item, and `SpotlightPicker` with
`SpotlightPickerItem` a thumbnail choice. A horizontal swipe steps one item.

`rotate={milliseconds}` makes it a rotating carousel that wraps around. The
selected segment fills over the interval (`--spotlight-interval`) and is the
clock: when its fill ends, the next item follows, so the indicator and the
rotation cannot drift apart. A rotating spotlight must render
`SpotlightProgress` and `SpotlightPlayPause`. The clock holds while a mouse is
over the spotlight, while keyboard focus is inside it, while `hold` is set (the
hero sets it while its video dialog is open), while the page is hidden, while
less than half of it is on screen, and after the visitor pauses it;
`data-running` reflects that and page CSS may pause its own motion with it.
With reduced motion there is no rotation: `data-rotates` is absent, the
selected segment is simply filled and the pause control does not render.
Announce only `visitor` changes in a polite live region; never announce
rotation. Without `rotate` the pair stops at either end and stays focusable.

`ag-dark-scope` re-declares the dark color and control tokens on one element so
a media-like surface keeps them in the light appearance. Controls inside it
need no variant. `Button size="md"` is the 40px action used there and for a
band's one main action.

Use the pointer light for hover richness instead of moving anything. Mark a
surface `data-glow` and attach `glowPointer` to one ancestor's `onPointerMove`
(or wrap the region in `GlowArea`); the surface receives `--glow-x` and
`--glow-y` from a mouse. `<Glow edge />` inside a positioned surface traces a
thin ring along its border, `<Glow />` washes it softly, and a primary `Button`
with `data-glow` shows the light in its hover fill. `--glow-color` and
`--glow-size` tune it. It appears on fine-pointer hover only.

The style check included in `npm run lint` rejects page-level control type,
material, padding and height overrides. Keep placement in page CSS and extend
shared variants for new reusable roles. The reference mounts real reader and
prompt compositions rather than separate imitations of them.

Hover, focus, and press preserve the bounds of controls and labels.
Cards and images keep their size and crop. Use color, border, underline, and
opacity for feedback. Ordinary icons stay stationary. A main navigation CTA can
opt into `ButtonArrow`: `forward` continues within the site; `outbound` leads to
another product. Keep at most one directional CTA per action group. The arrow
makes one 200ms exit/re-entry inside its fixed 16px slot on fine-pointer hover or
keyboard focus. Reduced motion, touch, disabled and busy controls remain static.
Do not infer arrows from external URLs or repeat them in navigation, menu rows,
cards or metadata. Functional back, top, sort and disclosure icons remain.

Video previews retain their separate interaction:
the centred icon crossfades to a centred icon-and-label group inside a fixed
frame. The decorative glass backing expands equally to both sides. A two-second mouse dwell starts muted inline video;
leaving restores the poster. Touch and reduced-motion/data preferences retain
explicit playback.

## Floating surfaces

`GlassSurface` and `glass.css` provide complete Liquid Glass for floating media
actions, navigation and select menus, dialogs, and the bounded filter sheet.
The geometry-sized map drives three displaced color channels, blended behind
independent foreground content. Keep refraction, transmission, edge highlights,
and elevation together. Reading and form bodies remain opaque. Accessibility
preferences and unsupported filtering use solid fallbacks.

Content uses `asChild` to make `GlassSurface` the content element, retaining its
slot, role, ref, and event handlers. Keep the optical and highlight layers behind
content. Opening and closing may translate the glass with no persistent
animation fill. Ancestor opacity animation creates a backdrop root that blocks
page sampling; fade the separate modal overlay instead.

Menu options use 32px reading rows on desktop and at least 46px on phones
and coarse pointers. Compact navigation uses 46px rows. `panels.css` owns
Dialog, Sheet, and form Popover geometry. Use their Header, Body, and Footer
slots: the header owns the in-flow close action, the opaque Body is the only
scroller, and the footer remains fixed. Headers can group actions beside a
16px title. Do not add page-specific close offsets, title padding, nested cards,
or a second scrolling code plane.

## State feedback

Button and Select use the same hover, held-press, open, icon-ink and focus rules.
Shared `--control-hover-*` and `--control-pressed-fill` tokens own these states;
only primary/destructive variants override their materials. Disabled/busy
controls stay quiet. Hover requires a fine pointer. Validation borders always
win, including while a picker is open. Selection is separate from interaction:
neutral underlays mark a persistent mode, while hover/press adds local feedback.
Menus and Select options share highlights and press fills; selected options keep
their checkmarks. Feature classes must not reskin these states. Use the connected
Select/Button example in `/design-system` to compare unlike primitives together.

`SelectionIndicator` moves the neutral underlay when the selected category,
view, or guide section changes. Reader modes use connected bordered controls;
guide section navigation uses an underline. Copy states
reserve width and transition to a check with accessible success or failure
feedback. Disclosures, theme changes, and floating-surface entry respond to
explicit state changes. Layout and reading styles belong in `app/globals.css`.

## Implementation contract

`component-kit.mjs` registers the supported primitives. Feature code imports that
kit through `components/ui/`; direct interaction-library imports and unregistered
templates are rejected by ESLint. The shared optical surface is available for
media compositions. Native media targets and read-only Markdown task checkboxes
are the explicit native-control exceptions.

Run the app in development and open `/design-system` to inspect the actual
components, pinned states, and compositions. This route is unavailable in
production. Update it with any new primitive, variant, or interaction contract.
Keep all examples product-owned and describe decisions through behavior and tokens.

Before extending the kit:

1. Select the semantic primitive and use its existing variants.
2. Put reusable geometry, materials, and states in the shared layer; page CSS
   owns placement and reading layout.
3. Add default, selected, disabled, busy, error, long-label, and keyboard examples
   that apply to that component.
4. Inspect the reference page and affected product routes in both appearances,
   narrow phones, and desktop layouts. Compare actual outer dimensions and
   centers with the navigation sample. Keep one visible entry per task.

List and coarse-pointer Demo actions use Try demo (Demo on phones) without a decorative arrow.
Covers open video first, then Demo, then details according to availability;
titles always open details. A video cover is one full-area DialogTrigger button
with a decorative centred play indicator and Watch video caption. Desktop video
cards with Demo provide an independent sibling Open demo link, revealed on
cover hover/focus or its own keyboard focus, with a 46px hit target. Demo-only
covers retain a passive Open demo caption. Both use the original duration
`Badge` with `ag-overlay`; duration yields while the Demo caption is visible.
Desktop grid footers omit the repeated Demo link. Phone and coarse-pointer cards
keep duration on video covers and the footer Demo link visible. List rows keep
separate video and Demo actions. Author links fit their content instead
of stretching into footer whitespace, retaining 46px phone/coarse-pointer targets.
State selectors keep their labels and geometry while the selection underlay moves.
All ordinary control icons are 16px. Docked search shares the adjacent action
height. Reduced motion reaches the usable state directly.

`Button busy` preserves layout, accessible names, and focus while capture guards
block repeated actions and slotted navigation. `busyIndicator={false}` allows the
copy control's existing four states to render once. Explicit disabled buttons keep
native semantics. Existing variant names remain compatible with primary, secondary,
and quiet roles. Filter disclosure keyboard navigation retains independent groups.

Theme selection follows the operating system before paint and on live changes.
Shared controls do not expose a manual theme override.

## Managed consent notice

`managed-consent.css` adapts the external SDK's attached notice layout. The narrow
Securiti selectors in `controls.css` apply shared control tokens to the SDK's
existing elements; those elements retain their managed handlers and persistence.
A layout-only wrapper groups the original choice nodes without replacing their
handlers or changing their keyboard order. This is an external-DOM adapter,
not another React control API or consent form.
The reference opens the actual managed notice to expose wrapping and equal choice
geometry, rather than rendering a separate copy. Verify product routes too.

## Media placeholders

`Badge variant="announcement"` uses a solid coral fill and contrasting white ink for
editor-selected Featured cover labels. `shape="ribbon"` creates a static 45-degree
corner ribbon with semibold (600) label weight, dark folded ends, reduced geometry on phones and no pointer
interaction. Cover ribbons sit at the upper-right of the media frame. The recipe-card
reference includes an announcement ribbon and a collection link together. Collection
labels use `Button asChild variant="link" size="sm" edge wrap` with a localized
Next.js Link; metadata badges remain noninteractive. `picked: true` in the
recommendation list identifies editorial selections without a date-based expiry.

`RecipeGeneratedCover` fills an existing bounded cover frame when a recipe has no
usable image, sets `media.generatedCover`, or its image fails. It draws a poster
from recipe metadata in one of three layouts chosen by a stable hash of the slug.
`variant="tile"` is the poster for browse-row cards and hero thumbnails: the
first platform as a small label and a distinguishing capability in place of the
name, over one of four motifs in one of six hues chosen by a stable hash of the
slug.
It is static, decorative and theme-independent like media, and sized in container
units so it scales with the frame. The card keeps its own title, summary and
actions. The mixed-card reference demonstrates it alongside real media.

The managed preference center keeps its original close node and handlers. The
adapter places it in the title row with shared 32/46px bounds and a 16px icon.
