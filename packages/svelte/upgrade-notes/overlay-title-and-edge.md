# The title of a dialog or sheet draws no focus ring

- Under a finger the title of a Dialog or Sheet takes the first focus, so the keyboard stays
  down. It no longer draws a ring where the surface opened without a tap, for example with the
  page: it is no control. Forced colours keep their outline.
- A form that pins a footer of its own in the `Body` of a centred Dialog or of a Sheet from the
  side, without a `Footer` there, no longer covers the surface's bottom edge.
- Check: nothing to change. In screenshot tests that pinned footer stands 1px higher.

```json aurora-entry
{
  "changes": [
    {
      "components": ["dialog", "sheet"],
      "look": "changed",
      "was": "A dialog or sheet that opened by itself on a phone drew a focus ring around its whole title row.",
      "now": "The title has the focus and no ring.",
      "keep": {
        "none": "defect",
        "why": "The title is no control, and the ring read as one."
      },
      "design": ["overlays"]
    },
    {
      "components": ["dialog", "sheet"],
      "look": "changed",
      "was": "A form's own pinned footer covered the 1px edge at the bottom of the surface.",
      "now": "It ends above the edge, 1px higher than before.",
      "keep": {
        "none": "defect",
        "why": "The form's footer hid the surface's own edge."
      },
      "design": ["overlays", "edges"]
    }
  ]
}
```
