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
  `@container` and use `@sm:`/`@md:` container variants inside it. A viewport breakpoint
  (`md:`) is right only for the page frame itself.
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

## Direction

- Utilities: `ms-* me-* ps-* pe-* start-* end-* border-s border-e rounded-s rounded-e
text-start text-end`. CSS: `margin-inline-start`, `inset-inline-end`, `border-inline-start`.
- Icons that point (chevrons, arrows) flip in RTL; an icon that depicts a thing does not.
- A rule only one direction needs: `[dir="rtl"] .part { … }` (in Svelte
  `:global([dir="rtl"]) .part`). `:dir(rtl)` is compiled into a language match by the build
  and silently fails.
- `pnpm exec aurora-codemods --rule logical-direction --write src` rewrites the physical
  utilities and properties; it lists `translate-x`, `rtl:`/`ltr:` and chevrons for a person.
