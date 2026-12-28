# A part of the page with its own mode or brand keeps its colours in every component

- In a part of the page with its own mode or brand (a dark panel on a light page, say) a few components took one colour, corner or shadow from the page
  instead: the handle of a dialog and a sheet, the hover of their quiet footer button, the toast's ground, edge and text, the edge of an invalid radio
  and switch, the switch's thumb shadow, the corner of the gate lines, of the error summary's echo and of a hovered row, and the typeface of an
  identifier (`text-id`). They take that part's now. Where the whole page has one mode and one brand, nothing changes.
- An app that changed one of these by setting a Tailwind name in its own CSS (`--color-popover: …`) sets the token instead (`--au-surface-overlay`).
- Find: `grep -rnE "^\s*--(color-(popover|popover-foreground|border|ink-[0-9]+|severity-critical-accent)|shadow-elev-1|radius-lg|font-sans)\s*:" src`.
- Decide/Do: move a value found there to the `--au-*` token the name points to in `@griase94/aurora-tokens/tailwind.css`.
- Check: a dark part of a light page with an open dialog, a toast and an invalid switch.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "dialog",
        "field-messages",
        "gate-line",
        "overlay",
        "radio-group",
        "sheet",
        "sonner",
        "styles",
        "switch",
        "toast"
      ],
      "look": "changed",
      "was": "In a part of the page with its own mode or brand, one colour, corner, shadow or typeface came from the page.",
      "now": "It comes from that part. A page with one mode and one brand looks as before.",
      "keep": {
        "none": "defect",
        "why": "A dark part of a light page mixed both: a toast on white in a dark part."
      },
      "design": ["colour", "overlays", "status"]
    }
  ]
}
```
