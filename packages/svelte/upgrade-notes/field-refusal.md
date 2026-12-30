# A Field says why a key was refused

- `Field.Root` now shows the reason a control inside gives: a key or a paste that `refusal`
  keeps out, a number `NumberField` changes to the nearest allowed one. It stands where the
  description does, until the next edit or for three seconds, and the field stays valid. Before,
  only a `FieldGroup` showed it; in a `Field.Root` it was spoken and not seen.
- Find: `grep -rn "fieldrefuse" src`. Do: drop a listener that draws the reason itself around a
  `Field.Root`, or it stands there twice.
- Check: a `Field.Root` without a description. While the reason shows it can grow by up to one
  line: outside a form, in a form at a pitch under 2rem, and as a form's last field. A
  description of one line keeps the room.
- `FieldGroup` now shows the reason for a text that arrives at once (a password manager) too, and
  leaves it to a `Field.Root` inside the group.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "field", "field-group"],
      "look": "same",
      "why": "At rest nothing changed. For a moment after a refused key a Field.Root shows the line a FieldGroup already showed, in the same style."
    }
  ],
  "do": [
    {
      "find": "\\b(?:on)?fieldrefuse\\b",
      "what": "Drop the listener where it draws the reason around a Field.Root: the field shows it itself now."
    }
  ]
}
```
