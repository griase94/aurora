# Toggletip, Tooltip and OverlayScope keep their styles in every build

- These three import their own stylesheets now. Before, a build could leave the sheets out, and
  the info mark, its bubble and the tooltip showed without any surface.
- Find: `grep -rnE "(toggletip|tooltip|overlay)\.css" src`.
- Do: drop such an import if the app only had it to bring the styles back.
- Check: open one tooltip and one info mark in the built app, not only in the dev server.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "toggletip",
        "tooltip",
        "overlay"
      ],
      "look": "changed",
      "was": "In a build that left their stylesheets out, the info mark, its bubble and the tooltip had no surface.",
      "now": "They bring their stylesheets and always have one.",
      "keep": {
        "none": "defect",
        "why": "A bubble without a surface cannot be read on top of a page."
      },
      "design": [
        "overlays"
      ]
    }
  ]
}
```
