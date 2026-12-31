# A toast stands beside the page on a very wide window

- Where the window's corner is more than a toast's width (356 px) away from the page, a toast at
  an end corner now stands right beside the `PageShell` column instead. A centred page of 1200 px
  keeps the corner up to about 2600 px, a narrow form page up to about 2060 px. The stack also
  clears a docked `SelectionBar` by itself.
- A toast's text is in the app's own typeface; it was in the system font.
- In a toast of one line the title, the action and the close button are level, and the toast is
  about 8 px less tall. With a tone's panel the action stands beside a short text; it used to drop
  under it every time. Under a longer text it ends 12 px above the toast's edge, not 16.
- Find: `grep -rnE "<Toaster|--au-toast-inset" src`.
- Decide: `anchor="window"` on the Toaster keeps the corner at every width. Drop an
  `--au-toast-inset` that only made room for a SelectionBar.
- Check: raise a toast at 1440 and at 3440, and once with rows selected.

```json aurora-entry
{
  "changes": [
    {
      "components": ["toast"],
      "look": "changed",
      "was": "On a window much wider than the page the stack stood in the window's corner, far from the page.",
      "now": "Where that corner is more than a toast's width away, the stack stands right beside the page.",
      "keep": {
        "prop": {
          "component": "Toaster",
          "name": "anchor",
          "value": "window"
        }
      },
      "story": "components-feedback-toast--beside-the-page",
      "design": ["overlays", "layout"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "A toast lay on the buttons of a docked SelectionBar.",
      "now": "The stack stands above the bar.",
      "keep": {
        "none": "defect",
        "why": "The toast covered the bar's own actions."
      },
      "design": ["overlays"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "A toast's text was in the system font, whatever the app's typeface.",
      "now": "It is in the app's typeface.",
      "keep": {
        "none": "defect",
        "why": "The toast library's own font rule had never been taken back."
      },
      "design": ["overlays", "type"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "In a toast of one line with an action or an icon tile the close button sat a few pixels above the title.",
      "now": "Title, action and close button share the line, and the toast is about 8 px less tall.",
      "keep": {
        "none": "defect",
        "why": "The three parts of one line stood on two."
      },
      "design": ["overlays"]
    },
    {
      "components": ["toast"],
      "look": "changed",
      "was": "In a toast with a tone's panel the action always stood under the text.",
      "now": "It stands beside a text that leaves room for it, and under a longer one.",
      "keep": {
        "manual": "In CSS outside any layer: [data-sonner-toaster][data-face=\"panel\"] [data-sonner-toast][data-styled=\"true\"]:has(> [data-icon]) [data-content] { flex-basis: 13rem !important; }",
        "find": "<Toaster\\b(?![^>]{0,2000}\\sface=(?:\"(?:tint|quiet)\"|'(?:tint|quiet)'|\\{\\s*[\"'`](?:tint|quiet)[\"'`]\\s*\\}))|\\bToaster\\s+as\\b|\\.Toaster\\b|[=(:?]\\s*\\{?\\s*Toaster\\b"
      },
      "story": "components-feedback-toast--faces",
      "design": ["overlays"]
    }
  ]
}
```
