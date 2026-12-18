/**
 * Shared-element page transition for recipe covers. The cover the visitor
 * opened carries the `recipe-cover` view-transition name, which the recipe
 * page's preview also has, so the browser morphs one into the other. Only one
 * element may carry the name at a time.
 */
const coverSelector = ".recipe-cover"
let marked: HTMLElement | null = null
// Where the last recipe was opened from: its row, when it was in one.
let opened: { slug: string; shelf: string | null } | null = null

function mark(element: HTMLElement | null) {
  if (marked) marked.style.viewTransitionName = ""
  marked = element
  if (marked) marked.style.viewTransitionName = "recipe-cover"
}

/** Call as a recipe link is followed: `card` is the element carrying `data-recipe-slug`. */
export function markCoverTransition(card: HTMLElement, slug: string) {
  // The hero's cover is its backdrop picture, beside the copy rather than inside it.
  const hero = card.closest(".browse-hero")
  const cover = hero ? [...hero.querySelectorAll<HTMLElement>(".browse-hero__picture")].pop() : card.querySelector<HTMLElement>(coverSelector)
  opened = cover && !hero ? { slug, shelf: card.closest("[data-slot=shelf]")?.id || null } : null
  mark(cover ?? null)
}

/** Call before paint when a catalog mounts: the cover last opened receives the returning preview. */
export function restoreCoverTransition(root: ParentNode) {
  if (!opened) return
  const { slug, shelf } = opened
  opened = null
  const scope = shelf ? document.getElementById(shelf) : root
  // A row's copies and other rows showing the same entry are not where it was opened.
  const card = [...scope?.querySelectorAll<HTMLElement>(`[data-recipe-slug="${CSS.escape(slug)}"]`) ?? []].find(element => !element.closest("[data-clone]") && (shelf || !element.closest("[data-slot=shelf]")))
  mark(card?.querySelector<HTMLElement>(coverSelector) ?? null)
}
