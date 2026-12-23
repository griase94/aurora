# Two earlier notes missed a spelling

- The note on closing a Dialog and a Sheet the same way searched for `<Sheet.Root` only, and a `BottomSheet` is written as one component. The note on ConfirmDialog waiting for a promise said to rename `loading` to `pending` and not where to look; no codemod does it. Nothing changed in the components.
- Find: `grep -rnE "<(Sheet\.Root|BottomSheet)" src --include="*.svelte"` for sheets that guard unsaved input, and `grep -rn -A12 "<ConfirmDialog" src --include="*.svelte" | grep loading` for the old name.
- Decide/Do: an app that acted on both notes looks at its `BottomSheet`s once more: one whose `open` stays true after the close asks at every gesture now. Rename `loading` to `pending` on a ConfirmDialog; the old name still works.
- Check: type into such a sheet, then try Esc, the X, the scrim and Back twice each.
