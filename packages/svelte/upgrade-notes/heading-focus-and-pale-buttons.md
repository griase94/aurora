# A heading in focus draws no ring, and pale brands lose their white glow in Dark

- A heading with `tabindex="-1"` that a script focuses, after a route change or when a list was
  cleared, drew the focus ring of a control. It draws none now. In forced colours the system's outline
  stays, and a heading that carries `focus-ring` itself keeps its ring.
- In a brand made with `createBrand` whose button is pale and has hardly any hue in Dark (from black,
  a near-black, white, a pale sand), the button cast that pale colour: a white haze. It casts a
  shadow now. The same goes for the glow under a chosen pill, where the brand's own colour is that pale. A
  brand with a hue keeps its glow, a yellow one too.
- The edge and wash of a selected card row, and the dot of the tone `brand`, are mixed from the brand's colour where it
  shows, and from a step of its ramp where it would not: a near-black brand's selected row had
  hardly an edge in Dark. With the default brand nothing changes. For a brand made from pure black that step is new.
- Links and brand text (`--au-primary-text`) of a generated brand whose ink has hardly any hue, such as a grey, slate or
  sage, were as pale as muted text. They are near the strongest ink now, with what hue the brand has; the focus ring follows.
- In Dark the brand's gradients (`--au-gradient-brand`, `--au-gradient-brand-soft`: the tile of a sheet, the circle of an
  empty state) lift a colour that would not show on the card.
- The shipped `neutral` brand is made from `#262626` instead of `#737373`: buttons and chosen pills are
  near-black in Light and near-white in Dark, links and the focus ring too. All of them were a mid
  grey.
- Find: `grep -rnE -A6 "<h[1-6]" src | grep -E "tabindex=.?.?-1"` and `grep -rniE "(heading|title)[a-z]*\??\.focus\(" src`
  for headings a script focuses, in wrappers of your own too; `grep -rlE "createBrand|brandStyleTag|applyBrand|data-aurora-brand" src scripts`
  for brands; `grep -rnE "brand-vivid|glow-brand|primary-text|gradient-brand" src` for markup of your own that reads the colours that move.
- Do: take out an `outline-none` an app put on such a heading, or leave it. Write the stylesheet of a brand again with `createBrand`; until then its shadows and links stay as they
  were. A brand an app builds while it runs (`brandStyleTag`, `applyBrand`) changes with the upgrade.
- Tests: `grep -rnE "outline|toHaveScreenshot|toMatchSnapshot" src tests | grep -iE "heading|title|brand|h[1-6]"`: a test that waits for the ring to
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
      "components": ["styles", "entity-row"],
      "look": "changed",
      "was": "In a near-black brand the edge of a selected card row hardly showed in Dark.",
      "now": "It is mixed from a step of the brand's ramp that shows. The default brand looks as before.",
      "keep": {
        "none": "defect",
        "why": "The edge is the sign of a selected row."
      },
      "design": ["lists"]
    },
    {
      "components": ["tokens", "button", "bottom-nav"],
      "look": "changed",
      "was": "In a brand whose button is pale and without a hue in Dark, the button and a chosen pill cast a white haze.",
      "now": "They cast a shadow.",
      "keep": {
        "manual": "Keep the brand's generated stylesheet as it is. For a brand built while the app runs, write its old `--au-button-primary-elev`, `--au-button-primary-elev-hover` and `--au-glow-brand` after the brand's own rules, for Dark only: once under `[data-aurora-brand=\"<id>\"]:where(.dark, [data-aurora-mode=\"dark\"])` and once under `[data-aurora-brand=\"<id>\"]:where([data-aurora-mode=\"system\"])` inside `@media (prefers-color-scheme: dark)`."
      },
      "design": ["buttons", "elevation"]
    },
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "In a generated brand with hardly any hue, links were as pale as muted text, and in Dark the soft ground of a near-black brand did not show.",
      "now": "Links are near the strongest ink, and in Dark that ground is a step of the brand's ramp.",
      "keep": {
        "manual": "Keep the brand's generated stylesheet as it is. For a brand built while the app runs, write its old `--au-primary-text`, `--au-gradient-brand` and `--au-gradient-brand-soft` in a rule for the same `data-aurora-brand` after it, each value with `light-dark()`."
      },
      "design": ["colour"]
    },
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "The shipped `neutral` brand was made from the mid grey `#737373`.",
      "now": "It is made from `#262626`: near-black buttons, pills, links and focus ring in Light, near-white ones in Dark.",
      "keep": {
        "manual": "Make the brand yourself with `createBrand({ id: \"neutral\", primary: \"#737373\", neutral: { chroma: 0 }, ground: \"flat\" })` and use its stylesheet instead of the shipped one."
      },
      "design": ["colour"]
    }
  ],
  "regenerate": ["brand-css"]
}
```
