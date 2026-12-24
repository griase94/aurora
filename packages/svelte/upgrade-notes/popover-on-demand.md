# A popover's surface loads after the page has started

- `Popover.Content` loads what it draws as soon as the page runs, instead of with the page. The same
  goes for what is built on it: `Combobox`, `DatePicker`, the menus of a filter and of the views. A
  press that comes before the code opens the popover when it arrives. If it cannot be loaded, the
  popover closes again and the next press asks once more. Nothing looks or behaves differently after that.
- Find: `grep -rnE "Popover|Combobox|DatePicker|DateField" src --include="*.test.ts"` for tests that
  open one in a simulated page and read it at once.
- Do: wait for the surface there: `await screen.findByRole("dialog")` instead of `getByRole`. A test in
  a real browser waits by itself.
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
