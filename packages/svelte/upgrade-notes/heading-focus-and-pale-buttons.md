# A heading in focus draws no ring, and pale brands lose their white glow in Dark

- A heading with `tabindex="-1"` that a script focuses, after a route change or when a list was
  cleared, drew the focus ring of a control. It draws none now. In forced colours the system's outline
  stays, and a heading that carries `focus-ring` itself keeps its ring.
- In a brand made with `createBrand` whose button is pale and has hardly any hue in Dark (from black,
  a near-black, white, a pale sand), the button cast that pale colour: a white haze. It casts a
  shadow now. The same goes for the glow under a chosen pill, where the brand's own colour is that pale, and
  for the icon tile of EmptyState (`character="tile"`). A brand with a hue keeps its glow, a yellow one too.
  With little hue, such as a slate, sage or sand one, that tile's shadow is a little darker in both modes.
- The edge and wash of a selected card row, and the dot of the tone `brand` (StatusPill, Timeline), are mixed from the
  brand's colour where it shows on the card, and from a step of its ramp where it would not: a pale brand (white, sand,
  a pale pink) in Light, a near-black one or a deep `#1e1b4b` in Dark had hardly an edge there. With the default brand nothing changes. For a
  brand made from pure black that step is new. On a wide-gamut screen the brand edge of a generated wide-gamut
  brand takes its exact colour, as its selected rows do.
- Links and brand text (`--au-primary-text`) of a generated brand with little hue were as pale as muted text. The less
  hue, the nearer they are to the strongest ink now: a grey one's almost reach it, a slate or sage one's go part of the way
  and keep their hue. The focus ring, the edge of a chosen thing, the ink on a brand tint and the current entry of a
  navigation follow; in Light the brand tint of such a brand is a touch stronger too, and the ground of a
  chosen thing can move by a shade.
- `brand.mail` and `brand.pdf` of such a brand change with it, also in an app that keeps its stylesheet: they are made
  while the app runs.
- In Dark the gradients (`--au-gradient-brand`, `--au-gradient-brand-soft`: the tile of a sheet, the icon tile of an
  empty state) of a brand too dark to show on the card, near-black or a deep hue such as `#1e1b4b`, are lifted
  until they show. A dark brand that shows, such as `#1e3a8a`, keeps its own colours.
- The shipped `neutral` brand is made from `#262626` instead of `#737373`: buttons and chosen pills are
  near-black in Light and near-white in Dark, links and the focus ring too. All of them were a mid
  grey.
- Find: `grep -rnE -A6 "<(h[1-6]|svelte:element|[A-Za-z.]*([Hh]eading|[Tt]itle))" src | grep -E "tabindex=.?.?-1"` and
  `grep -rnE "\.focus\(" src | grep -iE "heading|title|h[1-6]"` for headings a script focuses, in components of your own with
  Heading or Title in their name too; `grep -rlE "createBrand|brandStyleTag|applyBrand|data-aurora-brand" src scripts`
  for brands; `grep -rnE "brand-vivid|glow-brand|primary-text|gradient-brand" src` for markup of your own that reads the colours that move.
- Do: take out an `outline-none` an app put on such a heading, or leave it. Write the stylesheet of a brand again with `createBrand`; until then its shadows and links stay as they
  were. A brand an app builds while it runs (`brandStyleTag`, `applyBrand`) changes with the upgrade. Where a part of a
  page sets `--brand-vivid` or `--au-identity` for itself, set `--au-primary-mix-source` beside it: its selected rows
  and brand dots read that now.
- Tests: `grep -rniE -A4 "heading|title|brand|h[1-6]" src tests | grep -E "outline|toHaveScreenshot|toMatchSnapshot"`: a test that waits for the ring to
  know that a heading has the focus asks for `toBeFocused()` instead; a snapshot of a generated brand is written again.
