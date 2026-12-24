# Fields go back with their form, and a disabled one posts nothing

- A form reset brings `MoneyField`, `AmountField`, `DateField` (both engines), `EmailField`, `IbanField`,
  `PostcodeCity` and `SmartField` back to the value they started with: the text, the bound value and what is
  posted. Until now the browser emptied the text and the bound value stayed, so an `AmountField` could post the
  old amount from an empty field. SvelteKit's `use:enhance` resets a form after a successful submit too.
  - Find: `grep -rnE "\.reset\(\)|type=.reset|use:enhance" src`.
  - Do: a workaround that cleared these values beside a reset can go. A value the page writes in its own `reset`
    listener stays. The value a field starts with is the one at load: an edit form that stays open after a save shows
    the value from before it again, and would save that next. Such a form passes `reset: false` to `update()`.
  - A reset is a change like another for `MoneyField oncents` and `AmountField onchange`: a form that saves in them
    saves once more. Find: `grep -rnE "oncents|<AmountField[^>]*onchange" src`.
- A disabled `AmountField`, a disabled `DateField engine="mask"`, and any field that checks its value inside a disabled
  `Fieldset` no longer post their value. A form that relied on it sends the value itself, or uses `readonly` where the
  field has it.
- The open list of a `Combobox` has the field's name (its label's text) where it had the placeholder's. A test that
  finds the search input by the placeholder's words as its name finds it by the label now. A search that finds
  nothing is announced.
- `Fieldset.Root required` is said after the legend ("required", key `required` of the `field` family). Nothing is drawn.
- A gap name of `FormGateLine` that is longer than its line wraps.
- A read-only `MoneyField` in a locale that writes the currency after the figure shows it ("12,50 €"); it showed "12,50".
- An `IbanField`, a `DateField size="pair"` and a horizontal `Field` keep a width in a parent as wide as its content.
  A `FieldGroup` in a grid or flex form gives way to its column (`min-width: 0`), as `Field.Root` does.
- A `Field.Root` beside a taller one in a grid row keeps its control under its label. The free height went between
  them, so two controls of a row stood at different heights and a `Select` lost its chevron from its middle. Remove an
  `items-start` that was there for this. Find: `grep -rnE "items-start" src | grep -i grid`.
  A `Field.Root` with a height of its own holds its content at the top too: `class="content-center"` centres it, and
  `class="grid-rows-[auto_1fr]"` lets the control fill the height.
- Check: a form that is submitted with `use:enhance` and stays open, once after a successful submit.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "combobox",
        "date-field",
        "field-messages",
        "fieldset",
        "field-group",
        "gate-line",
        "hero-field",
        "money-field",
        "postcode-city"
      ],
      "look": "same",
      "why": "They post, announce and go back with their form; a long gap name wraps where it ran out of its line, and a FieldGroup no longer widens the column it stands in."
    },
    {
      "components": ["date-field", "field", "iban-field"],
      "look": "changed",
      "was": "In a parent as wide as its content the field shrank to its padding.",
      "now": "It keeps the width its value needs.",
      "keep": {
        "none": "defect",
        "why": "The value could not be read."
      },
      "design": ["fields"]
    },
    {
      "components": ["field"],
      "look": "changed",
      "was": "Beside a taller field in a grid row a Field spread the free height between its label, control and line.",
      "now": "The free height stays below it, and the controls of a row stand on one line.",
      "keep": {
        "none": "defect",
        "why": "A control left its label, and a Select its chevron."
      },
      "design": ["fields", "layout"]
    },
    {
      "components": ["smart-field"],
      "look": "changed",
      "was": "A read-only MoneyField drew no currency where the locale writes it after the figure.",
      "now": "It stands after the figure, as in an editable one.",
      "keep": {
        "none": "defect",
        "why": "An amount without its currency is not an amount."
      },
      "design": ["fields"]
    }
  ],
  "regenerate": ["message-pack"]
}
```
