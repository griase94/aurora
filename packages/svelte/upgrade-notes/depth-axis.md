# Secondary buttons rest on a contact shadow; `data-aurora-depth` sets the depth of buttons

- A secondary Button rests on a faint contact shadow. Nothing else changes by default: the
  primary, critical and success Buttons look as before, and so do the tinted, ghost and link
  ones.
- Find: nothing to search for; it is every secondary Button, an IconButton with that look and
  every element that wears `buttonVariants` with it.
- Decide: `data-aurora-depth="flat"` on the root (`<html>` or `<body>`, so that overlays get
  it too) keeps the previous look. `soft` is the default. `raised` also lifts critical and
  success Buttons like the primary, in their own colour. `plastic` also makes secondary
  Buttons keys, with a top light, a face and an underside. Any part of a page can carry its
  own value.
- Check by eye: a form footer, a dialog with a cancel button and a toolbar, each in Light and
  Dark; with `raised` or `plastic`, a destructive confirm dialog too.

```json aurora-entry
{
  "changes": [
    {
      "components": ["button", "icon-button"],
      "look": "changed",
      "was": "A secondary button was an edge on the card's ground, with no shadow.",
      "now": "A secondary button rests on a faint contact shadow.",
      "keep": { "root": { "data-aurora-depth": "flat" } },
      "story": "foundations-theming-and-brands--depth-side-by-side",
      "design": ["buttons", "elevation"]
    },
    {
      "components": ["tokens", "styles"],
      "look": "same",
      "why": "New roles and knobs that only the Button reads; the class merger learned one conflict."
    }
  ]
}
```
