# Dialogs and sheets arrive on one spring, without a bounce

- `--ease-spring` and `SPRING_SHEET` no longer pass their rest. The AppShell drawer, the radio
  dot and MoneyField's plus key use the same spring and lose their slight overshoot too.
- A centred dialog rises 8px into place; `--overlay-rise: 0px` turns that off. An app that set
  `--overlay-zoom-from` keeps its value.
- Find: `grep -rnE "ease-spring|SPRING_SHEET|dur-overlay-scrim|overlay-anchored-from" src`.
- Do: the deprecated `--dur-overlay-scrim` is 240 ms now (was 150). A scrim of the app's own
  that is timed with it uses `--dur-fast` for the way out.
- The Tooltip sets `--overlay-anchored-from` itself: a value on `:root` reaches menus and
  popovers, no longer tooltips.
- Check: open and close one dialog and one sheet, once with reduced motion.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "styles",
        "sheet"
      ],
      "look": "changed",
      "was": "The spring went about 1 % past its rest; a sheet arrived on a curve of its own without that.",
      "now": "One spring without a bounce moves both.",
      "keep": {
        "css": [
          ":root { --ease-spring: linear(0, 0.0182, 0.065, 0.1308, 0.2079, 0.2905, 0.3741, 0.4557, 0.5329, 0.6043, 0.6692, 0.7271, 0.778, 0.8222, 0.86, 0.8919, 0.9185, 0.9404, 0.9582, 0.9723, 0.9835, 0.992, 0.9984, 1.003, 1.0063, 1.0084, 1.0096, 1.0101, 1.0102, 1.0098, 1.0093, 1.0085, 1.0077, 1.0069, 1.006, 1.0052, 1.0045, 1.0038, 1.0031, 1.0026, 1); }",
          "[data-slot=\"sheet-content\"]:not([data-state=\"closed\"], [data-closed], [data-nested-open]) { transition-timing-function: linear(0, 0.0192, 0.067, 0.1319, 0.2057, 0.2826, 0.359, 0.4321, 0.5005, 0.5634, 0.6204, 0.6715, 0.7168, 0.7568, 0.7917, 0.8222, 0.8486, 0.8713, 0.8909, 0.9077, 0.922, 0.9343, 0.9446, 0.9534, 0.9609, 0.9672, 0.9725, 0.977, 0.9808, 0.9839, 0.9866, 0.9888, 0.9907, 0.9922, 0.9935, 0.9946, 0.9955, 0.9963, 0.9969, 0.9975, 1); }"
        ]
      },
      "design": [
        "motion",
        "overlays"
      ]
    },
    {
      "components": [
        "motion"
      ],
      "look": "changed",
      "was": "`SPRING_SHEET` was a spring of stiffness 450 and damping 35 that passed its rest a little.",
      "now": "It is a little stiffer and stops without passing its rest.",
      "keep": {
        "manual": "Where the app passes `SPRING_SHEET` to a motion of its own, pass `{ stiffness: 450, damping: 35 }` instead."
      },
      "design": [
        "motion"
      ]
    },
    {
      "components": [
        "overlay-motion",
        "overlay"
      ],
      "look": "changed",
      "was": "A centred dialog grew from .96 in place and left to .96, its scrim came in 150 ms, and the overlay behind a new one stepped back in 150 ms.",
      "now": "It rises 8 px and grows from .98, leaves to .99, and the scrim and the step back take 240 ms.",
      "keep": {
        "css": [
          ":root { --overlay-zoom-from: 0.96; --overlay-zoom-to: 0.96; --overlay-rise: 0px; --dur-overlay-scrim: var(--dur-fast); }",
          ".overlay-scrim-motion, [data-overlay-surface][data-nested-open] { transition-duration: var(--dur-fast); }"
        ]
      },
      "design": [
        "motion",
        "overlays"
      ]
    },
    {
      "components": [
        "tooltip"
      ],
      "look": "changed",
      "was": "A tooltip had an 8 px corner and grew from .97.",
      "now": "It has the inner corner, 6 px, and grows from .96.",
      "keep": {
        "css": [
          "[data-slot=\"tooltip-content\"] { --overlay-anchored-from: inherit; border-radius: 0.5rem; }"
        ]
      },
      "design": [
        "overlays",
        "motion"
      ]
    },
    {
      "components": [
        "bottom-sheet"
      ],
      "look": "changed",
      "was": "The icon of a SheetTile stood on a 14 px corner, and a pressed tile shrank to .96.",
      "now": "The corner is the control's, 10 px, and the tile shrinks to .98.",
      "keep": {
        "css": [
          "[data-slot=\"sheet-tile\"] { --press-scale: 0.96; }",
          "[data-slot=\"sheet-tile\"] > span:first-child { --au-radius-control: var(--au-radius-surface); }"
        ]
      },
      "design": [
        "overlays",
        "motion"
      ]
    }
  ]
}
```
