# The app frame is a sheet, and very wide windows keep the page near the navigation

- `AppShell` has new defaults. From a 40rem shell the page is a sheet with round corners on the app's ground, with a scrolling page as well; its top bar is 4.25rem high. On a phone the centre action wears the brand tint and its icon stands on the line of the others. In a very wide window the page stands near the navigation, a list with key figures docks them beside its rows from 2240 px, and the search and the account stand in the frame's corner.
- Do, to keep the former look: `<AppShell frame="blend" actionLook="raised" pageAnchor="centred" topbarAlign="column">`. Each value stands for itself. With `navigation="top"` the last two are the defaults already.
- The bottom bar has a hairline at its upper edge. Do: `--au-bottom-nav-edge: transparent` takes it away.
- A page frame of your own, without `PageShell`, stays centred, and the bar's start stays over it. If yours stands near the navigation, or you set `pageAnchor="anchored"` for it, do: name the cap it keeps on `:root`, `--au-page-gutter-max: 8rem`.
- What you pin to the window's lower edge yourself would lie under the sheet's edge. Do: `bottom: var(--au-app-shell-inset-bottom, 0px)` and the layer `--au-sticky-layer`.
- Already on one of these values? `frame="sheet"` has 12 px of ground instead of 8, a bar of 4.25rem instead of 3.5rem, a soft lower edge and in Dark a deeper ground; `frame="tone"` has a round corner beside the navigation; in both, content dissolves within 10 px under the bar instead of 24, so the page's edge stays whole; `actionLook="tint"` stands 6 px above the bar instead of 16. Do, to keep them: `--au-app-shell-sheet-gap: 0.5rem` with `--au-app-shell-topbar-height: 3.5rem`, `--au-app-shell-ground: light-dark(var(--au-surface-sunken), var(--au-surface))`, `--au-app-shell-tone-corner: 0px`, `--au-app-shell-edge-fade: 24px`, `--au-bottom-nav-action-lift: 18px`.
- `BrandMark`: a name of one long word is no longer broken inside the word; it has up to 14rem beside a navigation and ends in dots only where even that is too little. `--au-app-shell-brand-width` still sets the width.
- `--au-app-shell-inset-bottom` includes the ground under the sheet, so toasts and docks stand clear of it. `frame="sheet"` no longer needs `scroll="main"`.
- Find: `grep -rnE "<AppShell|<BottomNav|app-shell-topbar-height|page-gutter-max" src`.
- Tests: a picture or a position of the frame changes from 40rem on; the top bar is 12 px higher there.
- Check: a list and a record on a desktop and in a very wide window, scrolled, in Light and Dark; a form with a pinned footer; the bottom bar on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The top bar and the page shared one ground from edge to edge.",
      "now": "From a 40rem shell the page is a raised sheet with round corners on the app's ground, and the top bar is 12 px higher.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "frame",
          "value": "blend"
        }
      },
      "story": "components-page-frames-appshell--as-it-comes",
      "design": ["navigation", "elevation", "colour"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "In a very wide window the page stood in the middle.",
      "now": "It stands near the navigation, and a list docks its key figures beside its rows.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "pageAnchor",
          "value": "centred"
        }
      },
      "story": "components-page-frames-appshell--page-anchor",
      "design": ["layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The search, the actions and the account followed the end of the page's column and moved between a wide list and a record.",
      "now": "They stand in the frame's corner on every page.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "topbarAlign",
          "value": "column"
        }
      },
      "story": "components-page-frames-appshell--page-anchor",
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "The bottom bar's centre action was a circle in the primary button's fill, 20 px above the bar.",
      "now": "It wears the brand tint, with its icon on the line of the other icons.",
      "keep": {
        "prop": {
          "component": "AppShell",
          "name": "actionLook",
          "value": "raised"
        }
      },
      "story": "components-page-frames-appshell--centre-action",
      "design": ["navigation", "buttons"]
    },
    {
      "components": ["bottom-nav"],
      "look": "changed",
      "was": "A `BottomNav` used without the shell had its centre action in the primary button's fill.",
      "now": "It wears the brand tint.",
      "keep": {
        "prop": {
          "component": "BottomNav",
          "name": "actionLook",
          "value": "raised"
        }
      },
      "story": "components-page-frames-appshell--centre-action",
      "design": ["navigation", "buttons"]
    },
    {
      "components": ["bottom-nav"],
      "look": "changed",
      "was": "The bottom bar had no edge.",
      "now": "A hairline parts it from the page, cut out around the centre action.",
      "keep": {
        "css": ":root { --au-bottom-nav-edge: transparent; }"
      },
      "story": "components-page-frames-appshell--centre-action",
      "design": ["navigation", "edges"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "With `frame=\"sheet\"` the ground around the page was 8 px wide and the top bar 3.5rem high.",
      "now": "The ground is 12 px wide and the bar 4.25rem high, so the search in it has the same room.",
      "keep": {
        "css": "[data-slot=\"app-shell\"][data-frame=\"sheet\"] { --au-app-shell-sheet-gap: 0.5rem; --au-app-shell-topbar-height: 3.5rem; }",
        "hooks": ["--au-app-shell-topbar-height"]
      },
      "story": "components-page-frames-appshell--frame",
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "With `frame=\"tone\"` the page met the bar and the navigation in a square corner.",
      "now": "That corner is round.",
      "keep": {
        "css": ":root { --au-app-shell-tone-corner: 0px; }"
      },
      "story": "components-page-frames-appshell--frame",
      "design": ["navigation", "edges"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "With `frame=\"sheet\"` the ground around the page had the page's own colour in Dark, so only a line drew the sheet.",
      "now": "In Dark the ground is a step deeper, as it is in Light.",
      "keep": {
        "css": ":root { --au-app-shell-ground: light-dark(var(--au-surface-sunken), var(--au-surface)); }",
        "hooks": ["--au-app-shell-ground"]
      },
      "story": "components-page-frames-appshell--frame",
      "design": ["navigation", "colour"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "With `frame=\"sheet\"` and `\"tone\"` content dissolved over 24 px under the top bar, into the bar's colour.",
      "now": "It dissolves over 10 px, into the page's colour, so the page's edge and corners stay whole.",
      "keep": {
        "css": ":root { --au-app-shell-edge-fade: 24px; }"
      },
      "story": "components-page-frames-appshell--frame",
      "design": ["navigation", "edges"]
    },
    {
      "components": ["bottom-nav"],
      "look": "changed",
      "was": "With `actionLook=\"tint\"` the centre action stood 16 px above the bar.",
      "now": "It stands 6 px above it, its icon on the line of the other icons.",
      "keep": {
        "css": "[data-slot=\"bottom-nav\"][data-action-look=\"tint\"] { --au-bottom-nav-action-lift: 18px; }",
        "hooks": ["--au-bottom-nav-action-lift"]
      },
      "story": "components-page-frames-appshell--centre-action",
      "design": ["navigation", "buttons"]
    },
    {
      "components": ["brand-mark"],
      "look": "changed",
      "was": "A name of one long word broke in the middle of the word.",
      "now": "It stays on one line and ends in dots where the slot is too narrow.",
      "keep": {
        "none": "defect",
        "why": "A name torn apart is a fault, not a look."
      },
      "design": ["navigation"]
    },
    {
      "components": ["_shared"],
      "look": "same",
      "why": "A page without a PageShell stays centred under its bar, as before the page anchor's new default."
    },
    {
      "components": ["sticky-action-bar"],
      "look": "same",
      "why": "A footer in a scroller of its own names the distance it always had, and outside a sheet nothing changes for a pinned bar."
    },
    {
      "components": ["selection-bar"],
      "look": "same",
      "why": "Outside a sheet nothing changes; on one the dock stands on the sheet, and the card keeps the list's column."
    }
  ]
}
```
