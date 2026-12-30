# Layout

## Structure

- **One main column per screen**, with at most one side column. A side column is exactly the
  width of what it holds (a control, a filter rail) and appears only where the main column
  keeps about 36rem; below that it folds into the main column or a sheet.
- **One start edge.** Title, state and markers of a block share one start edge; markers sit
  inside the column, not in the frame's gutter.
- **Say it once.** The title gives the state, a callout says what is missing, the action bar
  says what the primary action does. The same fact does not appear in two of them.
- **Group heads** stand above their card on the rows' inset.

## Responsive

- Components respond to their **container**, not the viewport (C-RESP-1): give a region
  `@container` and leave its phone arrangement from 34rem of its own width,
  `@min-[34rem]:`. Beside a rail or in a card a region is narrower than the window. Other
  steps (`@sm:`, `@md:`) follow from what the region holds. A viewport breakpoint (`md:`) is
  right only for the page frame itself.
- Touch targets grow to 44 px on coarse pointers: Aurora's controls do this themselves with
  `pointer-coarse:`; give your own hit areas the same.
- Density is the app's choice (`AuroraRoot density="compact|comfortable|touch|kiosk"`); a
  screen does not set control heights by hand.

## Navigation and shell

Aurora ships the frame of an app: `AppShell` (`@aurora/svelte/app-shell`, beta) takes one
navigation tree and draws it as a bottom bar or drawer on a phone, a rail on a tablet and a
sidebar on a desktop; `SideNav`, `BottomNav` and `BrandMark` are its parts for an app that
composes its own. The tree is the navigation model (`@aurora/svelte/nav`: `NavItem`,
`matchNav`, `splitBottomNav`, `navMode`, `NAV_THRESHOLDS`, breadcrumbs). A shell the app
built before these existed keeps working on that model; a new app starts from `AppShell`
(`pnpm exec aurora-skills component AppShell`). The header stays on every width; on a
phone the primary navigation is a bottom bar plus a sheet for the rest.

## The page's frame

Inside the shell, a page that reads as a column stands in one `PageShell` and opens with one
`PageHeader`. The two give every page the same column, gutter and top, so a screen writes
neither a max-width nor a title row of its own.

- **`PageShell`** (`@aurora/svelte/page-shell`) is the column. It caps the width, starts
  it on the one edge every page beside a navigation has (without a shell it stands in the middle) and owns the gutter: `width="list"` for a table or a list, `"form"` for one column of
  fields, `"wide"` for two panes, `"full"` for a dashboard with its own grid, or a CSS
  length. One per page, and no padding around it: the column lines up with the shell's top
  bar only when the gutter is PageShell's alone. A section navigation and a side pane are
  its `nav` and `aside` snippets; they stand beside the content when there is room and
  stack with it when there is not. A public page without a shell takes it too. A full-bleed
  page (a map, a board) leaves it out, and so does anything inside a dialog or a sheet.
  Without it, ListHead, EntityList and StatCardStrip (only these) stop at 105rem and
  stand in the middle; `--au-list-max-width` sets another length, or `none`, and
  `--au-list-center: 0` keeps them to the start edge.
- **`PageHeader`** (`@aurora/svelte/page-header`) is the top of the page: `title` (the
  page's `h1`), a `description`, one primary action in the `actions` snippet with the rest
  in a menu, local `tabs` that carry an `href`. A page one level down gets
  `back={{ href, label }}`, where the label names the parent ("Jobs"), not the act. The head
  of a list with search and filters is the list's own head ([lists.md](lists.md)), not this.
- **`Breadcrumbs`** (`@aurora/svelte/breadcrumbs`, or PageHeader's `breadcrumbs`) are for
  a page three or more levels deep; one level down, the back link says the same in less
  room. Build the trail from the navigation tree and append the page itself when the
  navigation does not list it: `[...navTrailToBreadcrumbs(matchNav(nav, url)), { label }]`.
  Under a narrow header the trail becomes a back link to the parent by itself.

`pnpm exec aurora-skills component PageShell` (and `PageHeader`, `Breadcrumbs`) prints each
card with what it is not for.

## Direction

- Utilities: `ms-* me-* ps-* pe-* start-* end-* border-s border-e rounded-s rounded-e
text-start text-end`. CSS: `margin-inline-start`, `inset-inline-end`, `border-inline-start`.
- Icons that point (chevrons, arrows) flip in RTL; an icon that depicts a thing does not.
- A rule only one direction needs: `[dir="rtl"] .part { … }` (in Svelte
  `:global([dir="rtl"]) .part`). `:dir(rtl)` is compiled into a language match by the build
  and silently fails.
- `pnpm exec aurora-codemods --rule logical-direction --write src` rewrites the physical
  utilities and properties; it lists `translate-x`, `rtl:`/`ltr:` and chevrons for a person.
