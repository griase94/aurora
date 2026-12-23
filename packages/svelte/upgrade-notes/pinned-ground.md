# A pinned bar inside a dialog, sheet or popover has that surface's colour

- `FormFooter` with `sticky`, `STICKY_FOOTER` and every `chrome-pinned` bar now take the colour of
  the overlay they stand in. Before, a form footer showed the page's colour there, on Dark clearly
  darker than the dialog around it. On a page nothing changes.
- Find: `grep -rnE "au-pinned-fill|STICKY_FOOTER|chrome-pinned" src`.
- Do: remove a `--au-pinned-fill` that was only there to match a dialog or a sheet, together with
  a colour token made for it. One you leave in place still wins, and looks as before.
- A surface of your own with a pinned bar in it says what it paints: `--au-pinned-ground` for its
  colour and, where it wears an elevation shadow, `--au-pinned-lift` for the step of that level
  (`var(--elev-4-surface)`). `--au-pinned-fill` stays the way for one bar to name a colour.
- Check: a dialog and a sheet with a sticky form footer, on Dark, scrolled halfway.
