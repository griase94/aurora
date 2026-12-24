# Focus, form reset and screen reader names behave the same in every browser

- InlineConfirm takes focus when a click arms it, so moving on or Escape disarms it in Safari too.
- A Switch with a `description` is named by its label alone; the description is read once, after it.
- CopyField's `onCopied` hands over the button as a second argument.
- When the connection returns, ConnectionStatus moves focus from its pill or details to the page's
  `[data-focus-fallback]`, else to `main`. The pill's accessible name comes from the status family's
  new `offlineDetails`.
- A form reset brings an OptionGrid back to the value it had at mount.
- A held Backspace, Delete or Enter removes one filter chip, not the whole row.
- Find: `grep -rnE "<CopyField|<OptionGrid|<ConnectionStatus|StatusMessages" src`, and in tests
  `grep -rn "switch" tests`.
- Do: pass both arguments on, `onCopied={(label, button) => announcer?.announce(label, button)}`, or
  a copy inside a modal stays silent in Safari. A handler with a second parameter of its own takes
  the button there now. Add `offlineDetails` to a status pack of your own that is typed as the whole
  `StatusMessages`. A workaround that resets an OptionGrid by hand can go; its value is written in a
  timer after the event. A page without a `main` marks one element with `data-focus-fallback`. A test
  that finds a switch by its label and description together looks for the label.
- Check: reset a form with an OptionGrid, and copy a value inside a dialog with a screen reader on.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "connection-status",
        "copy-field",
        "inline-confirm",
        "multiselect-chip",
        "option-grid",
        "skeleton",
        "switch"
      ],
      "look": "same",
      "why": "Focus, form reset, key repeat and accessible names changed; no class, style or visible word did."
    }
  ]
}
```
