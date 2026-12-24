# A unit in an Input ends on the field's inset

- `Input` with a unit in `trailing` ("kg"): the unit stands 12 px from the edge, as the text does at the start and the
  icons of other fields at the end. It stood 4 px from it: the room a button takes back was taken from a plain word too.
- A button or a link in `trailing` stands where it did.
- Check: fields with a unit, and a glyph of your own in `trailing` that is no button.

```json aurora-entry
{
  "changes": [
    {
      "components": ["input"],
      "look": "changed",
      "was": "A unit after the text of an Input stood 4 px from the edge.",
      "now": "It stands on the field's inset, 12 px from the edge.",
      "keep": {
        "none": "defect",
        "why": "The word nearly touched the edge, and the two ends of one field had different insets."
      },
      "design": ["fields"]
    }
  ]
}
```
