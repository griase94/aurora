# The screens skill knows the newer form parts

- The forms reference of `aurora-building-screens` now covers the pitch of a form (`Fieldset`, the class `form-rows`, the rhythm names, and where an app without `AuroraRoot` sets the rhythm), `NumberField` with what it asks of the form around it, `PostcodeCity`, `Combobox` inside a Field and DateField's quick picks. Its pinned-regions example is built with `chrome-pinned` and a fade. The dialogs reference names `historyEntry` for a sheet that closes on Back and no longer asks a confirmation to switch its drag off. `aurora-upgrading` says to dry-run every codemod the package lists and the notes of the range did not name. `check-screen` now also asks about a dialog whose typed field is a `NumberField` or an `AmountField` and that can still be dragged closed.
- Find: `grep -rnE 'inputmode="(decimal|numeric)"|type="number"' src --include="*.svelte"` for numbers typed into a plain input (digits that are a name, such as a postcode or a code, stay an `Input`), `grep -rnE "flex flex-col gap-|grid gap-" src --include="*.svelte"` near forms for stacks of fields without `form-rows`, and `grep -rn "novalidate" src --include="*.svelte"` for forms that judge their fields themselves.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills. The first two greps are places an agent that read the older reference may have built by hand: move them when you touch the form, nothing forces it. Before a number in a form with `novalidate` becomes a `NumberField`, read the reference's sentences on it: unless the form holds a smart field, whose submit guard asks for it, the form has to ask `form.checkValidity()` before it saves. A new `dialog-drag` line of `check-screen` is answered with `dragToDismiss={false}` on that dialog.
- Check: `pnpm exec aurora-skills --check` exits 0.

```json aurora-entry
{ "skills": true }
```
