# A dialog that opens by itself on a phone draws no ring around its title

- A Dialog or Sheet that opens under a finger without a tap puts the first focus on its title, so
  the keyboard stays down. The title no longer draws a focus ring: it is no control. Forced
  colours keep their outline.
- A form that pins a footer of its own in a Dialog or Sheet without one no longer covers the
  surface's bottom edge.
- Check: nothing to change; screenshot tests of such a form move by nothing but that 1px line.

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
      "now": "It ends above the edge; the content keeps its place.",
      "keep": {
        "none": "defect",
        "why": "The form's footer hid the surface's own edge."
      },
      "design": ["overlays", "edges"]
    }
  ]
}
```
