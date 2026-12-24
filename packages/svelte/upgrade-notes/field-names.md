# The field family shares one set of prop names

- `AmountField` and `SignCaption` say which way the money goes with `direction`: `out`, `in` or
  `gift`, and on `AmountField` also `neutral`. `signCaptionText` takes the same words. `type` and
  the old words keep working and are deprecated.
- An `AmountField` that names no direction is `neutral` now: the figure in ink, without an accent
  and without the sentence about the sign. Before, it was an expense.
- Find: `grep -rnE "<(AmountField|SignCaption)" src`.
- Do: run `pnpm exec aurora-codemods --rule amount-direction --write src`. It renames the words and
  gives an `AmountField` without a `type` the `direction="out"` it had. It lists each
  `type={…}` and each spread: map the value to the new words there. A `type` that can be
  `undefined` was an expense then and is neutral now.
- Decide: an amount that was an expense only by default (a price, a budget) looks better without
  a direction.
- A message pack of your own for the sign caption gets `direction` beside `type` in
  `caption({ direction, type, sign })`; `type` is deprecated.
- `GateLine` reports a choice through `onValueChange`, as every other control. `onChange` still
  fires and is deprecated. Find: `grep -rn -A12 "<GateLine" src | grep onChange`.
- `Select` and `Combobox` take the `size` and `width` that `Input` has; without them they look as
  before. The native `size` of a `<select>`, a number of rows, no longer reaches the element.
  Find: `grep -rnE "<Select[^>]* size=" src`. Do: use a RadioGroup or a Combobox for a list that
  stays open.
- `problemLook` of the smart fields says `warn` and `critical`; `amber` and `red` still work and
  are deprecated. `PROBLEM_LOOK` of `studio-looks` is `critical` now: compare with that word.
  Find: `grep -rnE "problemLook|PROBLEM_LOOK" src`.
- Check: a form with an amount going out, one coming in and one that is neither.

```json aurora-entry
{
  "changes": [
    {
      "components": ["hero-field"],
      "look": "changed",
      "was": "An AmountField without a type had the accent of an expense.",
      "now": "Without a direction its figure is ink; out, in and gift have the accents the old types had.",
      "why": "The default gave every amount the look of an expense.",
      "keep": {
        "prop": {
          "component": "AmountField",
          "name": "direction",
          "value": "out",
          "unless": ["type", "direction"]
        }
      },
      "design": ["fields"]
    },
    {
      "components": ["gate-line"],
      "look": "same",
      "why": "The callback has the name every control uses; nothing drawn changed."
    },
    {
      "components": ["select", "combobox"],
      "look": "same",
      "why": "size and width are new; the default size has the classes both had."
    },
    {
      "components": ["smart-field"],
      "look": "same",
      "why": "The looks of a problem have new names; the default is the red one it was."
    }
  ],
  "codemods": ["amount-direction"]
}
```
