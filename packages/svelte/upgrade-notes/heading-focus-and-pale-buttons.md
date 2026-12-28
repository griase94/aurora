# A heading in focus draws no ring, and a pale button casts a shadow in Dark

- A heading with `tabindex="-1"` that a script focuses, after a route change or when a list was
  cleared, drew the focus ring of a control. It draws none now. In forced colours the system's outline
  stays, and a heading that carries `focus-ring` itself keeps its ring.
- Do: take out an `outline-none` an app put on such a heading, or leave it.
- In a brand made with `createBrand` from black, a near-black or a grey, the primary button is pale in
  Dark. It cast that pale colour as its glow, a white haze under the button. It casts a dark shadow
  now. A brand with a colour keeps its glow, a yellow one too.
- The shipped `neutral` brand is made from `#262626` instead of `#737373`: its buttons are near-black
  in Light and near-white in Dark, where both were a mid grey.
- Do: write the stylesheet of a grey brand again with `createBrand`; until then its shadow stays as it
  was.
- Check: the primary button of a grey brand in Dark, and a page whose heading takes the focus.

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
      "components": ["tokens", "button"],
      "look": "changed",
      "was": "In a brand made from a grey or a near-black, the primary button cast a white haze in Dark.",
      "now": "It casts a dark shadow.",
      "keep": {
        "manual": "Keep the brand's generated stylesheet as it is, or write its old `--au-button-primary-elev` and `--au-button-primary-elev-hover` into a rule for the same `data-aurora-brand` after it."
      },
      "design": ["buttons", "elevation"]
    },
    {
      "components": ["tokens"],
      "look": "changed",
      "was": "The shipped `neutral` brand was made from the mid grey `#737373`.",
      "now": "It is made from `#262626`: near-black buttons in Light, near-white ones in Dark.",
      "keep": {
        "manual": "Make the brand yourself with `createBrand({ id: \"neutral\", primary: \"#737373\", neutral: { chroma: 0 }, ground: \"flat\" })` and use its stylesheet instead of the shipped one."
      },
      "design": ["colour"]
    }
  ],
  "regenerate": ["brand-css"]
}
```
