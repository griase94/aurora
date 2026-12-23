# Known changes that a type check does not catch

Per version: what changes on screen or in behaviour, how to find the app's sites, and what
to decide. The release notes are the full list; this file holds the ones that bit real
upgrades. Newest last. Each new release that changes behaviour adds its entry here in the
same pull request.

## Deprecated names, in every version

A deprecated name keeps working until a cleanup release removes deprecated names in a batch;
that release lists every removed name and its replacement, and the codemods of the versions
in between rewrite most of them. Run those codemods when they first appear, not when the
cleanup release forces it.

## 0.7: EmptyState announces only when asked

- `EmptyState` no longer has `role="status"`; it announces only with `live`. It requires
  `headingLevel` (codemod `empty-state-action` renames `cta` to `action` and lists sites
  without a level).
- Find: `grep -rn "<EmptyState" src`.
- Decide per site: `live` where the person's own search or filter produced the state (it
  announced before; keep that), no `live` for a list that is empty on arrival. Pass the
  heading level that fits the page's outline.
- Tests that asserted `role="status"` on an empty state are stale: assert the text, and the
  live region only where you set `live`.

## 0.11: DateField shows the locale's order

- Dates are read and shown in the order of the context locale; the placeholder comes from the
  message pack. Tests that pinned the old placeholder source are stale.
- Check: every date field at the app's locale shows day, month and year in the expected order.

## 0.13: Dialogs rest on one overlay foundation (codemod `dialog-overlay-foundation`)

- Presentation (docked on narrow screens), background hiding, Back closing a dialog, nesting
  and the layer order changed. Run the codemod and read its manual notes.
- Check: open each dialog on a phone width; Back closes the top dialog only; a dialog with
  unsaved input asks before it closes.

## 0.14: The list query uses neutral URL words

- The list query writes and reads only neutral parameter words (date ranges `<key>From` and
  `<key>To`, the all view `all`). Old links with the former words are no longer read.
- Do: redirect old parameters in the app's own `load` or hook before upgrading, if users have
  bookmarks or shared links. Never parse list parameters by hand.

## 0.15: DateField value is bindable

- `value` is a bindable ISO string paired with `onValueChange`. A one-way `value={data.x}`
  now resets on every invalidation: use `bind:value` on the page's own `$state`.

## 0.17: Toasts go through one facade (codemod `toast-facade`)

- The codemod moves imports to `@aurora/svelte/toast` and maps `toast.error` to
  `toast.critical`. **`critical` never closes by itself.** Every former error toast now
  stays until closed, including feedback on the person's own input, which then covers the
  screen's controls.
- Find: `grep -rn "toast.critical" src` after the codemod.
- Decide per site, by message:
  - a failure the person did not cause and must know (server, payment, sync): `critical`,
    stays;
  - a refusal of their own input or action (validation, a missing choice, a locked record):
    the field's `error` or `FormFooter`'s `nonFieldError`; where there is no field, a toast
    with a lifetime from ONE named constant (`FEEDBACK_TOAST_MS`), so the named lifetimes
    that follow replace it in one place.
- Also: `toast.warning` becomes `toast.warn` and `toast.message` becomes `toast`;
  `action: { onClick }` becomes `{ label, onAction }`; a toast with an action stays until
  closed unless the call gives a `duration`; `toast.promise`'s error state is `critical`.
- Run the codemod even if the app's code still compiles: the old `sonner` entry and
  `svelte-sonner` imports are deprecated, and deprecated names leave in a later cleanup
  release, at which point a skipped codemod breaks the import.

## 0.18: Docked dialogs close when dragged down

- Every dialog docked at the bottom (all dialogs on a narrow screen) shows a grabber and
  closes on a downward drag. A drag discards typed input.
- Find: every `Dialog.Content` whose dialog holds typed input or asks for a confirmation.
- Do: `dragToDismiss={false}` on those, through one shared constant
  (`NO_DRAG_DISMISS = { dragToDismiss: false }`) so a later library default removes it in
  one place.

## 0.19: Field wires label, description and error

- `Field` and `Fieldset` own the ids, `aria-describedby` and the error of the controls that
  join a Field (`Input`, `Textarea`, `Select`, `Checkbox`; `RadioGroup` and `Switch` from
  0.23). Remove hand-written ids and `aria-describedby` on those; tests that queried the old
  ids are stale. `DateField`, `MoneyField` and the other specialised fields do not join: they
  keep their `id` (MoneyField requires it) and sit in a `FieldGroup`.

## 0.21: NoResults takes a required heading level

