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
  which only a generated brand fills from the old name. Run the codemod, so that the brand
  fills the `-strong` slots.
- `data-field-style="crisp"` and `"flat"` move fields only now. The secondary Button and the
  toolbar buttons followed them while they read the field edge; they read `--au-button-edge`,
  so inside such a subtree a button keeps the edge of `data-aurora-edges` and no longer
  matches the fields beside it. Find: `grep -rn "data-field-style" src`. On the same element
  `data-aurora-edges="strong"` is close to `crisp` and `data-aurora-edges="quiet"` to `flat`,
  and both move fields and buttons together.
- `createBrand(…).values` has the `-strong` keys only: `brand.values["au-field-edge"]` is
  undefined now. `brand.roles` and `brand.mail` still hold the roles, at the default preset.
- `rounded-nested` (a well inside a padded card) takes the control radius when the padding
  exceeds the outer radius; it was a 4 px corner there. Find: `grep -rn "rounded-nested" src`.
- Check by eye: a long form, a toolbar with a search field and buttons, a card with a well,
  each in Light and Dark.
