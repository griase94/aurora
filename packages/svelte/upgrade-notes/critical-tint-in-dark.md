# In Dark the ground of an error is a red, not a brown one

- In Dark the quiet ground of critical (a callout, a status pill, a critical-subtle button) was a share of the
  fill's red over a dark grey. That turns brown, next to the ground of a warning. It is a larger share of a cooler red now, in
  every set of the tones axis. The icon tile on it is mixed from the lighter red of the text. Light does not change, nor do the
  critical text, the mark and the filled button.
- Text on it keeps its contrast: critical text 5.2:1, muted text 4.7:1.
- The old data name `--dataviz-deficit-tint` (`bg-dataviz-deficit-tint`) is this ground too, so a loss in Dark looks more like an
  error. Do: a chart takes `--au-chart-negative-tint`, the chip of a balance `--au-figure-negative-tint`.
- In Dark `--au-tint-mix` no longer reaches the critical tint. An app that sets the mix for all tints sets
  `--au-critical-tint` beside it. Find: `grep -rnE "tint-mix([\"']?\s*:|=|[\"'],)" src`.
- An app that wrote a redder ground by hand for its Dark errors can take it out. Find:
  `grep -rnE "(critical|destructive|deficit)-tint" src`.
- A copy of the old colour outside the stylesheet (a mail, a chart on a canvas, a test that lists resolved values) stays brown.
  Find: `grep -rniE "#372[01]1e|55, ?3[23], ?(29|30)" src tests`.
- The CSS below keeps the old ground, and in a rule of its own the old tile, on the root, on a brand and on every element
  that names `classic`. A part under `pop` or `custom` has the new ones, a brand inside it too, unless that brand names
  `classic` itself. The held menu row and the hovered table row below change with the old ground as well; both stay readable on it.
- The label of a Callout's `ghost` and `tinted` action is firmer under a pointer and while it is pressed: `ghost` fell to 3.8:1
  there in Light, `tinted` to 4.1:1 in Dark. The action of a toast with `face="tint"` does the same: it fell to
  3.9:1 in Light.
- In Dark a held `secondary` button with `tone="critical"` steps darker, not towards its label: on the new ground that step left the
  label at 4.3:1.
- For the same reason, in Dark only: a held critical row of a menu steps darker, and a critical `Table` row under a pointer takes
  the tint's own hover ground. Both labels had fallen to 4.2:1.
- Check in Dark: an error beside a warning, a declined status in a list, and an error beside a chosen option.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In Dark the ground of an error was a brown (#37211e), close to a warning's.",
      "now": "It is a dark red (#4b2328).",
      "keep": {
        "css": ":is(:root, [data-aurora-brand], [data-theme]):not([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"], :is([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"]) *), [data-aurora-tones=\"classic\"] { --au-tones-critical-8: light-dark(#dc2626, #d32f2f); --_critical-share: var(--au-tint-mix); --_critical-share-hover: 28%; --au-critical-tint: light-dark(color-mix(in var(--au-tones-mix), var(--au-ref-critical-8) var(--au-tones-critical-tint), var(--au-tint-plane)), color-mix(in var(--au-tones-mix), var(--au-ref-critical-8) var(--au-tint-mix), var(--au-tint-plane))); --au-critical-tint-hover: light-dark(color-mix(in var(--au-tones-mix), var(--au-ref-critical-8) var(--au-tones-critical-tint-hover), var(--au-tint-plane)), color-mix(in var(--au-tones-mix), var(--au-ref-critical-8) 28%, var(--au-tint-plane))); } :is([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"]) { --_critical-share: 24%; --_critical-share-hover: 30%; } [data-aurora-plane]:not([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"], [data-aurora-tones=\"classic\"]) { --au-critical-tint: light-dark(color-mix(in var(--au-tones-mix), var(--au-ref-critical-8) var(--au-tones-critical-tint), var(--au-tint-plane)), color-mix(in var(--au-tones-mix), var(--au-ref-critical-8) var(--_critical-share, 24%), var(--au-tint-plane))); --au-critical-tint-hover: light-dark(color-mix(in var(--au-tones-mix), var(--au-ref-critical-8) var(--au-tones-critical-tint-hover), var(--au-tint-plane)), color-mix(in var(--au-tones-mix), var(--au-ref-critical-8) var(--_critical-share-hover, 30%), var(--au-tint-plane))); }"
      },
      "story": "components-feedback-callout--all-variants",
      "design": ["colour", "status"]
    },
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In Dark the icon tile of an error was mixed from the red of the fill.",
      "now": "It is mixed from the lighter red of the text, so it stays in the hue of the new ground.",
      "keep": {
        "css": ":where([data-aurora-brand], [data-theme]):not([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"], :is([data-aurora-tones=\"pop\"], [data-aurora-tones=\"custom\"]) *), [data-aurora-tones=\"classic\"] { --au-critical-tile: light-dark(color-mix(in oklab, var(--au-critical-fill) 15%, transparent), color-mix(in oklab, var(--au-critical-fill) 32%, transparent)); }"
      },
      "story": "components-feedback-callout--all-variants",
      "design": ["colour", "status"]
    },
    {
      "components": ["callout"],
      "look": "changed",
      "was": "The label of a ghost or tinted action kept its ink on the wash under a pointer, down to 3.8:1.",
      "now": "It takes a firmer ink while hovered or pressed.",
      "keep": {
        "none": "accessibility",
        "why": "The label fell under 4.5:1 while hovered or pressed."
      },
      "design": ["buttons"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "On a tinted toast the action kept its ink on the wash under a pointer.",
      "now": "It takes a firmer ink while hovered or pressed.",
      "keep": {
        "none": "accessibility",
        "why": "The label fell under 4.5:1 while hovered or pressed."
      },
      "design": ["buttons"]
    },
    {
      "components": ["button", "icon-button"],
      "look": "changed",
      "was": "In Dark a held critical secondary button took a step of its label's colour.",
      "now": "It takes a step of black, and its label keeps 5:1.",
      "keep": {
        "none": "accessibility",
        "why": "On the new ground the label fell to 4.3:1 while held."
      },
      "design": ["buttons"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "In Dark a held critical row of a menu got a step lighter.",
      "now": "It gets a step darker, and its label keeps 5.6:1.",
      "keep": {
        "none": "accessibility",
        "why": "On the new ground the label fell to 4.2:1 while held."
      },
      "design": ["overlays"]
    },
    {
      "components": ["table"],
      "look": "changed",
      "was": "In Dark a critical row under a pointer got the light band of every row over its tint.",
      "now": "It takes the tint's own hover ground, and critical text on it keeps 4.7:1.",
      "keep": {
        "none": "accessibility",
        "why": "On the new ground critical text fell to 4.2:1 under a pointer."
      },
      "design": ["lists"]
    }
  ]
}
```
