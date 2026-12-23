# DateField's quick picks stand in the field's own line

- The picks of `quick` moved from a row of their own into the line the field reserves under
  its frame, so a form with a date is about one row shorter. Beside a `hint` and after a
  problem they still have their own row.
- Find: `grep -rnE "quick(=|\b)" src --include="*.svelte" | grep DateField`, and in tests and
  styles `grep -rn "field-after" src tests e2e`: the picks are now found by
  `[data-slot="date-field-quick"]` or the button's name. The `date-field-quick-heute` test ids
  are unchanged.
- Decide: another place is `quickAt` per field or `dateQuickAt` on `AuroraRoot` for the whole
  app (`line`, `inside`, `label`, `calendar`).
- Do: an app with a complete message pack of its own adds `quickGroup` (the row's name for a
  screen reader). Its `quickLabel` also receives `"tomorrow"` now, so a two-way
  `key === "today" ? … : …` would call tomorrow yesterday. Find: `grep -rn "quickLabel" src`.
- Check: a pick outside `min`, `max` or `years` is no longer drawn; a test that pressed one to
  see the refusal types the date instead. A stored server-side snapshot of a form with a smart
  field changes, because the server sends the reserved line without a hint too.

```json aurora-entry
{
  "changes": [
    {
      "components": ["date-field", "field-group", "smart-field"],
      "look": "changed",
      "was": "The quick picks were outlined chips in a row of their own, under the line that a date field keeps for its sentence.",
      "now": "They are filled chips inside that line, the chosen day is marked, and they give way while the field says something.",
      "keep": {
        "css": [
          ".date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"] { --date-quick-target: 2.75rem; --date-quick-room: 0px; flex-wrap: wrap; overflow: visible; margin-block: 0; }",
          ".date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"] > button { min-width: 0; }",
          ".date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"] > button > span { height: 2rem; padding-inline: 0.75rem; border: 1px solid var(--au-edge-hairline); background: var(--au-surface); color: var(--au-ink-2); font-size: 0.8125rem; line-height: 1.45; font-weight: 600; }",
          "@media (hover: hover) { .date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"][aria-label] > button[type=\"button\"]:enabled:hover > .date-quick-cap { background: var(--au-surface-sunken); color: var(--au-ink-1); } }",
          ".date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"] > button:disabled > span { background: var(--au-surface-sunken); color: var(--au-ink-3); }",
          "[data-slot=\"field-group\"] .smart-line[data-smart-line][data-rest] { margin-block: 2.625rem 0.5rem; }",
          "[data-slot=\"field-group\"] .smart-line[data-smart-line][data-rest] .date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"] { margin-block: -0.5rem; }",
          "[data-slot=\"field-group\"] .smart-line[data-smart-line][data-roomy]:not([data-rest], [data-room-below]) { margin-block-end: 3.125rem; }",
          "[data-slot=\"date-field\"]:not([data-slot=\"field-group\"] *) > .smart-line[data-smart-line][data-rest] { margin-block-start: 2.125rem; }",
          "[data-slot=\"date-field\"]:not([data-slot=\"field-group\"] *) > .smart-line[data-smart-line][data-roomy]:not([data-rest], [data-room-below]) { margin-block-end: 2.125rem; }",
          ".smart-line[data-smart-line][data-slot][data-reserve][data-room-below] { --smart-line-min: 1.75rem; }",
          "[data-rest-row][data-rest-row] { margin-block-start: 0; }",
          "@media (min-width: 40rem) { .date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"] > button > span { height: 1.75rem; } }",
          "@media (min-width: 40rem) and (pointer: fine) { .date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"] { --date-quick-target: 2.25rem; } [data-slot=\"field-group\"] .smart-line[data-smart-line][data-rest] { margin-block: 2.375rem 0.25rem; } [data-slot=\"field-group\"] .smart-line[data-smart-line][data-rest] .date-quick[data-slot=\"date-field-quick\"][data-look=\"line\"][role=\"group\"] { margin-block: -0.25rem; } [data-slot=\"field-group\"] .smart-line[data-smart-line][data-roomy]:not([data-rest], [data-room-below]) { margin-block-end: 2.625rem; } }",
          "@media (max-width: 359.98px) { [data-slot=\"field-group\"] .smart-line[data-smart-line][data-rest] { margin-block: 3.675rem -0.55rem; } .smart-line[data-smart-line][data-slot][data-reserve][data-room-below] { min-height: calc(1.75rem + (max(var(--smart-line-rows, 1), 2) - 1) * 1.05rem); } [data-slot=\"date-field\"]:not([data-slot=\"field-group\"] *) > .smart-line[data-smart-line][data-rest] { margin-block: 3.175rem -0.05rem; } [data-slot=\"date-field\"]:not([data-slot=\"field-group\"] *) > .smart-line[data-smart-line][data-roomy]:not([data-rest], [data-room-below]) { margin-block-end: 3.125rem; } }"
        ]
      },
      "design": ["fields", "forms"]
    },
    {
      "components": ["date-field"],
      "look": "changed",
      "was": "The quick picks at the foot of the calendar were outlined.",
      "now": "They are filled, and the chosen day is marked.",
      "keep": {
        "manual": "No setting brings the outline back; where it matters, style [data-slot=\"date-calendar-foot\"] > button[aria-pressed] in the app's own stylesheet, or pass quickAt=\"calendar\" to show the picks at the calendar's head only."
      },
      "design": ["fields"]
    },
    {
      "components": ["field-group", "postcode-city"],
      "look": "changed",
      "was": "The server sent a smart field without its reserved line, so the form grew by one row when the page woke up.",
      "now": "The server draws the line at the height it will have.",
      "keep": {
        "none": "defect",
        "why": "The form jumped while the page loaded."
      },
      "design": ["forms"]
    },
    {
      "components": ["aurora-root"],
      "look": "same",
      "why": "It takes one more setting and draws nothing for it."
    }
  ],
  "regenerate": ["message-pack"]
}
```
