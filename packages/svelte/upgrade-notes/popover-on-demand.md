# A popover's surface loads after the page has started

- `Popover.Content` loads what it draws as soon as the page runs, instead of with the page. The same
  goes for what is built on it: `Combobox`, `DatePicker`, the menus of a filter and of the views, the
  details of `ConnectionStatus`. A press that comes before the code opens the popover when it arrives;
  who goes on to something else first takes it back. If the code cannot be loaded, the popover closes
  again and the next press asks once more. After that nothing looks different.
- Focus goes into a popover once per opening. Before, a changed prop on an open `Popover.Content` sent it
  back to the first control, and `onOpenAutoFocus` and `onCloseAutoFocus` ran again each time. Where you
  swap the content of an open popover, place focus yourself. If the control that was used is gone and a
  prop of the Content changed with it, focus goes to the first control, as before.
- An opening taken back before the code is there says so with `onOpenChange(false)` and
  `onOpenChangeComplete(false)`. `onDismiss`, `onEscapeKeydown` and `onInteractOutside` are not asked:
  there was nothing to dismiss yet.
- Find: tests that open one in a simulated page and read it at once, directly or inside a part above:
  `grep -rlE "Popover|Combobox|Date(Picker|Field)|Facet|ViewTabs|QueryRow|ListHead|ConnectionStatus" src --include="*.test.*" --include="*.spec.*"`.
- Do: wait for the surface there: `await screen.findByRole("dialog")` instead of `getByRole`,
  `getByText` or `querySelector`; with fake timers, open it once before they are switched on. A test in
  a real browser waits by itself. An app that works offline keeps all files of its build in its cache,
  also those a page asks for later.
- Check: a popover that is open from the start (`open` or `forceMount`) appears a moment after the page.
  With `portal={null}` it could stand in the server's HTML before and does not now: text a page must show
  without JavaScript belongs in the page.

```json aurora-entry
{
  "changes": [
    {
      "components": ["popover"],
      "look": "same",
      "why": "The surface moved into a file of its own that loads later; its markup and classes are the same."
    }
  ]
}
```
