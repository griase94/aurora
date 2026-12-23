# Dialogs and sheets arrive on one spring, without a bounce

- `--ease-spring` and `SPRING_SHEET` no longer pass their rest. The AppShell drawer, the radio
  dot and MoneyField's plus key use the same spring and lose their slight overshoot too.
- A centred dialog rises 8px into place; `--overlay-rise: 0px` turns that off. An app that set
  `--overlay-zoom-from` keeps its value.
- Find: `grep -rnE "ease-spring|SPRING_SHEET|dur-overlay-scrim|overlay-anchored-from" src`.
- Do: the deprecated `--dur-overlay-scrim` is 240 ms now (was 150). A scrim of the app's own
  that is timed with it uses `--dur-fast` for the way out.
- The Tooltip sets `--overlay-anchored-from` itself: a value on `:root` reaches menus and
  popovers, no longer tooltips.
- Check: open and close one dialog and one sheet, once with reduced motion.
