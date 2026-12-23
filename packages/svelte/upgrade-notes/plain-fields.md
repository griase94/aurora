# Plain fields: the compact scope, the Combobox in a Field, a footer without a line

- Smart fields read `data-aurora-density="compact"`, the attribute every density scope sets. A
  `data-density="compact"` on a form no longer tightens them; smart fields inside an existing
  compact scope get tighter.
  - Find: `grep -rnE "data-density|data-aurora-density|density=" src`.
  - Decide per form: rename the attribute to keep the tight fields; it also moves the other
    density tokens (control heights, rows).
- `Combobox` inside a `Field.Root` takes the Field's id, name, error, `disabled`, `required` and
  `readonly`: a native submit stops while nothing is chosen, and a read-only one does not open.
  In any form a reset brings its initial value back (without `onValueChange`), and a pick
  dispatches a bubbling `input` and `change`.
  - Find: `grep -rn "<Combobox" src`.
  - Do: remove wiring that did this by hand, hidden inputs beside one with a `name` included. A
    test that pressed Enter right after opening to clear the choice moves to the option first.
- A footer that wears `STICKY_FOOTER` loses its line and shadow and gets a fade. It sets
  `--au-pinned-fill` (the page background) on itself.
  - Find: `grep -rn "STICKY_FOOTER" src`.
  - Do: a footer on another surface (`bg-card`) sets `--au-pinned-fill: var(--card)` in its own
    `style`.
- `FormFooter`'s `nonFieldError` box has the surface radius and 13 px text. SignCaption's dot is
  inside the `<b>`, so a style that placed it by `-left-3` is stale.
  - Check: a form with a server error, a form in a compact scope.
