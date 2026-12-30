# The app frame keeps its brand, foot and bars still and fades what runs beneath them

- The frame needs Chrome 129, Firefox 133 or Safari 18.4. In older versions the bottom bar and the drawer stand at the end of the page instead of the screen.
- `messages.appShell`: `home` is a function of `{ name }`, and one key `sidebar` replaces `collapseSidebar` and `expandSidebar`. Find: `grep -rnE "collapseSidebar|expandSidebar|appShell:" src`. Do: rename the keys and make `home` a function, `({ name }) => (name ? `${name}, home` : "Home")` in the app's language, so the name on screen stays part of the link's name.
- The home link is 8.25rem wide and the search 24rem, at the end of the bar. Do: a wider brand sets `--au-app-shell-brand-width`; `--au-app-shell-command-width: 36rem` brings the wide search back.
- A selection dock inside the shell keeps clear of the bottom bar and the sidebar. Find: `grep -rnE "selection-dock-bottom|selection-bar-dock-inset-start" src`. Do: remove the two properties where the app sets them on `html` or `body`, because the shell's values win there. On an element inside the shell the app's values still win.
- `navigation="drawer"` with `bottomItems` has no menu button below 40rem: More opens the same drawer.
- `workspace` starts at the icons' edge. Do: remove inline padding of your own from that snippet.
- `focusTrap` passes over elements that are `inert` or not drawn, so Tab can stop at fewer places in a panel of your own.
- An installed app with a `banner`: add `--au-app-shell-safe-top` to the banner's own top padding.
- Tests: More's drawer opens from the inline end, a closed drawer is `inert`, and `aria-busy` on main comes with the pending line, not before it.
- Check: a long navigation scrolled to its end, the drawer on a phone, a list with a selection on a phone, and back from a detail page.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The page ran under the top and bottom bar with a hard edge, and so did the rows of the navigation.",
      "now": "What runs beneath a bar fades.",
      "keep": {
        "css": [
          ":is([data-slot=\"app-shell-topbar\"], [data-slot=\"app-shell-bottom-bar\"], [data-slot=\"app-shell-nav-head\"], [data-slot=\"app-shell-workspace\"], [data-slot=\"app-shell-nav-foot\"])[data-slot] { --au-pinned-fade-shown: 0; }"
        ]
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "In the top bar the home link took the free room, the search stood in the middle with up to 36rem, and the menu button and the account stood on the gutter with their whole box.",
      "now": "The home link is 8.25rem wide, the search stands at the end with up to 24rem, and the glyph and the picture stand on the gutter.",
      "keep": {
        "css": [
          "[data-slot=\"app-shell\"][data-model] [data-slot=\"app-shell-topbar-row\"]:not(:has(> [data-slot=\"app-shell-scope\"] > *)) > [data-slot=\"app-shell-home\"][data-slot][data-slot][data-slot][data-slot] { flex: 1 1 auto; min-inline-size: 6rem; }",
          "@container app-shell (min-width: 40rem) { [data-slot=\"app-shell\"][data-model=\"top\"] [data-slot=\"app-shell-topbar-row\"]:not(:has(> [data-slot=\"app-shell-scope\"] > *)) > [data-slot=\"app-shell-home\"][data-slot][data-slot][data-slot][data-slot] { flex: none; min-inline-size: 0; } }",
          "[data-slot=\"app-shell\"][data-model] [data-slot=\"app-shell-topbar-row\"]:not(:has(> [data-slot=\"app-shell-scope\"] > *)) > [data-slot=\"app-shell-lead\"][data-slot][data-slot][data-slot][data-slot] { flex: 1 1 auto; min-inline-size: 6rem; }",
          "[data-slot=\"app-shell\"][data-model] [data-slot=\"app-shell-topbar-row\"]:not(:has(> [data-slot=\"app-shell-scope\"] > *)) > [data-slot=\"app-shell-lead\"] > [data-slot=\"app-shell-home\"] { inline-size: 100%; }",
          "@container app-shell (min-width: 40rem) { [data-slot=\"app-shell\"][data-model=\"top\"] [data-slot=\"app-shell-topbar-row\"]:not(:has(> [data-slot=\"app-shell-scope\"] > *)) > [data-slot=\"app-shell-lead\"][data-slot][data-slot][data-slot][data-slot] { flex: none; min-inline-size: 0; } [data-slot=\"app-shell\"][data-model=\"top\"] [data-slot=\"app-shell-topbar-row\"]:not(:has(> [data-slot=\"app-shell-scope\"] > *)) > [data-slot=\"app-shell-lead\"] > [data-slot=\"app-shell-home\"] { inline-size: auto; } }",
          "[data-slot=\"app-shell\"][data-measured] [data-slot=\"app-shell-topbar-row\"]:not(:has(> [data-slot=\"app-shell-scope\"] > *)) > [data-slot=\"app-shell-command\"]:not([data-icon-only]) { justify-content: center; flex: 0 1 36rem; min-inline-size: 0; margin-inline: auto; }",
          "[data-slot=\"app-shell-menu-button\"][data-slot] { margin-inline-start: 0; }",
          "[data-slot=\"app-shell-account\"][data-slot] { margin-inline-end: 0; }"
        ]
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The brand and the workspace of the panel stood at its padding, and a brand could be as wide as the panel.",
      "now": "They step in to the icons' edge, and the home link is 8.25rem wide.",
      "keep": {
        "css": [
          "[data-slot=\"app-shell\"]:not([data-navigation=\"rail\"]) :is([data-slot=\"app-shell-nav-head\"], [data-slot=\"app-shell-workspace\"]) { padding-inline-start: 0.5rem; }",
          "[data-slot=\"app-shell\"][data-drawer=\"open\"] :is([data-slot=\"app-shell-nav-head\"], [data-slot=\"app-shell-workspace\"]) { padding-inline-start: 0.75rem; }",
          "[data-slot=\"app-shell\"]:not([data-navigation=\"rail\"]) [data-slot=\"app-shell-nav-head\"] > [data-slot=\"app-shell-home\"] { flex: 1 1 auto; }"
        ]
      },
      "design": ["navigation"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The drawer came from the start side, left at once, and its scrim stood there at once in the brand's full scrim colour.",
      "now": "Opened by More it comes from the end side, it leaves with a motion, and its scrim fades in with the look of every overlay's.",
      "keep": {
        "css": [
          "[data-slot=\"app-shell\"][data-drawer-side=\"end\"] [data-slot=\"app-shell-nav-panel\"][data-slot] { --_drawer-dir: calc(-1 * var(--_inline)); inset-inline: 0 auto; padding-inline: var(--au-app-shell-safe-start, 0px) 0; border-radius: 0; border-start-end-radius: var(--au-radius-surface); border-end-end-radius: var(--au-radius-surface); }",
          "[data-slot=\"app-shell\"][data-drawer-leaving] [data-slot=\"app-shell-nav-panel\"][data-slot], [data-slot=\"app-shell\"][data-drawer] [data-slot=\"app-shell-scrim\"][data-slot] { transition: none; }",
          "@media (forced-colors: none) { [data-slot=\"app-shell\"][data-drawer] [data-slot=\"app-shell-scrim\"] { background: var(--au-scrim); backdrop-filter: blur(var(--au-scrim-blur, 4px)); } }"
        ]
      },
      "design": ["navigation", "overlays", "motion"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "With `navigation=\"drawer\"` and `bottomItems` a phone showed a menu button beside More.",
      "now": "Only More opens the drawer there.",
      "keep": {
        "css": [
          "[data-slot=\"app-shell\"][data-model=\"drawer\"] [data-slot=\"app-shell-menu-button\"][data-slot] { display: inline-grid; }"
        ]
      },
      "design": ["navigation"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The links of `navigation=\"top\"` were 36 px high with a mouse, without badge or arrow; a line stood over them on a phone and before the footer links.",
      "now": "They take the row height, show a badge and an arrow for a new tab, and the footer links stand apart by room.",
      "keep": {
        "css": [
          "@media (not (pointer: coarse)) { [data-slot=\"app-shell-top-list\"][data-slot] a { min-block-size: 2.25rem; } }",
          ":is([data-slot=\"app-shell-top-badge\"][data-slot], [data-slot=\"app-shell-top-list\"] a > svg) { display: none; }",
          "[data-slot=\"app-shell-top-list\"][data-slot] > li[data-first] { margin-inline-start: 0.5rem; padding-inline-start: 0.5rem; border-inline-start: 1px solid var(--au-app-shell-nav-edge, var(--au-edge-hairline)); }",
          "@container app-shell (width < 40rem) { [data-slot=\"app-shell-top-nav\"][data-form=\"strip\"] { border-block-start: 1px solid var(--au-app-shell-nav-edge, var(--au-edge-hairline)); } }"
        ]
      },
      "design": ["navigation"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The icon buttons of the frame did not move on a press, the skip link was a pill, and the pending line crossed in about a second.",
      "now": "The buttons press, the skip link has the control corner, and the line takes its time from `--au-dur-loop`.",
      "keep": {
        "css": [
          ":is([data-slot=\"app-shell-menu-button\"], [data-slot=\"app-shell-close-button\"], [data-slot=\"app-shell-collapse-toggle\"])[data-slot] { --press-scale: 1; }",
          ":is([data-slot=\"app-shell-menu-button\"], [data-slot=\"app-shell-close-button\"], [data-slot=\"app-shell-collapse-toggle\"])[data-slot]:active { background: var(--au-app-shell-nav-hover-fill, var(--au-state-hover)); }",
          "[data-slot=\"app-shell-skip-link\"][data-slot] { border-radius: 9999px; }",
          "[data-slot=\"app-shell-progress\"][data-slot] > [role=\"progressbar\"] { animation-duration: calc(var(--dur-slow, 400ms) * 3); }"
        ]
      },
      "design": ["navigation", "motion"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "A long navigation scrolled its brand, its close button and its foot away, a labelled rail was wider than its column, the links of `top` ran out of a narrow bar without a cue, a selection dock lay on the bottom bar, and a print carried the bars.",
      "now": "Head and foot stand still, the rail stands on one centre line, a row of links fades where more wait, the dock clears the bar, and a print holds the page alone.",
      "keep": {
        "none": "defect",
        "why": "Controls went out of reach or covered the page."
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell", "side-nav"],
      "look": "changed",
      "was": "On a phone the rail of `navigation=\"sidebar\"` was 6rem wide with a label under each icon.",
      "now": "It is 4rem wide without labels, whatever `railLabels` says.",
      "keep": {
        "manual": "In the app's own stylesheet, outside any layer and inside `@container app-shell (width < 40rem)`, for `[data-slot=\"app-shell\"][data-model=\"sidebar\"]`: set `--_rail-w: 6rem` on its `[data-slot=\"app-shell-frame\"]`; on `[data-rail] > * > [data-slot=\"side-nav-label\"]` set `position: static; inline-size: auto; block-size: auto; margin: 0; clip-path: none; white-space: normal`; on `[data-rail] > :is([data-slot=\"side-nav-link\"], [data-slot=\"side-nav-toggle\"], [data-slot=\"side-nav-group-label\"])` set `inline-size: 100%`; and on `[data-rail] > * > [data-slot=\"side-nav-icon\"]` set `block-size: 2rem`. Leave it out where the app hides the labels itself."
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "From 40rem to 56rem the links of `navigation=\"top\"` stood in the top bar's row, beside the brand.",
      "now": "They stand in a strip of their own under that row.",
      "keep": {
        "none": "removed",
        "why": "The shell no longer draws the links in the row below 56rem: the strip is other markup outside the row, and no prop or token moves the threshold."
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "In a window too low for its bars, as at 400 % zoom, both bars kept their full height over the page.",
      "now": "The top bar scrolls away and the bottom bar shrinks to its icons.",
      "keep": {
        "none": "accessibility",
        "why": "At high zoom the bars left too little of the page to read."
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["side-nav"],
      "look": "changed",
      "was": "The pills of child items were narrower than their parent's, a link to a new tab had no arrow, and nothing moved on a press.",
      "now": "Every pill is as wide as its parent's with the label stepped in, an arrow marks a new tab, and a pressed row sinks by a pixel.",
      "keep": {
        "css": [
          "[data-slot=\"side-nav\"][data-layout]:not([data-nav-mark=\"bar\"]) [data-slot=\"side-nav-panel\"] > [data-slot=\"side-nav-children\"] { padding-inline-start: 1.875rem; } [data-slot=\"side-nav\"][data-layout][data-nav-mark=\"bar\"] [data-slot=\"side-nav-panel\"] > [data-slot=\"side-nav-children\"] { padding-inline-start: calc(1.875rem + var(--_panel-pad, 0px)); }",
          "[data-slot=\"side-nav\"][data-layout]:not([data-nav-mark=\"bar\"]) [data-slot=\"side-nav-children\"] [data-slot=\"side-nav-children\"] { padding-inline-start: 0.75rem; } [data-slot=\"side-nav\"][data-layout][data-nav-mark=\"bar\"] [data-slot=\"side-nav-children\"] [data-slot=\"side-nav-children\"][data-slot] { padding-inline-start: calc(0.75rem + var(--_panel-pad, 0px)); }",
          "[data-slot=\"side-nav\"][data-layout][data-slot] [data-slot=\"side-nav-children\"] :is([data-slot=\"side-nav-link\"], [data-slot=\"side-nav-toggle\"][data-row], [data-slot=\"side-nav-group-label\"]) { padding-inline-start: 0.75rem; }",
          "[data-slot=\"side-nav\"][data-layout] [data-slot=\"side-nav-link\"] + [data-slot=\"side-nav-toggle\"]:not([data-row]) { padding-inline-start: 0; }",
          "[data-slot=\"side-nav\"][data-layout] [data-slot=\"side-nav-external\"] { display: none; }",
          "[data-slot=\"side-nav\"][data-layout] :is([data-slot=\"side-nav-link\"], [data-slot=\"side-nav-toggle\"][data-row], a[data-slot=\"side-nav-flyout-title\"]):active { translate: none; }"
        ]
      },
      "design": ["navigation"]
    },
    {
      "components": ["side-nav"],
      "look": "changed",
      "was": "In a labelled rail the items stood 2 px apart with 4 px between icon and label, a dot's ring had the page's colour, and a flyout's title showed its chevron on hover only.",
      "now": "The items stand 12 px apart with 2 px to the label, the ring has the navigation's colour, and the chevron always shows on touch.",
      "keep": {
        "css": [
          "[data-slot=\"side-nav\"][data-slot][data-layout=\"rail\"][data-rail-labels=\"always\"] :is([data-slot=\"side-nav-list\"], [data-slot=\"side-nav-foot\"]), [data-slot=\"side-nav\"][data-slot][data-layout=\"rail\"][data-rail-labels=\"always\"] [data-rail] > [data-slot=\"side-nav-section-list\"] { gap: 2px; }",
          "[data-slot=\"side-nav\"][data-slot][data-layout=\"rail\"][data-rail-labels=\"always\"] :is([data-slot=\"side-nav-list\"], [data-slot=\"side-nav-foot\"], [data-slot=\"side-nav-section-list\"]) > [data-rail] > :is([data-slot=\"side-nav-link\"], [data-slot=\"side-nav-toggle\"], [data-slot=\"side-nav-group-label\"]) { gap: 0.25rem; }",
          "@media (pointer: coarse) { [data-slot=\"side-nav\"][data-slot][data-layout=\"rail\"][data-rail-labels=\"touch\"] :is([data-slot=\"side-nav-list\"], [data-slot=\"side-nav-foot\"]), [data-slot=\"side-nav\"][data-slot][data-layout=\"rail\"][data-rail-labels=\"touch\"] [data-rail] > [data-slot=\"side-nav-section-list\"] { gap: 2px; } }",
          "@media (pointer: coarse) { [data-slot=\"side-nav\"][data-slot][data-layout=\"rail\"][data-rail-labels=\"touch\"] :is([data-slot=\"side-nav-list\"], [data-slot=\"side-nav-foot\"], [data-slot=\"side-nav-section-list\"]) > [data-rail] > :is([data-slot=\"side-nav-link\"], [data-slot=\"side-nav-toggle\"], [data-slot=\"side-nav-group-label\"]) { gap: 0.25rem; } }",
          "[data-slot=\"side-nav\"][data-layout] [data-slot=\"side-nav-badge\"][data-variant=\"dot\"] { box-shadow: 0 0 0 2px var(--au-surface); }",
          "@media (hover: none) { [data-slot=\"side-nav\"][data-layout] [data-slot=\"side-nav-flyout-title\"]:not(:hover, :focus-visible) > [data-slot=\"side-nav-flyout-chevron\"] { opacity: 0; } }"
        ]
      },
      "design": ["navigation"]
    },
    {
      "components": ["_shared"],
      "look": "changed",
      "was": "A PageShell's own navigation stuck 16 px under the top bar.",
      "now": "It sticks 24 px under it, clear of the fade.",
      "keep": {
        "css": [
          "[data-page-shell][data-nav] > [data-slot=\"page-shell-column\"] > [data-slot=\"page-shell-nav-area\"][data-slot] { inset-block-start: calc(var(--au-app-shell-inset-top, 0px) + 1rem); }"
        ]
      },
      "design": ["layout", "navigation"]
    },
    {
      "components": ["bottom-nav"],
      "look": "same",
      "why": "The badge's colours and its capped count moved to a module it shares with the side navigation; the drawn badge is the same."
    },
    {
      "components": ["nav"],
      "look": "same",
      "why": "The table of widths got one more entry, for a sidebar that starts at 64rem when `sidebarFrom` asks for it; the default stays 75rem."
    },
    {
      "components": ["actions"],
      "look": "same",
      "why": "The focus trap skips what cannot take the focus and can start on another element; it draws nothing."
    }
  ],
  "regenerate": ["message-pack"]
}
```
