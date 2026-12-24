# A disabled radio or checkbox keeps a visible edge

- The empty circle of a disabled `RadioGroup` option and the empty box of a disabled `Checkbox` have an edge at 60 % of
  the resting one. The edge was a hairline: on the grey card of `layout="cards"` the circle could not be seen, and the
  card read as a note.
- Check: a group of cards with an option that is not available, in Light and in Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["checkbox", "radio-group"],
      "look": "changed",
      "was": "The empty box or circle of a disabled option had a hairline edge, not to be seen on a grey card.",
      "now": "Its edge is 60 % of the resting one.",
      "keep": {
        "none": "defect",
        "why": "On the grey card of a disabled option the circle could not be seen."
      },
      "design": ["fields", "edges"]
    }
  ]
}
```
