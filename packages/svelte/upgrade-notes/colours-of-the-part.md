# A dark or branded part of a page: dialogs, toasts, switches and fields take its colours

- In a part of the page with its own mode or brand (a dark panel on a light page, say) some components took a colour, a corner or a shadow from the
  page instead of from that part. They take the part's now: the handle of a dialog and a sheet; the
  ground of a quiet button that fills the footer of a dialog, a sheet or a popover; the toast's ground, edge and text; the edge of an invalid radio and
  switch; the shadow of the switch's thumb; the corner of the gate lines, of `ErrorSummaryEcho` and of a hovered row; the typeface of an identifier
  (`text-id`). In a part marked with `data-aurora-brand` alone, also the track of a segmented control, the marks of an invalid and a read-only field and
  the caret.
- Where the whole page has one mode and one brand, nothing changes.
- An app that changed one of these by setting a Tailwind name in its own CSS (`--color-popover: …`) sets the token instead (`--au-surface-overlay`).
- Find: `grep -rnE "(^|[^[:alnum:]_(-])--(color-(popover|popover-foreground|border|ink-[0-9]+|severity-critical-accent)|shadow-elev-1|radius-lg|font-sans)[[:space:]]*[:=]" src`.
- Decide/Do: move a value found there to the `--au-*` token the name points to in `@aurora/tokens/tailwind.css`.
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
      "was": "In a part of the page with its own mode or brand, a colour, corner, shadow or typeface came from the page.",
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
