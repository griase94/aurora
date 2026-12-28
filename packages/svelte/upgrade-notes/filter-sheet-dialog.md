# FilterSheet is a centred dialog from a 40rem window

- `FilterSheet`, also the one behind a `QueryRow`'s "Filter (n)", was a bottom sheet at every width.
  In a window from 40rem (640 px), or an `OverlayScope` that wide, it is a centred dialog now, 30rem
  wide, with its button as wide as its words. Under 40rem it looks as before, except in the `kiosk`
  density, where it is centred at every width, as every dialog is.
- To keep the bottom sheet: `sheetPresentation="docked"` on a `QueryRow` (in the `query` object of a
  `ListHead` too), `presentation="docked"` on a `FilterSheet` of your own.
- It is a `Dialog` at both widths, no longer a `BottomSheet`: its surface, title, description and
  scrim are `data-slot="dialog-content"`, `dialog-title`, `dialog-description` and `dialog-overlay`
  (they were `sheet-…`), and `data-presentation` says `docked` or `centered`. `data-side` and
  `data-preset` are gone, the grabber is `dialog-grabber`, the X stands in `dialog-close-anchor` with
  `data-overlay-close="dialog"`, and `--au-sheet-size` and `--sheet-pad` no longer reach it
  (`--dialog-pad` is the inset now). The test ids, `sheet-section` and `sheet-foot` stay.
- `contentProps` go to `Dialog.Content`. What only `BottomSheet` knew (`closeButton`, `srOnlyHeader`,
  `titleLevel`, `description`) has no effect there. A `title` was the heading and is a plain tooltip
  now; `size` no longer changes the height or the width: use a `max-h-*` or `max-w-*` class.
- The date and the amount fields of a facet no longer keep an empty line under them, in the sheet, the
  popover and the `FacetRail`: a refusal opens its row when it speaks.
- Find: `grep -rnE "<(FilterSheet|QueryRow)" src`, and in styles and tests
  `grep -rnE "sheet-(content|title|description|overlay|header|body|grabber|close-anchor)" src tests e2e` and
  `grep -rnE "data-side|data-preset|data-overlay-close=.?.sheet|--au-sheet-size|--sheet-pad" src tests e2e`.
- Do: where such a selector means the filter sheet, use its test id or the `dialog-…` name. A test that
  swipes the sheet away in a window from 640 px presses Escape or the close button instead: only the
  docked form has a grabber.
- Check: the filters open at 390 and 744 px; Back closes them at both.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "FilterSheet was a bottom sheet at every width: on a tablet 640 px wide, its button across the whole foot.",
      "now": "From a 640 px window it is a centred dialog, 480 px wide, its button as wide as its words. Below, the bottom sheet stays.",
      "keep": {
        "prop": {
          "component": "QueryRow",
          "name": "sheetPresentation",
          "value": "docked"
        },
        "manual": "Set presentation=\"docked\" on a FilterSheet of your own, and sheetPresentation: \"docked\" in the query object of a ListHead. Selectors that reach into the sheet by a sheet-… slot need the dialog-… name either way.",
        "find": "<(FilterSheet|QueryRow|ListHead)|list-query-sheet|sheet-(content|title|description|overlay|header|body|grabber|close-anchor)|data-side|data-preset|data-overlay-close=.?.sheet|--au-sheet-size|--sheet-pad"
      },
      "story": "components-data-display-list-query-filtersheet--docked",
      "design": ["lists", "overlays"]
    },
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "Under the date fields of a facet 34 px stood empty, and 12 px under its amount fields.",
      "now": "Nothing is kept free: a refusal opens its row when it speaks.",
      "keep": {
        "none": "defect",
        "why": "The room was kept for a line that is almost never there and read as a hole between two facets."
      },
      "story": "components-data-display-list-query-facet-bodies--playground",
      "design": ["lists"]
    },
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "A date range whose end is before its start said so under its end field only, in three short lines.",
      "now": "The sentence stands under both fields, as the amounts' does.",
      "keep": {
        "none": "defect",
        "why": "Two facets of one sheet said the same thing in two ways, and the narrow column broke the sentence."
      },
      "story": "components-data-display-list-query-facet-bodies--date-range",
      "design": ["lists"]
    },
    {
      "components": ["bottom-sheet"],
      "look": "same",
      "why": "An internal hand-over of portalProps that nothing used any more is gone."
    }
  ]
}
```
