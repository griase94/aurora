# The sentence about a changed number stays

- A number that `NumberField` changes, or a text it cannot read, is explained in the line of its
  `Field.Root` or `FieldGroup` until the next edit, a new value or a reset. It was gone after three
  seconds. The reason for a refused key still goes after three seconds.
  A sentence is about one control: an edit of another one in the same group leaves it.
- A number that `commitBehavior="validate"` marks is explained until then as well; a new value from
  outside left the sentence standing.
- A listener of your own for `fieldrefuse`: `detail.stays` says that the reason has no end of its
  own, and `fieldrefuse-over`, sent to the Field or FieldGroup, takes it back.
  Find: `grep -rn "fieldrefuse" src`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "field", "field-group", "number-field"],
      "look": "same",
      "why": "The same sentence in the same place; it stands longer."
    }
  ]
}
```
