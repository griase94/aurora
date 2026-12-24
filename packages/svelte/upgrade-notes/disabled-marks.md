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
        "css": [
          "@media (forced-colors: none) { [data-slot=\"radio-group-item\"][data-disabled][data-state=\"unchecked\"] > [data-slot=\"radio-group-indicator\"] { border-color: var(--au-edge-hairline); } }",
          "@media (forced-colors: none) { [data-slot=\"checkbox\"][data-disabled] [data-slot=\"checkbox-box\"][data-state=\"unchecked\"] { border-color: var(--au-edge-hairline); } }"
        ]
      },
      "design": ["fields", "edges"]
    }
  ]
}
```
