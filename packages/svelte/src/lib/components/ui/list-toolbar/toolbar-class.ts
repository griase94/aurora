/**
 * Public class helper: `@aurora/svelte/list-toolbar`.
 *
 * The two class constants of a list toolbar row.
 *
 * They used to live in `ListToolbar.svelte`'s `<script module>`, which was
 * fine while that component was the only thing that wanted them. It is not:
 * the global search field in the Topbar, four route pages, the transactions
 * FilterBar and two guards read them, and none of those renders a
 * `<ListToolbar>`. `ListToolbar.svelte` is scheduled for deletion once every
 * list head has moved to the new one (PR B) — so the constants had
 * to leave the file BEFORE it goes, or its deletion would take eight unrelated
 * callsites down with it.
 *
 * `ui/list-toolbar/index.ts` re-exports both, so every existing import keeps
 * working unchanged; `ui/field-class` points here for the row-control half of
 * the height canon.
 */

/**
 * The ONE control geometry of a list toolbar: 40px with a mouse, 44px under
 * a finger, `rounded-control`. The pointer decides, never a width: a touch
 * tablet has a finger too. Every control in the row wears it — the
 * mixed 44/40/36 heights were what made the old toolbar read as a pile of
 * loose controls instead of one line.
 *
 * TOOLBAR_CONTROL is the row's TYPED control (the Topbar search, the list
 * search, SearchMode, the FilterBar fields), so it wears the field edge
 * and ground exactly like FIELD_CLASS: `border-field-edge` (as firm as
 * data-aurora-edges says; >= 3:1 at rest, WCAG 1.4.11, only at `strong`), one
 * step darker under a pointer unless the field is disabled or invalid, and the
 * `focus-ring` outline. TOOLBAR_BUTTON wears the button edge,
 * `border-button-edge`, at full strength: a button and a field in one row draw
 * one outline.
 *
 * It deliberately sets NO display utility. Callers hide a control with
 * `@max-[34rem]/list:hidden` in a list's head (`max-md:hidden` outside one),
 * and a bare `hidden` would lose to an unprefixed
 * `inline-flex` if this string carried one — which is exactly what
 * TOOLBAR_BUTTON below does carry, and why the guard in
 * `responsive-visibility.test.ts` pins the difference.
 */
const TOOLBAR_GEOMETRY =
  "h-10 min-h-10 rounded-control border px-3 text-ink-700 transition-colors pointer-coarse:h-11 pointer-coarse:min-h-11";

/**
 * A field you type into keeps 16px under a coarse pointer at every width:
 * iOS zooms the page into a focused field smaller than that (the list search was 14px on an iPad). A mouse gets the row's 14px from sm.
 */
export const TOOLBAR_CONTROL = `${TOOLBAR_GEOMETRY} bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] text-base sm:pointer-fine:text-sm border-field-edge enabled:hover:not-aria-invalid:border-field-edge-hover focus-visible:focus-ring`;

/**
 * TOOLBAR_CONTROL for things you click rather than type into.
 *
 * The row's single primary CTA is NOT defined here: it is the Kit
 * `Button size="md"` in a row scope (rounded-control), which matches this scale
 * exactly. Never rebuild that geometry as a chain.
 */
export const TOOLBAR_BUTTON = `inline-flex items-center gap-1.5 whitespace-nowrap font-medium bg-(--au-button-secondary-ground) hover:bg-(--au-button-secondary-ground-hover) ${TOOLBAR_GEOMETRY} text-base sm:text-sm border-button-edge focus-visible:focus-ring`;

/**
 * header-action: where a list's ONE primary action
 * stands in the phone's form (a head under 34rem).
 *   "row" (recommended, the spec's rule): a full-width labelled button
 *     on a line of its own under the title and meta. It names the action in
 *     words; it scrolls away with the page while the stuck title bar keeps
 *     title, meta and tools.
 *   "square": a 44px square with the glyph on the title line, the
 *     word for screen readers only. It stays in the stuck title bar.
 * From 34rem both read the same: a button with its word, on the title line.
 * ListHead and PageHeader take it as `primaryPlacement`, defaulting to this.
 */
export type HeaderAction = "row" | "square";
export const HEADER_ACTION: HeaderAction = "row";

/**
 * The one primary CTA of a list, as ONE node in both forms.
 *
 * Under the "square" placement a head under 34rem drops the word and makes the
 * box a square (a title line of the app's own that is no ListHead does so in a
 * window under 48rem);
 * under "row" (the default) the head gives the button the full width and the
 * word stays. Both read the placement from the head's primary slot
 * (`data-primary-placement`), so one constant serves both and a specimen page can switch
 * them live. Two buttons behind a media query would be two DOM nodes with one
 * testid — the strict-locator trap — and two places to keep the label in
 * step. Callers spread PRIMARY_COMPACT on their `size="md"` button and put
 * the word in a span with PRIMARY_LABEL; the glyph is the entity with a plus.
 *
 * IT LIVES HERE, NOT IN `ListHead.svelte`, AND THAT IS A BUNDLE DECISION.
 * A constant exported from a component's `<script module>` cannot be imported
 * without importing the component, and a Svelte component is not tree-shakeable
 * (it carries CSS side effects). Measured on `ca0e35e8`: the 31,398-byte chunk
 * holding `ListHead`, `SelectionBar` and the page header was reachable from
 * fifteen page nodes, and one of them was the `/app` LAYOUT — every admin route
 * loads that, and it was there only because the reference app's top bar took
 * `TOOLBAR_CONTROL` through the barrel. `files/+page.svelte` and
 * `einstellungen/beitraege/+page.svelte` were there for `PRIMARY_COMPACT` alone.
 * After the move: twelve nodes, and all twelve render a list head.
 *
 * The rule this encodes: a class constant belongs in a module with no
 * components in it, so that importing a string costs a string.
 */
export const PRIMARY_COMPACT =
  "in-data-[primary-placement=square]:@max-[34rem]/list:w-11 in-data-[primary-placement=square]:@max-[34rem]/list:justify-center in-data-[primary-placement=square]:@max-[34rem]/list:px-0 [[data-primary-placement=square]:not([data-slot=list-head-primary])_&]:max-md:w-11 [[data-primary-placement=square]:not([data-slot=list-head-primary])_&]:max-md:justify-center [[data-primary-placement=square]:not([data-slot=list-head-primary])_&]:max-md:px-0";

/** The primary's word: hidden in the phone's form only, under the "square" placement. */
export const PRIMARY_LABEL =
  "in-data-[primary-placement=square]:@max-[34rem]/list:sr-only [[data-primary-placement=square]:not([data-slot=list-head-primary])_&]:max-md:sr-only";
