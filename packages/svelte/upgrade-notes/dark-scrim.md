# Dialogs and sheets on Dark dim the page

- On Dark the page behind a dialog or a sheet is darker than at rest; it used to get lighter.
  The scrim is 55 % of `--au-scrim` in both themes. Light looks as before.
- Find: `grep -rnE "au-(overlay-)?scrim" src`.
- Do: an app that sets `--au-scrim` for the drawer now sees it behind dialogs too. To keep
  another colour there, set `--au-overlay-scrim`.
- An app that already sets `--au-overlay-scrim` for Dark needs a stronger colour, or its own
  `--au-overlay-scrim-filter`: the filter blurs and mutes the page, it no longer darkens it.
- `--au-overlay-scrim` has no value until an app sets one. App CSS that reads it needs a
  fallback, or reads `--au-scrim`.
- Check: open a dialog on Dark, on a phone and on a desktop. The page behind it steps back and
  stays recognisable.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "overlay"
      ],
      "look": "changed",
      "was": "On Dark the page behind a dialog or a sheet lay under a light grey veil.",
      "now": "The page is dimmed with 55% of the brand's scrim colour, on Light and on Dark.",
      "keep": {
        "css": [
          ":root { --au-overlay-scrim: color-mix(in oklab, var(--au-ink-1) 30%, transparent); }",
          ".dark, [data-aurora-mode=\"dark\"] { --au-overlay-scrim: color-mix(in oklab, var(--au-ink-3) 12%, transparent); --au-overlay-scrim-filter: blur(var(--au-overlay-scrim-blur)) saturate(0.7) brightness(0.72); }",
          "@media (prefers-color-scheme: dark) { [data-aurora-mode=\"system\"] { --au-overlay-scrim: color-mix(in oklab, var(--au-ink-3) 12%, transparent); --au-overlay-scrim-filter: blur(var(--au-overlay-scrim-blur)) saturate(0.7) brightness(0.72); } }",
          "@media (prefers-reduced-transparency: reduce) { :root, .dark, [data-aurora-mode] { --au-overlay-scrim-filter: none; } }",
          "@media (forced-colors: active) { :root, .dark, [data-aurora-mode] { --au-overlay-scrim-filter: none; } }"
        ]
      },
      "design": [
        "overlays",
        "colour"
      ]
    }
  ]
}
```
