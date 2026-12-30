# The smart fields take `width`

- `DateField`, `MoneyField`, `EmailField`, `IbanField`, `PostcodeCity` and `SmartField` take
  `width` (`xs`, `sm`, `md`, `lg`, `full`), as `Input` does. Only the frame narrows; the label,
  the hint and the messages keep the column. Without `width` and without `--au-field-width`
  around them nothing changes.
- An app that already sets `--au-field-width` on an ancestor saw these frames narrow before. Two
  of them now read it differently, and two follow it better:
  - An IBAN keeps at least the width of 22 characters in groups (about 19 to 20rem), unless its
    column is narrower. It was cut to any smaller width before.
  - `PostcodeCity` reads it as the width of the pair: the postcode keeps its digits' width and the
    town takes the rest, at least 9rem. Before, the town alone could be that wide, so the row ended
    further out.
  - A suggestion under an `EmailField` uses the whole column and no longer shortens the address to
    the frame, and the live sum of a hero `MoneyField` starts with the frame.
  - Find: `grep -rn "au-field-width" src`.
  - Do: nothing for most forms. Where a town has to keep its width, raise the knob on that
    `PostcodeCity` by 8.125rem.
- A named `width`, on `Input`, `Textarea`, `NumberField` and `Field.Root` too, is now for a wide
  screen. Under 768 px every field fills its column, an `xs` one too. From there on the name caps
  a field only where its column is at least a quarter wider (for `md`, 20rem: from 25rem on); in a
  narrower one the field ends with its neighbours, where it used to end up to 80 px short.
  - Keep an exact width there: `style="--au-field-width: 20rem"` in place of `width="md"`. That is
    also right where the width around the field comes from its content: an `auto` grid track grows
    to the field's natural width, and in a wrapping flex row the field takes the whole row before
    it lets a button stand beside it.
- A `NumberField` without a `width` was as wide as its digits on every screen. It now fills the
  column, or takes the width the field or the form names, when it stands directly in a `Field.Root`
  or a `FieldGroup`, as every other field does.
  Alone, in a wrapper beside a button, or with a width class of the app, it keeps that width.
  - Find: `grep -rn "<NumberField" src`.
  - Keep a short one: `width="sm"` for one that is short from 768 px on. Beside a neighbour that takes
    the rest of the row, a width class on it, `class="w-24"`.
- A `div` with a `max-width` around one of these fields can go: name the width on the field, and its
  messages get the column back. A `class` with a width of its own on `IbanField` still wins.
- Check: a form with an IBAN and an address at 390 and 1440 px, once with an error in it.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "_shared",
        "field",
        "input",
        "number-field",
        "styles",
        "textarea"
      ],
      "look": "changed",
      "was": "A field with a named width kept it on a phone and in a column hardly wider, and ended short of its neighbours.",
      "now": "Under 768px it fills its column, and from there on the name caps it only where the column is at least a quarter wider.",
      "why": "Fields under each other start and end on one line.",
      "keep": {
        "manual": "Where the exact width matters, write it on the field: style=\"--au-field-width: 20rem\" in place of width=\"md\".",
        "find": "(?<![\\w-])width(?<!<[a-z][\\w-]*\\s[^<>]{0,400}width)\\s*=\\s*(?:[\"'`](?!\\d)|\\{(?!\\s*[\"'`]?\\d+(?:px|%)?[\"'`]?\\s*\\})|(?:xs|sm|md|lg)\\b)|[{,]\\s*width\\s*[,}]|(?<![\\w-])width[\"']?\\s*:\\s*(?![\"'`]?\\d|(?:auto|number|string|inherit|initial|unset|min|max|fit|clamp|calc|var|env|theme|attr|stretch|revert)\\b)[\\w$\"'`(]"
      },
      "design": ["forms", "fields"]
    },
    {
      "components": ["number-field"],
      "look": "changed",
      "was": "A NumberField without a width was as wide as its digits.",
      "now": "It fills the column when it stands directly in a Field.Root or a FieldGroup.",
      "why": "Every control of a stacked form ends on the same line.",
      "keep": {
        "css": ":is([data-slot=\"field\"], [data-slot=\"field-group\"]) > [data-slot=\"number-field\"]:not(#_) { --_number-fill: 0px; }"
      },
      "design": ["forms", "fields"]
    },
    {
      "components": ["iban-field"],
      "look": "changed",
      "was": "Under a narrow --au-field-width an IbanField cut its number.",
      "now": "It keeps the width of an IBAN of 22 characters where its column has it.",
      "keep": {
        "none": "defect",
        "why": "A cut account number cannot be checked."
      },
      "design": ["fields"]
    },
    {
      "components": ["postcode-city"],
      "look": "changed",
      "was": "Under a --au-field-width the town alone of a PostcodeCity was that wide.",
      "now": "The postcode and the town together are.",
      "keep": {
        "manual": "Raise --au-field-width by 8.125rem on that PostcodeCity.",
        "find": "--au-field-width"
      },
      "design": ["fields"]
    },
    {
      "components": ["date-field", "email-field", "money-field", "smart-field"],
      "look": "same",
      "why": "They take a width now and look as before without one. The suggestion under an EmailField and the live sum of a MoneyField follow a --au-field-width around them."
    }
  ]
}
```
