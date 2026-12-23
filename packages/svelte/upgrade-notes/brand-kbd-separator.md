# Separator labels are shown as written, and BrandMark follows the colour scope

- A Separator's label is no longer upper case. `inset="both"` is 1rem a side instead of 2.75rem. A `vertical` Separator with `inset` or children is a type error, and `SeparatorProps` is a union.
- BrandMark picks the Light or the Dark logo by the nearest colour scope (`data-aurora-brand` or `data-theme` with its mode, or `.dark`). An `AuroraRoot mode="dark"` whose brand has no `id` repaints no surface and no longer switches the logo. Under 8rem `auto` shows the mark or the monogram without the name.
- A Kbd with `variant="inverse"` takes its ink from the text colour around it.
- Find: `grep -rn "<Separator\|SeparatorProps" src`, `grep -rn "<BrandMark" src`, `grep -rn 'variant="inverse"' src`.
- Do: write a separator's label as it should read. Set `--au-separator-inset` to keep the old distance. A type that extends `SeparatorProps` becomes an intersection; a wrapper that passes its own `orientation` beside the rest needs one branch per orientation. Give a brand that switches its mode an `id`.
- Check: the logo in the navigation, on a Dark page and in a narrow slot.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "separator"
      ],
      "look": "changed",
      "was": "inset=\"both\" kept 2.75rem a side, and a label stood 12px from the lines.",
      "now": "inset=\"both\" keeps 1rem a side, and a label stands 8px from the lines.",
      "keep": {
        "css": [
          ":root { --au-separator-inset: 2.75rem; }",
          "[data-slot=\"separator\"]:has(> [data-slot=\"separator-label\"]) { --space-stack-tight: 0.75rem; }"
        ]
      },
      "design": [
        "layout"
      ]
    },
    {
      "components": [
        "separator"
      ],
      "look": "changed",
      "was": "A label was written in small bold capitals.",
      "now": "It is 12px, medium, as written.",
      "keep": {
        "manual": "Wrap the label: <Separator><span class=\"block text-micro font-semibold tracking-[0.06em] uppercase\">or</span></Separator>."
      },
      "design": [
        "type"
      ]
    },
    {
      "components": [
        "kbd"
      ],
      "look": "changed",
      "was": "A small cap had a 4px corner, and an inverse key the ink of the primary button.",
      "now": "Every cap has the same corner, and an inverse key takes the text colour around it.",
      "keep": {
        "css": [
          "[data-slot=\"kbd\"][data-size=\"sm\"] > [data-slot=\"kbd-key\"] { --au-radius-inner: 0.25rem; }",
          "[data-slot=\"kbd\"][data-variant=\"inverse\"] { color: color-mix(in oklab, var(--au-primary-on) 80%, transparent); }"
        ]
      },
      "design": [
        "edges",
        "colour"
      ]
    },
    {
      "components": [
        "kbd"
      ],
      "look": "changed",
      "was": "A cap on Dark had a dark lower lip, and the plus between keys was 12px at every size.",
      "now": "The lip on Dark is light, and the plus follows the key's size.",
      "keep": {
        "manual": "Pass the old look as a class: <Kbd class=\"[&>[data-slot=kbd-joiner]]:text-meta [&>[data-slot=kbd-key]]:shadow-[inset_0_-1px_0_color-mix(in_oklab,var(--au-scrim)_70%,transparent),inset_0_0_0_1px_var(--au-edge-hairline)]\">; leave out the shadow for another variant than cap."
      },
      "design": [
        "edges",
        "type"
      ]
    },
    {
      "components": [
        "kbd"
      ],
      "look": "changed",
      "was": "A combination kept the room of a plus that Apple does not draw, and of the other platform's longer key name.",
      "now": "Once the platform is known, the keys stand together at their own width.",
      "keep": {
        "none": "defect",
        "why": "The empty room belonged to text that nobody sees."
      },
      "design": [
        "type"
      ]
    },
    {
      "components": [
        "brand-mark"
      ],
      "look": "changed",
      "was": "The monogram had the control corner at every size, and in a slot under 8rem the name stayed beside the mark and a logo without a mark stayed whole.",
      "now": "The corner follows the size, and a slot under 8rem shows the mark or the monogram alone.",
      "keep": {
        "css": [
          ".brand-mark[data-slot=\"brand-mark\"] > [data-slot=\"brand-mark-monogram\"] { border-radius: var(--au-radius-control); }",
          ".brand-mark[data-slot=\"brand-mark\"][data-variant=\"auto\"] > [data-slot=\"brand-mark-name\"][data-slot] { position: static; inline-size: auto; block-size: auto; margin: 0; overflow: visible; clip-path: none; white-space: normal; }",
          ".brand-mark[data-slot=\"brand-mark\"][data-variant=\"auto\"]:not(:has(> img[data-form=\"mark\"])) > [data-form=\"full\"] { display: block; }",
          ".brand-mark[data-slot=\"brand-mark\"][data-variant=\"auto\"]:not(:has(> img[data-form=\"mark\"])) > [data-form=\"full\"][data-paired] { display: var(--_logo-light, block); }",
          ".brand-mark[data-slot=\"brand-mark\"][data-variant=\"auto\"]:not(:has(> img[data-form=\"mark\"])) > [data-form=\"full\"][data-scheme=\"dark\"] { display: var(--_logo-dark, none); }",
          ".brand-mark[data-slot=\"brand-mark\"][data-variant=\"auto\"]:not(:has(> img[data-form=\"mark\"])) > [data-slot=\"brand-mark-monogram\"][data-form=\"mark\"] { display: none; }"
        ]
      },
      "design": [
        "navigation"
      ]
    },
    {
      "components": [
        "brand-mark"
      ],
      "look": "changed",
      "was": "The logo followed a mode attribute that repainted no surface, and in a parent that hugs its content it was 0px wide.",
      "now": "It follows the nearest colour scope and is at least as wide as it is high.",
      "keep": {
        "none": "defect",
        "why": "The wrong logo stood on the ground, or none at all."
      },
      "design": [
        "navigation",
        "colour"
      ]
    }
  ]
}
```
