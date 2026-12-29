# A link out of an open sheet: Back shows the page it was on

- `SheetTile`, a page behind `ToolbarOverflow` on a phone and `useNavigateFromSheet()` put the next page in the place of the sheet's history entry. In SvelteKit, Back from that page then changed the address and left the page as it was. From a sheet without a `historyEntry` Back went past the page the sheet had stood on. Now the entry goes first, which closes the sheet with reason `back`, and the page is added after the one the person was on.
- `useNavigateFromOverlay()` from `@aurora/svelte/overlay` is the same for a `Dialog` or a `Sheet` with a `historyEntry`. `useNavigateFromSheet` stays, as its older name.
- A `SheetTile` pressed with Cmd, Ctrl, Shift or Alt opens where the browser puts it, and the sheet stays.
- A surface that is mounted anew while the Back of its close is still under way stays closed; it opened for a moment.
- Find: `grep -rnE "useNavigateFromSheet|historyEntry|SheetTile" src`, and there a `goto` that follows a close; `grep -rnE "replace(State)?: true" src tests` for a test that expects it from a tile.
- Do: put `useNavigateFromOverlay()` in the place of that `goto`. A test that expects `goto(href, { replaceState: true })` from a tile expects `goto(href)` a moment later.
- Check: open such a sheet on a phone, follow a link, go Back once: the page before, with the sheet closed.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "bottom-sheet",
        "date-field",
        "dialog",
        "list-toolbar",
        "overlay",
        "sheet"
      ],
      "look": "same",
      "why": "Only where a link out of an open surface and the Back after it lead."
    }
  ]
}
```
