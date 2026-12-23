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
