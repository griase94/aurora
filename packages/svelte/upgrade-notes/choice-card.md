# One look for a card you choose from: OptionGrid takes RadioGroup's

- `OptionGrid` and `RadioGroup layout="cards"` draw the same card. The new default is `dot`: a filled mark
  with a light core, a 2 px edge round the chosen card, a label of 15 px. An `OptionGrid` had an open ring
  with a dot, a 1 px edge and 13 px; its cards are at least 56 px high now, 44 before.
- In a `RadioGroup` with cards the mark stands in the middle of the card's whole content. It stood on the
  first line of the label. In a group that mixes cards of one line with cards that have a description, the
  latter are 10 px lower, and first lines side by side no longer share one height. A list keeps its mark on
  the first line.
- Decide: `variant="ring"` on an `OptionGrid` is its look from before. `choiceCardVariant="ring"` on
  `AuroraRoot` (or in `provideAurora`) sets it for the whole app, and then for RadioGroup's cards too. Two things differ
  from before, in Light and in Dark: its open mark has the colour of the chosen card's edge, as the old one was too faint
  on the tint in Dark, and the chosen label has the full ink.
  Find: `grep -rnE "<OptionGrid|<RadioGroup" src tests`.
- Do: an own rule on an OptionGrid's circle reaches the filled one as well: a rule that gives
  `[data-slot="option-radio"]` a ground must leave out the chosen one (`:not(:checked + *)`), or its light
  core stands on a light ground. An app that gave the circle its old ground in Dark has such a rule. The core is drawn by the circle itself; `[data-slot="option-dot"]` is gone.
  Find: `grep -rnE "option-(radio|dot)" src tests`.
- `indicator="ring"` (from `studio-looks`) on a `RadioGroup` with cards does nothing any more: `variant="ring"`
  is that look. In a list it still draws the ring, whose chosen edge is 1.5 px now, not 2.
  Find: `grep -rnE "indicator=.{0,2}ring" src`.
- `--au-radio-on` and `--au-radio-size` set for the whole app now reach an `OptionGrid` too: its chosen colour and
  the size of its circle. Set them on `[data-slot="radio-group"]` to leave it out.
  Find: `grep -rnE -- "--au-radio-(on|size)" src`.
- A card in a disabled fieldset shows no hover and no hand any more, and no card or circle keeps its hover after a tap.
- A long word breaks inside an OptionGrid's card instead of running out of it. In the cards of both components it breaks
  at a syllable, with a hyphen, where the page has a language; `RadioGroup`'s cards broke it anywhere. A list does as before.
- Names, values, `onselect`, `onValueChange`, test ids and the keyboard are as before.
- Check: a form with an OptionGrid at 390 px, and a dialog that holds one: it needs up to 12 px more per
  option.

```json aurora-entry
{
  "changes": [
    {
      "components": ["option-grid"],
      "look": "changed",
      "was": "The chosen option had an open ring with a dot and a 1px edge, the label was 13px, and an option was at least 44px high.",
      "now": "It has a filled mark with a light core and a 2px edge, the label is 15px, and an option is at least 56px high. With `variant=\"ring\"` it looks as before but for two things, in Light too: the open mark takes the colour of the chosen edge (`--au-selected-edge`, was `--au-selected`), and the chosen label is ink-900 (was ink-700).",
      "why": "OptionGrid and RadioGroup's cards do the same job and looked different in one form.",
      "keep": {
        "prop": {
          "component": "OptionGrid",
          "name": "variant",
          "value": "ring"
        }
      },
      "story": "components-choice-optiongrid--looks",
      "design": ["fields", "forms", "edges"]
    },
    {
      "components": ["radio-group"],
      "look": "changed",
      "was": "The mark of a card stood on the first line of its label.",
      "now": "It stands in the middle of the card's whole content, and a card with a description is no taller beside a card of one line than alone.",
      "why": "The mark belongs to the card, not to its first line.",
      "keep": {
        "css": [
          "[data-layout=\"cards\"] > [data-slot=\"radio-group-items\"] > [data-slot=\"radio-group-item\"] { align-items: flex-start; }",
          "[data-layout=\"cards\"] [data-slot=\"radio-group-item\"] > [data-slot=\"radio-group-indicator\"] { margin-block-start: max(0px, calc((1lh - var(--au-radio-size)) / 2)); }",
          "[data-layout=\"cards\"] [data-slot=\"radio-group-item\"] > [data-slot=\"radio-group-text\"] { margin-block-start: max(0px, calc((var(--au-radio-size) - 1lh) / 2)); }",
          "[data-layout=\"cards\"] > [data-slot=\"radio-group-items\"]:has([data-slot=\"radio-group-label\"]:only-child) > [data-slot=\"radio-group-item\"] { --_block: max(0.75rem, calc((var(--_card) - max(1lh, var(--au-radio-size))) / 2)); }"
        ]
      },
      "story": "components-choice-radiogroup--choice-cards",
      "design": ["fields", "forms"]
    },
    {
      "components": ["radio-group"],
      "look": "changed",
      "was": "A long word in a card (`layout=\"cards\"`) broke at any letter, without a hyphen.",
      "now": "It breaks at a syllable, with a hyphen, where the page has a language. A list is unchanged.",
      "why": "A word cut at any letter is hard to read.",
      "keep": {
        "css": "[data-layout=\"cards\"] [data-slot=\"radio-group-item\"] > [data-slot=\"radio-group-text\"] { hyphens: manual; }"
      },
      "story": "components-choice-radiogroup--choice-cards",
      "design": ["fields", "type"]
    },
    {
      "components": ["_shared", "aurora-root"],
      "look": "same",
      "why": "The context carries the app's look of these cards; nothing is drawn there."
    }
  ],
  "do": [
    {
      "find": "option-(radio|dot)\\b",
      "what": "Let a ground set on [data-slot=option-radio] leave out the chosen one (add :not(:checked + *)), or its light core cannot be seen; [data-slot=option-dot] is gone."
    }
  ]
}
```
