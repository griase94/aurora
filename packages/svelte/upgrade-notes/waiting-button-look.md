# A filled button waits in a hint of its colour; `data-aurora-gated` sets the look

- Before, a gated primary kept its fill at 70 % and a gated critical at 50 %, both behind the
  white label, and a gated success turned grey. In Dark the faded fills read like buttons that can
  be pressed, and in Light the label was at 3.4:1 or less. Now each of them, and a button with a
  fill of its own (`--au-button-fill`), waits on a pale ground with its label in its own colour:
  6:1 or more in the default brand, at least 4.5:1 in every brand of `createBrand`.
- A bordered button with a tone (`variant="secondary"` with `tone="critical"` or `"warn"`) waited in its tint behind
  its edge with a grey label, which read as an error notice. It waits on the neutral ground with the neutral edge
  now, with a hint of its colour in the quiet label. A ghost waits as before, and so does a
  neutral bordered button, in Dark a step lower than one that can be pressed.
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
      "was": "A waiting button kept its own fill, faded, behind a white label; success turned grey, and a bordered critical or warn kept its tint.",
      "now": "It waits on a hint of its colour, with its label in that colour; a bordered one waits on the neutral ground with a hint of its colour in a quiet label.",
      "keep": {
        "css": "[data-button-size][data-button-size][data-look=\"primary\"] { --gate-ground: color-mix(in oklab, var(--au-button-fill, var(--primary-strong)) 70%, transparent); --gate-ink: var(--primary-foreground); --gate-edge: transparent; } [data-button-size][data-button-size][data-look=\"critical\"] { --gate-ground: color-mix(in oklab, var(--sev-critical) 50%, transparent); --gate-ink: var(--sev-critical-foreground); --gate-edge: transparent; } [data-button-size][data-button-size][data-look=\"success\"] { --gate-ground: var(--secondary); --gate-ink: var(--ink-500); --gate-edge: var(--border); --gate-line: solid; } [data-button-size][data-button-size][data-look=\"critical-subtle\"] { --gate-ground: var(--sev-critical-tint); --gate-ink: var(--ink-500); --gate-edge: var(--sev-critical-edge); } [data-button-size][data-button-size][data-look=\"warn-subtle\"] { --gate-ground: var(--sev-warn-tint); --gate-ink: var(--ink-500); --gate-edge: var(--sev-warn-edge); }"
      },
      "story": "components-actions-button--waiting",
      "design": ["buttons", "forms"]
    },
    {
      "components": ["bottom-nav"],
      "look": "same",
      "why": "Its centre action is an icon on a fixed ground: it keeps that ground under both looks."
    },
    {
      "components": ["tokens"],
      "look": "same",
      "why": "Two new knobs that only a waiting button reads."
    }
  ]
}
```
