# Critical and success buttons are raised like the primary

- A filled critical or success Button has a light edge above and a drop below now, in its own red or green, as the primary has. A
  secondary Button keeps its contact shadow, and the primary, the tinted, ghost and link looks do not change. A disabled or gated button has no depth, as before.
- Find: `grep -rnE "[\"'](critical|success|danger|safe)[\"']|buttonVariants|ConfirmDialog|FLAT_PRIMARY|data-aurora-depth" src tests`. The
  quoted value finds a tag, a condition, a map and a test alike; a wrapper that passes `{tone}` on is found where it is used. A status mark or a
  notice with such a tone does not change. Of the Buttons only the filled ones look different: `variant` left out or `primary`, with `tone="critical"` or `"success"`, and the old
  names `critical`, `danger`, `success` and `safe`. So do an IconButton, the confirm button of a ConfirmDialog that deletes or
  approves, and every element that wears `buttonVariants` with one of these looks.
- Decide: `data-aurora-depth="flat"` on the root (`<html>` or `<body>`, so that overlays get it too) takes the depth from every button but the
  primary, from the secondary one as well. To keep exactly the look of before, use the rule below: it leaves the secondary Button its shadow.
- An app that sets `data-aurora-depth` itself sees no change where it did, with one exception: an outermost `custom` scope that leaves out `--au-depth-commit`
  had `0%` and has `100%` now, so set it there. `soft` and `plastic` are deprecated and work until a cleanup release. Write
  `raised` or `flat` for them, or keep their look with `data-aurora-depth="custom"`: `soft` is `--au-depth-commit: 0%`,
  `--au-depth-contact: 100%` and `--au-depth-key: 0%`, `plastic` is all three at `100%`.
- A brand with a flat primary (`FLAT_PRIMARY`) needs `data-aurora-depth="flat"` beside it: without it a red or green button stands raised beside a
  flat primary now.
- Check: a dialog that asks before it deletes and an approval, in Light and Dark, at rest, under a pointer and held.

```json aurora-entry
{
  "changes": [
    {
      "components": ["tokens", "button", "icon-button", "confirm-dialog"],
      "look": "changed",
      "was": "A filled critical or success button was flat.",
      "now": "It is raised like the primary, with a light edge and a drop in its own colour.",
      "keep": {
        "css": ":where(:root, [data-aurora-brand], [data-theme]):where(:not([data-aurora-depth], [data-aurora-depth] *)), :where([data-aurora-depth=\"custom\"]:not([data-aurora-depth] *)) { --au-depth-commit: 0%; }"
      },
      "story": "foundations-theming-and-brands--depth-side-by-side",
      "design": ["buttons", "elevation"]
    }
  ]
}
```
