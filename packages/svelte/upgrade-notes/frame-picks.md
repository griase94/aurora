# The app frame is a sheet, and very wide windows keep the page near the navigation

- `AppShell` has new defaults. From a 40rem shell the page is a sheet with round corners on the app's ground, with a scrolling page as well; its top bar is 4.25rem high. On a phone the centre action wears the brand tint and its icon stands on the line of the others. In a very wide window the page stands near the navigation, a list with key figures docks them beside its rows from 2240 px, and the search and the account stand in the frame's corner.
- Do, to keep the former look: `<AppShell frame="blend" actionLook="raised" pageAnchor="centred" topbarAlign="column">`. Each value stands for itself. With `navigation="top"` the last two are the defaults already.
- The bottom bar has a hairline at its upper edge. Do: `--au-bottom-nav-edge: transparent` takes it away.
- A page frame of your own that carries `data-page-shell` stays centred, and the bar's start stays over it. If yours stands near the navigation, or you set `pageAnchor="anchored"` for it, do: name the cap it uses on `:root`, `--au-page-gutter-max: 8rem`.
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
      "components": ["brand-mark"],
      "look": "changed",
      "was": "A name of one long word broke in the middle of the word.",
      "now": "It stays on one line and ends in dots where the slot is too narrow.",
      "keep": {
        "none": "defect",
        "why": "A name torn apart is a fault, not a look."
      },
      "design": ["navigation"]
    }
  ]
}
```