- Like `EmptyState`: pass `headingLevel` on every `NoResults`.
- 0.21.1 fixed a field-context type that failed an app's type check when the app compiles
  Aurora from source (since 0.20): an app on 0.20.x or 0.21.0 whose check reports an error
  inside the field family moves to 0.21.1.

## 0.22: deprecation data without a removal version

- Deprecated names no longer carry the version they leave in (`removeIn` is gone from the
  tokens' deprecation data); see "Deprecated names, in every version" above. An app that read
  `removeIn` reads the replacement only.

## 0.23: Switch and RadioGroup

- New entries `@aurora/svelte/switch` and `@aurora/svelte/radio-group`; both join a `Field`.
  An app with its own switch or radio group (a stand-in, a wrapper over a native input) swaps
  it in this upgrade where the look stays the same; where it would not, list the swap in
  the pull request as a decision for whoever owns the app's look.
- 0.23.1 adds charter rule R-PINNED-1: pinned chrome is opaque and stands still. Nothing in
  the library changed yet, but every sticky head and pinned bar the APP built now has a rule:
  run `pnpm exec aurora-skills check-screen src` (from 0.24.0; finding `pin-translucent`) and read
  `aurora-building-screens`' pinned-regions reference; list what does not meet it.

## 0.24.1: SvelteKit 2.21 or later

- The `@sveltejs/kit` peer range is `^2.21.0 || ^3.0.0`. An app on an older SvelteKit 2
  moves to 2.21 or later first, in its own change.

## 0.25: the Switch thumb is a setting

- `thumbGlyph` per Switch, `switchThumbGlyph` app-wide on `AuroraRoot`; the default (`check`)
  is unchanged. `SwitchThumbGlyph` and `SWITCH_THUMB_GLYPH` moved from `studio-looks` to
  `@aurora/svelte/switch`: change the import if the app used the old one.

## 0.26.2: alert dialogs never arm drag; refused closes stay refused

- An alert dialog has no grabber and never closes on a drag: take `NO_DRAG_DISMISS` off
  alert dialogs (keep it on dialogs with typed input).
- A close that a controlled `open` refuses (Esc, the close button, the scrim, a drag, Back)
  stays refused, and `onDismiss` fires on every attempt: check app code that counted
  dismissals or reopened the dialog itself.

## 0.27: Pinned chrome is opaque; the selection dock is fixed

- `StickyActionBar`, the sticky `ListHead`, EntityList's column head and the Table's sticky
  head are opaque with a content fade (no glass, no hairline, no `--elev-3` lift). Check every
  screen with a sticky head or a bottom bar after the bump.
- `SelectionBar` `placement="dock"` is fixed to the window and reserves its own height:
  remove page padding the app added for the old sticky dock. Keep the bar mounted and pass
  `open` (bindable) to get its exit; `bind:open` turns false when the user dismisses it.
- `--selection-dock-bottom` is now the height of the chrome below the dock at every width
  (it was the floating card's offset): a shell with a tab bar sets it, and the tab bar and
  FAB must paint above the dock. A shell with a sidebar sets
  `--au-selection-bar-dock-inset-start` to the sidebar's width from md.
- Table: drop any app-drawn surface on the stuck head (`th::before`); use
  `--au-table-ground` and `data-head-stuck`.
- New: `chrome-pinned`, `pinned-fade-above`, `pinned-fade-below`, tokens `--au-pinned-fade`
  and `--au-pinned-shade`; build new pinned regions of the app's own with them.

## 0.30: the field frame and Button's emphasis and tone

- Run the codemods first: `pnpm exec aurora-codemods --rule button-variant-tone,field-frame --write src`.
  They rewrite Button's old variant names to `variant` + `tone`, `loading` to `pending`,
  `cta`, `row`, `default` and `xs` to the new sizes, and `[data-slot="input"]` selectors; read
  every manual note they print, each is a site to fix by hand.
- `size="lg"` is a new 52 px step (it was 44 px). The codemod gives `md` to every old `lg` it
  can tell apart and lists the rest: dynamic sizes, `buttonVariants({ size: "lg" })`,
  `<Button.Root>`. Decide per listed site.
- Input and Textarea draw a frame around a bare native element: `class`, `style` (custom
  properties included) and `hidden` land on the frame, not the `<input>`. Find:
  `grep -rn "<Input\|<Textarea" src | grep "class=\|style="`; padding, height or `file:`
  classes meant for the native element need another home. `type="file"`, `checkbox`,
  `radio`, `range`, `color` and `hidden` are gone from Input: use Checkbox, RadioGroup or a
  native `<input>`.
- A Button's own colour (the old `fill`, now `primary` with `--au-button-fill`) is recognised
  only in its `style`, a Tailwind arbitrary class (`[--au-button-fill:…]`) or `btn-fill`; a
  custom class that sets it keeps the brand glow. An ancestor's `--button-fill` now reaches only
  buttons migrated from `fill`. Find: `grep -rn "button-fill" src`.
- `resolveButtonVariant` is deprecated (same result); `resolveButtonLook` returns the
  emphasis and tone. `BUTTON_VARIANTS` lists four emphasis names, `BUTTON_SIZES` four sizes:
  loops that built pickers from them show fewer entries.
- Selectors and tests: Button's `data-variant` holds the emphasis (`data-tone`, `data-look`
  are new); Label's `data-disabled` is `""`, not `"true"`; InlineConfirm has no default
  `data-testid` (the codemod adds it back).
- Check by eye after the bump: forms (every field has its frame; a field's hover edge is
  stronger), buttons that had their own colour (no pink glow, the gated state in their
  colour), small buttons on a phone (`sm` is 44 px tall under a coarse pointer), and toolbar
  squares on a narrow desktop window (40 px).

## 0.30.1: fields keep text typed before hydration and follow a form reset

- In 0.30.0 Input and Textarea lost text typed (or autofilled) before hydration, and
  `form.reset()` emptied the field but not the bound value. Both work again, as before 0.30.
- An app that worked around it (reading the native fields before hydration, or clearing its
  state beside a reset) can drop the workaround. SvelteKit's `use:enhance` resets the form after
  a successful submit too. Find:
  `grep -rnE "\.reset\(\)|type=.reset|use:enhance" src`.
- Text typed before hydration calls `onValueChange` once, on mount. A form reset does not call
  it: a caller that passes `value` without `bind:` clears its own state on a reset.

## 0.31: quieter field edges, set with `data-aurora-edges` (codemod `field-edge-slots`)

- Every field, the secondary Button, the toolbar buttons and the filter and toggle pills rest
  on a quieter outline, and a row of them draws one line strength: the new default,
  `regular`, is under 3:1 against the card. `data-aurora-edges="strong"` on the root (`<html>`
  or `<body>`, so that overlays get it too) keeps the previous edge of fields and of the
  secondary Button; toolbar buttons and pills had a lighter edge of their own and take the
  full edge under `strong` too. An app that must meet WCAG 1.4.11 by the outline alone sets
  `strong`. `quiet` is a hairline, and any part of a page can carry its own value.
- An app with a brand of its own runs
  `pnpm exec aurora-codemods --rule field-edge-slots --write src` and reads the manual notes.
  `--au-field-edge`, `--au-field-edge-hover` and `--au-field-edge-readonly` are no brand slots
  any more: the slots are the same names with `-strong`. Find:
  `grep -rnE "au-field-edge(-hover|-readonly)?[\"']?\s*[]:]" src`.
- A brand that still sets an old name pins that field edge and ignores `data-aurora-edges`
  on its scope. One that sets only the rest edge gets a hover edge that can be lighter than
  it, and no pinned name reaches the secondary Button, the toolbar buttons or the pills: they
  read `--au-button-edge`, a share of `--au-field-edge-strong`. Run the codemod, so that the
  brand fills the `-strong` slots.
- `createBrand(…).values` has the `-strong` keys only: `brand.values["au-field-edge"]` is
  undefined now. `brand.roles` and `brand.mail` still hold the roles, at the default preset.
- `rounded-nested` (a well inside a padded card) takes the control radius when the padding
  exceeds the outer radius; it was a 4 px corner there. Find: `grep -rn "rounded-nested" src`.
- Check by eye: a long form, a toolbar with a search field and buttons, a card with a well,
  each in Light and Dark.

## SvelteKit 3

- `page.url` from `$app/state` is a read-only URL type. From 0.21.2 `createListQuery` and the
  nav helpers accept it; an app that passed `new URL(page.url.href)` to them as a workaround
  can drop the copy when it moves to 0.21.2 or later. A copy the app then changes
  (`searchParams.set`) stays: `page.url` itself is read-only.
- `pnpm install` warns that `runed` (a dependency of the library's primitives) wants
  `@sveltejs/kit@^2.21.0`. The peer is optional and the warning harmless on SvelteKit 3.
- `pushState` is asynchronous on SvelteKit 3: read the history index only after it has
  landed.

## Pending (not released when this file was written; check the target's notes)

- Named toast lifetimes (`"off" | "short" | "long" | <ms>`, app-wide per tone): replace the
  app's lifetime constant with the named value.