- Check: the primary button, a link, a chosen filter and a selected row of a grey or pale brand in Dark, and a
  page whose heading takes the focus.

```json aurora-entry
{
  "changes": [
    {
      "components": ["styles"],
      "look": "changed",
      "was": "A heading that took the focus from a script drew the ring of a control.",
      "now": "It draws none; forced colours keep the system's outline.",
      "keep": {
        "css": ":is(h1, h2, h3, h4, h5, h6)[tabindex=\"-1\"]:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }"
      },
      "design": ["type"]
    },
    {
      "components": ["styles", "entity-row", "status-pill", "timeline"],
      "look": "changed",
      "was": "The edge of a selected card row and the `brand` dot hardly showed in a pale brand in Light, and in a near-black one in Dark.",
      "now": "They are mixed from a step of the brand's ramp that shows. The default brand looks as before.",
      "keep": {
        "none": "defect",
        "why": "The edge is the sign of a selected row, and the dot the mark of its tone."
      },
      "design": ["lists"]
    },
    {
      "components": ["tokens", "button", "bottom-nav"],
      "look": "changed",
      "was": "In a brand whose button is pale and without a hue in Dark, the button and a chosen pill cast a white haze.",
      "now": "They cast a shadow.",
      "keep": {
        "manual": "Keep the brand's generated stylesheet as it is. For a brand built while the app runs, write its old `--au-button-primary-elev`, `--au-button-primary-elev-hover` and `--au-glow-brand`, for Dark only. With `applyBrand` set them on the same element after the call; with `brandStyleTag` write them after the brand's own rules: once under `[data-aurora-brand=\"<id>\"]:where(.dark, [data-aurora-mode=\"dark\"])` and once under `[data-aurora-brand=\"<id>\"]:where([data-aurora-mode=\"system\"])` inside `@media (prefers-color-scheme: dark)`."
      },
      "design": ["buttons", "elevation"]
    },
    {
      "components": ["empty-state"],
      "look": "changed",
      "was": "In a brand with hardly any hue the icon tile (`character=\"tile\"`) cast a white haze in Dark.",
      "now": "It casts a shadow, a little darker than before in a brand with little hue too, in both modes.",
      "keep": {
        "css": "[data-slot=\"empty-state\"][data-character=\"tile\"] [data-slot=\"empty-state-icon\"] { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--primary) 14%, transparent), 0 6px 18px -10px color-mix(in oklab, var(--primary) 45%, transparent); }"
      },
      "story": "components-feedback-emptystate--characters",
      "design": ["elevation"]
    },
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In a generated brand with little hue, links were as pale as muted text, and in Dark the gradients of a brand too dark for the card, near-black or a deep hue, did not show.",
      "now": "The less hue, the nearer links are to the strongest ink; the brand tint is a touch stronger in Light, and the ground of a chosen thing can move by a shade. In Dark those gradients are steps of the brand's ramp.",
      "keep": {
        "manual": "Keep the brand's generated stylesheet as it is. For a brand built while the app runs, write its old `--au-primary-text`, `--au-primary-tint-source`, `--au-selected-tint-source`, `--au-gradient-brand` and `--au-gradient-brand-soft`, each colour that differs by mode with `light-dark()`: with `applyBrand` on the same element after the call, with `brandStyleTag` in a rule for the same `data-aurora-brand` after it. For mails and PDFs pass the old colours instead of `brand.mail` and `brand.pdf`."
      },
      "design": ["colour"]
    },
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "The shipped `neutral` brand was made from the mid grey `#737373`.",
      "now": "It is made from `#262626`: near-black buttons, pills, links and focus ring in Light, near-white ones in Dark.",
      "keep": {
        "manual": "Before the upgrade copy `@aurora/tokens/brands/neutral.css` into the app, and import the copy instead of the shipped file. After it, take the file from the release you had."
      },
      "design": ["colour"]
    }
  ],
  "regenerate": ["brand-css"]
}
```
