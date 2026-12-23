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
- A `NumberField` without a `width` was as wide as its digits on every screen. Under 768 px it now
  fills the column when it stands directly in a `Field.Root` or a `FieldGroup`. Alone, in a
  wrapper beside a button, or with a width class of the app, it keeps that width.
  - Find: `grep -rn "<NumberField" src`.
  - Keep a short one: a width class on it, `class="w-24"`.
- A `div` with a `max-width` around one of these fields can go: name the width on the field, and its
  messages get the column back. A `class` with a width of its own on `IbanField` still wins.
- Check: a form with an IBAN and an address at 390 and 1440 px, once with an error in it.
