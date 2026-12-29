# A dark or branded part of a page: dialogs, toasts, switches and fields take its colours

- In a part of the page with its own mode or brand (a dark panel on a light page, say) some components took a colour, a corner or a shadow from the
  page instead of from that part. They take the part's now: the handle of a dialog and a sheet; the
  ground of a quiet button that fills the footer of a dialog, a sheet or a popover; the toast's ground, edge and text; the edge of an invalid radio and
  switch; the shadow of the switch's thumb; the corner of the gate lines, of `ErrorSummaryEcho` and of a hovered row; the typeface of an identifier
  (`text-id`). In a part with `data-aurora-brand` and no `data-theme`, also the track of a segmented control and of framed tabs, the marks of an invalid
  and a read-only field, the caret, the colour of the browser's own controls and the scrollbar.
- Where `<html>` carries the brand and the mode, and no part inside names its own, nothing changes, unless the app sets one of the names below itself.
  Where the brand stands further in (on `<body>` or on `AuroraRoot`), these had no colour or the wrong mode's; they have the brand's now.
- A dialog or a sheet opened from such a part does not stand in it: it is mounted on `body` and wears the page's colours, before and after
  this change. To give it the part's, put `portal={() => part}` on an `AuroraRoot` around the part's content, where `part` is the part's own element
  (`bind:this={part}`), or `portal={null}` on that one `Dialog.Content` or `Sheet.Content`. A toast wears the colours of the place its `Toaster` stands in.
- An app that changed one of these by setting a Tailwind name in its own CSS (`--color-popover: …`) sets the token instead (`--au-surface-overlay`).
  A typeface of the app's own is set as `--au-font-sans`; `--font-sans` follows it, and set alone it no longer reaches identifiers.
  Its own `--segment-track`, `--segment-track-edge`, `--field-invalid-icon`, `--field-readonly-icon`, `accent-color`, `caret-color` or `scrollbar-color`
  on `:root` belongs on `:root, [data-aurora-brand]`.
- Find: `grep -rnE "(^|[^[:alnum:]_(-])--(color-(popover|popover-foreground|border|ink-[0-9]+|severity-critical-accent)|shadow-elev-1|radius-lg|font-sans|segment-track(-edge)?|field-(invalid|readonly)-icon)[\"']?[[:space:]]*[:=,]|(accent|caret|scrollbar)-color[[:space:]]*:" src`.
- Decide/Do: move a value found there to the `--au-*` token the name points to in `@aurora/tokens/tailwind.css`.
- Check: in a dark part of a light page, an invalid radio nobody has chosen and an invalid switch that is off have the dark part's red as their edge
  (`var(--au-critical-mark)`, read inside the part). A toast is dark if its `Toaster` stands in the part. A dialog is dark only with `portal` set as
  above; without it, it is light, and that is right.
  With the brand on `AuroraRoot` and none on `<html>`, a segmented control in Light has its grey well and a hairline round it.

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
