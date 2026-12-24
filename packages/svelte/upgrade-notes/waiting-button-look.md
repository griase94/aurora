# A filled button waits in a hint of its colour; `data-aurora-gated` sets the look

- Before, a gated primary kept its fill at 70 % and a gated critical at 50 %, both behind the
  white label, and a gated success turned grey. In Dark the faded fills read like buttons that can
  be pressed, and in Light the label was at 3.4:1 or less. Now each of them, and a button with a
  fill of its own (`--au-button-fill`), waits on a pale ground with its label in its own colour:
  6:1 or more in the default brand, at least 4.5:1 in every brand of `createBrand`.
- Bordered and ghost buttons wait as before.
- `data-aurora-gated="outline"` on the root (`<html>` or `<body>`, so that dialogs get it too) or on
  a part of a page draws a dashed edge instead of the ground. `tint` is the default.
- Keep the previous look: the block below, in the app's own CSS. It is no named value and gets no
  further care.
- Find: `grep -rnE "\bgated\b|data-gate|--gate-(ground|ink|edge)" src`. Do: a rule of your own that
  sets `--gate-ground` for a filled button sets `--gate-ink` and `--gate-edge` too, because the label
  is no longer white. A light fill of your own (`--au-button-fill`, one that needs dark text) sets
  `--gate-ink: var(--ink-900)`.
- Check in Light and Dark: a form whose submit still waits, and a delete that asks for a typed word.

```json aurora-entry
{
  "changes": [
    {
      "components": ["button", "icon-button"],
      "look": "changed",
      "was": "A waiting button kept its own fill, faded, behind a white label; success turned grey.",
      "now": "It waits on a hint of its colour, with its label in that colour.",
      "keep": {
        "css": "[data-button-size][data-button-size][data-look=\"primary\"] { --gate-ground: color-mix(in oklab, var(--au-button-fill, var(--primary-strong)) 70%, transparent); --gate-ink: var(--primary-foreground); --gate-edge: transparent; } [data-button-size][data-button-size][data-look=\"critical\"] { --gate-ground: color-mix(in oklab, var(--sev-critical) 50%, transparent); --gate-ink: var(--sev-critical-foreground); --gate-edge: transparent; } [data-button-size][data-button-size][data-look=\"success\"] { --gate-ground: var(--secondary); --gate-ink: var(--ink-500); --gate-edge: var(--border); --gate-line: solid; }"
      },
      "story": "components-actions-button--waiting",
      "design": ["buttons", "forms"]
    },
    {
      "components": ["tokens"],
      "look": "same",
      "why": "Two new knobs that only a waiting button reads."
    }
  ]
}
```
