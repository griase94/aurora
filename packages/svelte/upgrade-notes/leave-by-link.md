# A link out of an open sheet: Back shows the page it was on

- `SheetTile`, a page behind `ToolbarOverflow` on a phone and `useNavigateFromSheet()` put the next page in the place of the sheet's history entry. In SvelteKit, Back from that page then changed the address and left the page as it was. From a sheet without a `historyEntry` Back went past the page the sheet had stood on. Now the entry goes first, which closes the sheet with reason `back`, and the page is added after the one the person was on.
- `useNavigateFromOverlay()` from `@aurora/svelte/overlay` is the same for a `Dialog` or a `Sheet` with a `historyEntry`. `useNavigateFromSheet` stays, as its older name.
- A surface with a `historyEntry`, and the sheet of `ToolbarOverflow`, closes before the page opens, also where a `beforeNavigate` of the app then cancels: until now the sheet stayed open behind such a question. Ask before you call the function. A surface without an entry stays open there, as before.
- An entry the app pushed itself (a sheet that opens by a flag in the router's state) stays: Back returns to the page with that sheet open. With a `historyEntry` on the sheet it closes.
- A `SheetTile`, and a page behind `ToolbarOverflow` on a phone, pressed with Cmd, Ctrl, Shift or Alt opens where the browser puts it, and the sheet stays.
- A surface that is mounted anew while the Back of its close is still under way stays closed; it opened for a moment.
- Find: `grep -rnE "useNavigateFromSheet|historyEntry|SheetTile" src`, and there a `goto` that follows a close; `grep -rnE "replace(State)?: true" src tests` for a test that expects it from a tile. Pages behind a list's ⋯ on a phone: `grep -rnE "ListHead|ToolbarOverflow" src`, and there an entry of `actions` with an `href`; nothing to change, only to check.
- Do: put `useNavigateFromOverlay()` in the place of that `goto`. A test that expects `goto(href, { replaceState: true })` from a tile expects `goto(href)` a moment later.
- Keep: nothing keeps the old way, it was the fault. A link that is to replace the page calls the router's `goto(href, { replaceState: true })` from a surface without a `historyEntry`.
- Check: open such a sheet on a phone, follow a link, go Back once: the page before, with the sheet closed. Open there are only a sheet that opens by an entry the app pushed itself, and a sheet below the dialog the link stood in.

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
