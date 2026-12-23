# A Field says why a key was refused

- `Field.Root` now shows the reason a control inside gives: a key or a paste that `refusal`
  keeps out, a number `NumberField` changes to the nearest allowed one. It stands where the
  description does, until the next edit or for three seconds, and the field stays valid. Before,
  only a `FieldGroup` showed it; in a `Field.Root` it was spoken and not seen.
- Find: `grep -rn "fieldrefuse" src`. Do: drop a listener that draws the reason itself around a
  `Field.Root`, or it stands there twice.
- Check: a `Field.Root` without a description that stands outside a form. It grows by one line
  while the reason shows; a short description keeps that room.
