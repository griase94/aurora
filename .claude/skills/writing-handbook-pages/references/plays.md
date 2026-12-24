# Keyboard plays

- `apps/docs/tests/kit/keyboard-plays.spec.ts` treats a logged error as red, so an existing play
  that throws needs no rewrite.
- `userEvent.tab` in a play goes on from the control the key was pressed on, even when a handler
  moved focus first (a popover that closes and hands focus to its trigger). Prove where such a
  Tab lands with real keys in a spec, as `apps/docs/tests/kit/overlay-focus.spec.ts` does.
