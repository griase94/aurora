# List rows have equal room above and below, and their arrow and menu end on the card's edge

- From 30rem of row width an `EntityRow` with its name over its facts has 12px of room above its letters and
  12px below them; it had 9 and 10. Such a row is about 5px taller, 2px beside an arrow or a menu in a window
  under 48rem (a list of ten: about 50px or 20px). Three lines the same. A row of one line keeps its height (beside an
  arrow or a menu 56px, 60px in a window under 48rem) and stands in its middle. In a one-line list a row that wraps gets 3px more below. Nothing
  changes on a phone.
- In such a row with facts the status and the amount stand on the name's line now, not between the name and
  the facts. A button there, or an amount over a note, starts where the name starts.
- The arrow of a row that is a link and the dots of a `RowActionsMenu` end on the edge of the card's text, where buttons
  and switches end; so does a bare `IconButton` in `actions`. They ended 6 to 12px before it. The menu's button goes
  with its dots and keeps its size. Where the card's inset is 16px it stops 4px before the row's edge. No amount moves.
- In a list whose rows stand on two lines, a row without facts has its name in the middle of the row now, level with
  its amount and arrow. It stood 6 to 10px too high there. A `meta` snippet that writes nothing at all, not even a
  space between two `{#if}`, counts as no facts.
- A list wider than 48rem that turns out to need two lines is about 6px a row taller than its placeholders at the first
  load; nothing can know that form before the rows are there. When `loading` is set again while the rows still
  stand, the placeholders of an `EntityList` keep the form on two lines (not in `variant="cards"`, nor where an outer
  `data-row-fit-host` decides for several lists).
- `Skeleton` rows and an app's own rows on the row's grid (`data-slot="entity-row-grid"`) follow, but for the name in
  the middle of a row without facts, which is `EntityRow`'s.
- Find: `grep -rnE "<(EntityRow|EntityList)|shape=.row|entity-row-|--row-py|contain-intrinsic-size|--row-est" src tests`.
- Do: nothing, unless a style or a margin of the app's own made up for one of these; take that out. A list box
  with a fixed height, and a test that pins a row's height or an arrow's place, takes the new number. So does a height an app reserves for rows it has not drawn yet
  (`contain-intrinsic-size`, a variable such as `--row-est`): 3.9rem for a row on two lines, 3.5rem on one as before.
  Keep both `--au-row-air` and `--au-row-trail-shift` on the same element: a list that sets only the first for itself
  leaves its amounts 3px off.
- Check: at 768px a list of links with a status, an amount and facts, and one while it loads. Where an app reserves row heights: scroll to the end of a long
  list, and it does not jump.

```json aurora-entry
{
  "changes": [
    {
      "components": ["entity-row", "skeleton", "styles"],
      "look": "changed",
      "was": "From 30rem a list row of two or three lines had 9px above its letters and 10px below.",
      "now": "It has 12px above and below and is about 5px taller. A row of one line keeps its height.",
      "keep": { "css": ":root { --au-row-air: 0px; }" },
      "story": "components-data-display-entityrow--states",
      "design": ["lists", "layout"]
    },
    {
      "components": ["entity-row", "skeleton", "styles"],
      "look": "changed",
      "was": "From 30rem the status and the amount of a row with its facts under the name stood between the two lines.",
      "now": "They stand on the name's line.",
      "keep": {
        "css": ":root { --au-row-trail-shift: calc(1.25rem + var(--au-row-air, 0.1875rem) - 50%); }"
      },
      "story": "components-data-display-entityrow--states",
      "design": ["lists", "layout", "status"]
    },
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "From 30rem, in a list on two lines, the name of a row without facts stood in the upper half of the row.",
      "now": "It stands in the row's middle.",
      "keep": {
        "css": "[data-slot=\"entity-row-grid\"][data-slot] { grid-template-rows: none; --_row-side: initial; --_row-side-y: initial; }"
      },
      "story": "components-data-display-entityrow--states",
      "design": ["lists", "layout"]
    },
    {
      "components": ["entity-row", "styles"],
      "look": "changed",
      "was": "A list row's arrow and the dots of its menu ended 6 to 12px before the edge of the card's text.",
      "now": "They end on that edge; no amount moves.",
      "keep": { "css": ":root { --au-row-arrow-out: 0px; }" },
      "story": "components-data-display-list-query-queryrow--many",
      "design": ["lists", "layout"]
    }
  ]
}
```
