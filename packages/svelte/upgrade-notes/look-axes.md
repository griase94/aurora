# Quieter field edges, set with `data-aurora-edges` (codemod `field-edge-slots`)

- Every field, the secondary Button, the toolbar buttons and the filter and toggle pills rest
  on a quieter outline, and a row of them draws one line strength: the new default,
  `regular`, is under 3:1 against the card. `data-aurora-edges="strong"` on the root (`<html>`
  or `<body>`, so that overlays get it too) keeps the previous edge of fields and of the
  secondary Button; toolbar buttons and pills had a lighter edge of their own and take the
  full edge under `strong` too. An app that must meet WCAG's non-text contrast criterion by
  the outline alone sets `strong`. `quiet` is a hairline, and any part of a page can carry its
  own value.
- An app with a brand of its own runs
  `pnpm exec aurora-codemods --rule field-edge-slots --write src` and reads the manual notes.
  `--au-field-edge`, `--au-field-edge-hover` and `--au-field-edge-readonly` are no brand slots
  any more: the slots are the same names with `-strong`. Find:
  `grep -rnE "au-field-edge(-hover|-readonly)?[\"']?\s*[]:]" src`.
- A brand that still sets an old name pins that field edge and ignores `data-aurora-edges`
  on its scope. One that sets only the rest edge gets a hover edge that can be lighter than
  it. In a hand-written stylesheet no pinned name reaches the secondary Button, the toolbar
  buttons or the pills: they read `--au-button-edge`, a share of `--au-field-edge-strong`,
  which only a brand from `renderBrandCss` or `applyBrand` fills from the old name (a
  stylesheet generated before the rename and stored does not: generate it again). Run the
  codemod, so that the brand fills the `-strong` slots.
- `createBrand(…).values` has the `-strong` keys only: `brand.values["au-field-edge"]` is
  undefined now. `brand.roles` and `brand.mail` still hold the roles, at the default preset.
- `rounded-nested` (a well inside a padded card) takes the control radius when the padding
  exceeds the outer radius; it was a 4 px corner there. Find: `grep -rn "rounded-nested" src`.
- Check by eye: a long form, a toolbar with a search field and buttons, a card with a well,
  each in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "tokens",
        "button"
      ],
      "look": "changed",
      "was": "Fields and the secondary Button rested on the brand's full edge, pills on a line of 22% ink.",
      "now": "All of them rest on 44% of the brand's full field edge.",
      "keep": {
        "css": [
          ":root, [data-aurora-brand], [data-theme] { --au-edges-rest: 100%; --au-edges-hover: 100%; --au-edges-readonly: 100%; --au-edges-action: 100%; --au-pill-edge: color-mix(in srgb, var(--au-ink-1) 22%, transparent); }",
          "[data-field-style] { --au-button-edge: var(--au-field-edge); }"
        ]
      },
      "design": [
        "edges",
        "fields",
        "buttons"
      ]
    },
    {
      "components": [
        "list-toolbar"
      ],
      "look": "changed",
      "was": "Toolbar buttons rested on half the field edge.",
      "now": "They wear the edge of the secondary Button.",
      "keep": {
        "css": ".border-button-edge[class~=\"md:min-h-10\"]:not([data-button-size]) { --au-button-edge: color-mix(in oklab, var(--au-field-edge) 50%, transparent); }"
      },
      "design": [
        "edges",
        "buttons"
      ]
    },
    {
      "components": [
        "tokens"
      ],
      "look": "changed",
      "was": "A well with rounded-nested in a card or popover whose padding exceeds its radius had a 4px corner.",
      "now": "That well takes the control radius.",
      "keep": {
        "css": [
          "[class*=\"--nest-pad:var(--card-pad)\"] .rounded-nested { --nest-pad: min(var(--card-pad), var(--nest-outer)); }",
          "[data-slot=\"popover-content\"] .rounded-nested { --nest-pad: min(calc(1rem + 1px), var(--nest-outer)); }"
        ]
      },
      "design": [
        "edges"
      ]
    },
    {
      "components": [
        "styles"
      ],
      "look": "same",
      "why": "Two new spacing names; no existing distance changed."
    }
  ],
  "codemods": [
    "field-edge-slots"
  ],
  "regenerate": [
    "brand-css"
  ]
}
```
