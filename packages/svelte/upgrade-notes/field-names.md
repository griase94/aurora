# The field family shares one set of prop names

- `AmountField` and `SignCaption` say which way the money goes with `direction`: `out`, `in` or
  `gift`, and on `AmountField` also `neutral`. `signCaptionText` takes the same words. `type` and
  the old words keep working and are deprecated.
- An `AmountField` that names no direction is `neutral` now: the figure in ink, without an accent
  and without the sentence about the sign. Before, it was an expense.
- Find: `grep -rnE "<(AmountField|SignCaption)" src`.
- Do: run `pnpm exec aurora-codemods --rule amount-direction --write src`. It renames the words and
  gives an `AmountField` without a `type` the `direction="out"` it had. It lists what it leaves
  to you: each `type={…}`, each spread, a tag in a string or one it cannot read, and a component
  that does not come from the library's entry. Map the value to the new words there. A `type`
  that can be `undefined` was an expense then and is neutral now: map it to `out`.
- Decide: an amount that was an expense only by default (a price, a budget) looks better without
  a direction.
- A message pack of your own for the sign caption gets `direction` beside `type` in
  `caption({ direction, type, sign })`; `type` is deprecated.
- A direct call of a shipped pack's caption needs `direction` now:
  `signCaptionMessagesDe.caption({ direction: "out", type: "ausgabe", sign: "minus" })`. With `type`
  alone the kind is missing from the sentence. Find: `grep -rn "\.caption(" src`.
- `GateLine` reports a choice through `onValueChange`, as every other control. `onChange` still
  fires and is deprecated. Find: `grep -rn -A12 "<GateLine" src | grep onChange`.
- `Select` and `Combobox` take the `size` and `width` that `Input` has; without them they look as
  before. The native `size` of a `<select>`, a number of rows, no longer reaches the element.
  Find: `grep -rnE "<Select[^>]* size=" src`, which sees one line only: `grep -rn -A12 "<Select" src`
  shows the tags that span lines. Do: use a RadioGroup or a Combobox for a list that stays open.
- `SelectProps` has no native `size` (rows, a number) any more. A typed wrapper that spreads
  `HTMLSelectAttributes` into `Select` needs `Omit<HTMLSelectAttributes, "size">`.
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
        },
        "manual": "Where type={…} can be undefined, or a spread (<AmountField {...rest} />) may carry no type or an undefined one, pass direction=\"out\" for that case: it was an expense and is neutral now."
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
    }
  ],
  "codemods": ["amount-direction"]
}
```
