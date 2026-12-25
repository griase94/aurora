# PageHeader: the icon can stand on the title's first line

- `leadingAlign="first-line"` on a `PageHeader` keeps its `leading` part (an icon, an avatar) on the title's first
  line, however many lines the title has and whatever stands under it. The default, `center`, is as before: in the
  middle of the title and a pill that moved under it, at the top beside a description or facts.
- `--au-page-header-pill-gap` sets the room between a title and a pill that moved under it. It is 4 px as before.
- Find: `grep -rn "<PageHeader" src`, the ones with a `leading` part and titles longer than a phone's line.
- Decide: where an icon beside a long title looks lost in the middle, set `first-line`; for the whole app, set it in
  the one place that wraps `PageHeader`.
- Check: such a page at 390 px.

```json aurora-entry
{
  "changes": [
    {
      "components": ["page-header"],
      "look": "same",
      "why": "Two new choices, a prop and a custom property; their defaults are the look as it was."
    }
  ]
}
```
