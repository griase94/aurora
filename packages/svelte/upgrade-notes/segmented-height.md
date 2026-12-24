# A segmented control that stands alone is as tall as a button, inside a taller track

- Before, per pointer: the track was 40 px with a mouse (44 px in a window narrower than 768 px) and 44 px under a finger, its segments 30 px (34 px). Track corner 10 px, segment corner 6 px, 12 px beside the label, label 13 px.
- Now, at the default size `md`: the segments are 40 px with a mouse and 44 px under a finger, the track round them 50 and 54 px. Track corner 14 px, segment corner 10 px, 16 px beside the label where the track hugs (8 px at least when stretched, 12 px for `lens` under a finger), label 14 px.
- Segmented Tabs move the same way. Before, the track was 44 px on either pointer (in a row scope 40 px with a mouse). The room beside a label stays 8 px stretched and 16 px hugging.
- Keep the previous look of a single switch in a line: `size="row"` on the control, or the row scope (`CONTROL_ROW_SCOPE`, `data-control-scope="row"`) on the bar around it. Tabs have no size: use the row scope. Inside a row scope the track now follows the density of the page, like the buttons there (32 px in `compact`, 44 px in `touch`); before, it stayed at 40 or 44 px.
- Keep the previous look in a whole app: set the hooks as the block below does (`--segment-h`, `--segment-track-h`, `--segment-track-radius`, `--segment-radius`, `--segment-px`, `--segment-text`).
- Deprecated spellings: `variant="lens"`, `variant="gate"` and `variant="field"` follow `md` and grow (`GateLine` uses `gate`). `variant="field"` was the flat 44 px of a field; where it stands on one line with an input, say `size="field"`. `variant="icons"` does not move: it is `row` with `iconOnly`. `size="sm"` and `size="field"` are unchanged.
- In a `ListHead`, what the `sort` snippet draws on the desktop row, and a `lens` that shares the row, are now inside a row scope, so a control at its default size takes the row height there. A `lens` on a line of its own (`lensFrom="own"`) stands alone. FilterChips do not change.
- Three more roles change the chosen segment: `--segment-on-ink`, `--segment-on-weight` and `--segment-chip-edge`. Unset, it looks as before. An app that already sets `--segment-chip-edge` now sees that edge.
- Find: `grep -rnE '<SegmentedControl|<GateLine|segmented' src`.
- Decide/Do: where a switch stands in a line of the app's own making, beside buttons, a search or chips, set `size="row"` or put the row scope on the bar. Leave a switch above a list or in a form row of its own as it is. Codemods: none.
- Check: each toolbar with a switch at 390 and at desktop width, and each form or card with one. Three or more words in a switch at 320 and 390: where they take a second line, use `stretch` or shorter words.

```json aurora-entry
{
  "changes": [
    {
      "components": ["segmented-control", "tabs", "gate-line"],
      "look": "changed",
      "was": "A segmented control at its default size, and segmented Tabs, had a track 40 or 44 px high.",
      "now": "Standing alone, the segments are 40 or 44 px high and the track grows round them.",
      "keep": {
        "css": [
          ":root { --segment-h: 0px; --segment-track-h: 2.75rem; --segment-track-radius: var(--au-radius-control); --segment-radius: var(--au-radius-inner); --segment-px: 0.75rem; --segment-text: 0.8125rem; }",
          "@media (min-width: 48rem) and (not (pointer: coarse)) { :root { --segment-track-h: 2.5rem; } }",
          ":is([data-slot=\"tabs-track\"], [data-slot=\"tabs\"], [data-slot=\"segmented-control\"][data-variant=\"field\"]) { --segment-track-h: 2.75rem; }",
          "[data-slot=\"tabs\"] { --segment-px: 1rem; }",
          "[data-control-scope=\"row\"] [data-slot=\"segmented-control\"] { --au-control-h-row: 2.75rem; }",
          "@media (min-width: 48rem) and (not (pointer: coarse)) { [data-control-scope=\"row\"] [data-slot=\"segmented-control\"] { --au-control-h-row: 2.5rem; } }"
        ]
      },
      "story": "components-choice-segmentedcontrol--sizes",
      "design": ["layout", "forms"]
    },
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "A Button, a field or segmented Tabs in the sort or lens snippet of a ListHead were 44 px high.",
      "now": "They take the row height, 40 px with a mouse.",
      "keep": {
        "css": [
          ":is([data-slot=\"toolbar-sort\"], [data-slot=\"toolbar-lens\"]) { --au-control-h-md: 2.75rem; }",
          ":is([data-slot=\"toolbar-sort\"], [data-slot=\"toolbar-lens\"]) [data-slot=\"tabs-track\"] { --au-control-h-row: 2.75rem; }"
        ]
      },
      "design": ["lists"]
    },
    {
      "components": ["styles"],
      "look": "same",
      "why": "The chip edge role is no longer declared, and the chip that reads it draws nothing while it is unset."
    }
  ]
}
```
