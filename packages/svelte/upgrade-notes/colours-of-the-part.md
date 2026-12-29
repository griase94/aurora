# A dark or branded part of a page: dialogs, toasts, switches and fields take its colours

- In a part of the page with its own mode or brand (a dark panel on a light page, say) some components took a colour, a corner or a shadow from the
  page instead of from that part. They take the part's now: the handle of a dialog and a sheet; the
  ground of a quiet button that fills the footer of a dialog, a sheet or a popover; the toast's ground, edge and text; the edge of an invalid radio and
  switch; the shadow of the switch's thumb; the corner of the gate lines, of `ErrorSummaryEcho` and of a hovered row; the typeface of an identifier
  (`text-id`). In a part with `data-aurora-brand` and no `data-theme`, also the track of a segmented control and of framed tabs, the marks of an invalid
  and a read-only field, the caret, the colour of the browser's own controls and the scrollbar.
- Where `<html>` carries the brand and the mode, and no part inside names its own, nothing changes. Where the brand stands further in (on `<body>` or on
  `AuroraRoot`), these had no colour or the wrong mode's; they have the brand's now.
- An app that changed one of these by setting a Tailwind name in its own CSS (`--color-popover: …`) sets the token instead (`--au-surface-overlay`).
  Its own `--segment-track`, `--segment-track-edge`, `accent-color` or `scrollbar-color` on `:root` belongs on `:root, [data-aurora-brand]`.
- Find: `grep -rnE "(^|[^[:alnum:]_(-])--(color-(popover|popover-foreground|border|ink-[0-9]+|severity-critical-accent)|shadow-elev-1|radius-lg|font-sans|segment-track(-edge)?)[\"']?[[:space:]]*[:=,]" src`.
- Decide/Do: move a value found there to the `--au-*` token the name points to in `@aurora/tokens/tailwind.css`.
- Check: a dark part of a light page with an open dialog, a toast and an invalid switch; with the brand on `AuroraRoot`, a segmented control.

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
        "segmented-control",
        "sheet",
        "sonner",
        "styles",
        "switch",
        "tabs",
        "toast"
      ],
      "look": "changed",
      "was": "In a part of the page with its own mode or brand, or with the brand on AuroraRoot, a colour, corner, shadow or typeface came from the page.",
      "now": "It comes from that part. A page with its brand and its mode on the html element, and no other inside, looks as before.",
      "keep": {
        "none": "defect",
        "why": "A dark part of a light page mixed both: a toast on white in a dark part."
      },
      "design": ["colour", "overlays", "status"]
    }
  ]
}
```
