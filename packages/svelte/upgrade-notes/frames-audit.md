# Counts on the current item, the panel's foot and the page head's icon stand where they belong

- On the current item of `SideNav`, `BottomNav` and the shell's top links the count stands on the raised surface. Before, its tint melted into the item's fill. With `navMark="ink"` on the sheet's ground in Light the item itself is raised, and the count keeps its tint.
- A `ghost` Button in the shell's `navFoot` is one more row of the panel: the rows' inset, gap, icon size and weight. Classes an app added to line it up by hand can go.
- An item of `bottomItems` without an icon shows its first letter and warns in development. Before, it was left out, so a link that was missing may appear.
- `PageHeader` puts its leading part on the title's first line, also when the title takes several.
- The bottom bar keeps 4 px at both ends, and its cells give up 1 px each side: at 320 px a long word is whole and stands off the edge. Narrower than 19rem, where the labels leave, a count is a dot. Under 15rem, a phone zoomed to 200 %, the centre action is 44 px wide with a ring of 2 px, and the dot of the current item stands inside its pill.
- The fade over the bottom bar starts as much higher as the centre action stands out of it.
- `AppShell` without a bottom bar keeps its top bar in one row on a narrow phone. Before, the account broke into a second one. Where the wordmark has less than 8rem, `BrandMark` shows the square mark, or the first letter of a brand without one. A `brand` of your own ends where the controls begin; let its name be cut with dots (`truncate`), or show its mark alone on a phone.
- The line that shows a page is loading lies on the straight part of the page's edge, and the rail's focus ring is whole.
- `SelectionBar` keeps 24 px beside a list without a gutter. `PageShell`'s button for the local navigation takes a second line for a long name.
- Find: `grep -rnE "navFoot|bottomItems|leading=" src`.
- Do: give every item of `bottomItems` an icon.
- Do: give the brand a square mark (`logo.mark`), if the app has no bottom bar.
- Check: the navigation with a count on the current page, on a desktop and on a phone; the top bar at 320 px; a page head with a leading part; a list with a selection.

```json aurora-entry
{
  "changes": [
    {
      "components": ["side-nav", "bottom-nav", "app-shell"],
      "look": "changed",
      "was": "On the current item the count's tint melted into the item's fill.",
      "now": "The count stands on the raised surface.",
      "keep": {
        "none": "defect",
        "why": "The count's pill could not be told from the item it lies on."
      },
      "design": ["navigation"]
    },
    {
      "components": ["nav", "bottom-nav"],
      "look": "changed",
      "was": "An item of the bottom bar without an icon was left out.",
      "now": "It shows its first letter where the others have their icon.",
      "keep": {
        "none": "defect",
        "why": "A link the app asked for was missing on phones."
      },
      "design": ["navigation"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "A quiet button in the panel's foot stood 3 px off the rows above it, with a smaller icon.",
      "now": "It stands on their lines and has their icon size.",
      "keep": {
        "none": "defect",
        "why": "One column has one line for its icons and one for its words."
      },
      "design": ["navigation", "layout"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "At 320 px the account broke into a second row of the top bar beside a menu button, a search and an action.",
      "now": "The bar is one row; where the wordmark has less than 8rem the square mark stands in.",
      "keep": {
        "none": "defect",
        "why": "The second row pushed the page down and stood at the wrong end."
      },
      "design": ["layout"]
    },
    {
      "components": ["bottom-nav"],
      "look": "changed",
      "was": "The outer cells of the bottom bar reached the window's edge, and the centre action's column was at least 64 px wide.",
      "now": "The row keeps 4 px at both ends and the cells give up 1 px each side, so a long word is whole and stands off the edge at 320 px; the column is at least 60 px wide.",
      "keep": {
        "css": [
          "[data-slot=\"bottom-nav\"] [data-slot=\"bottom-nav-row\"][data-slot] { padding-inline: 0; }",
          "[data-slot=\"bottom-nav\"] [data-slot=\"bottom-nav-cell\"][data-slot] { padding-inline: 0.125rem; }",
          "[data-slot=\"bottom-nav\"] [data-slot=\"bottom-nav-action\"][data-slot] { min-inline-size: 4rem; }"
        ]
      },
      "design": ["navigation"]
    },
    {
      "components": ["bottom-nav"],
      "look": "changed",
      "was": "In a bottom bar narrower than 19rem a count kept its figures and could cover the icon beside it.",
      "now": "It is a dot there, and under 15rem the centre action is 44 px wide.",
      "keep": {
        "none": "defect",
        "why": "On a zoomed phone the bar's parts lay over each other."
      },
      "design": ["navigation"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "Beside a centre action that stands out of the bottom bar, words of the page stayed readable above the bar.",
      "now": "The fade over the bar starts as much higher as the action stands out: a few pixels with `actionLook=\"tint\"`, 20 px with `\"raised\"`.",
      "keep": {
        "css": "[data-slot=\"app-shell-bottom-bar\"][data-slot] { --au-pinned-fade: var(--_fade); }"
      },
      "design": ["navigation", "edges"]
    },
    {
      "components": ["app-shell"],
      "look": "changed",
      "was": "With `frame=\"sheet\"` and `\"tone\"` the line that shows a page is loading crossed the page's round corners.",
      "now": "It lies on the straight part of the page's upper edge.",
      "keep": {
        "css": "[data-slot=\"app-shell\"][data-frame][data-navigation] [data-slot=\"app-shell-progress\"][data-slot] { inset-inline: 0; border-radius: 0; }"
      },
      "story": "components-page-frames-appshell--pending",
      "design": ["navigation", "edges"]
    },
    {
      "components": ["side-nav"],
      "look": "changed",
      "was": "In the rail the fill of the current item covered a piece of its focus ring.",
      "now": "The ring stands around the item.",
      "keep": {
        "none": "defect",
        "why": "A focus ring with a gap is hard to see."
      },
      "design": ["navigation"]
    },
    {
      "components": ["selection-bar"],
      "look": "changed",
      "was": "Beside a list without a gutter of its own the selection card touched the edges of the page.",
      "now": "It keeps 24 px at both sides.",
      "keep": {
        "none": "defect",
        "why": "A card that touches the edge looks cut off."
      },
      "design": ["layout"]
    },
    {
      "components": ["page-shell"],
      "look": "changed",
      "was": "A long name on the button that opens the local navigation was cut.",
      "now": "It takes a second line; a name that fits looks as before.",
      "keep": {
        "none": "defect",
        "why": "On a phone the rest of the name could not be read."
      },
      "design": ["navigation"]
    },
    {
      "components": ["page-header"],
      "look": "changed",
      "was": "Without a description the leading part stood in the middle of a title of several lines, and the pill 4 px under it.",
      "now": "The leading part stands on the title's first line, and the pill 8 px under the last.",
      "keep": {
        "none": "defect",
        "why": "Its place depended on whether the head had a description."
      },
      "design": ["layout"]
    }
  ]
}
```
