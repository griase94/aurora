# A surface with `historyEntry` leaves no dead history entry on SvelteKit 3

- On SvelteKit 3 every opening of a Dialog, Sheet, BottomSheet or Popover with `historyEntry`
  left an entry behind, and the next Back did nothing. Now closing takes the entry with it, as
  on SvelteKit 2.
- Find: `grep -rn "historyEntry" src`.
- Do: drop a workaround for the extra Back. A router of the app's own needs a change only if its
  `pushState` adds the entry later: `state` and `historyIndex()` then answer for the coming entry
  at once, and `hasShallowEntry()` is false until it is there. If it counts its entries
  (`historyIndex()` is a number), `hasShallowEntry()` has to be true once the entry is there.
- On a phone the calendar of a date field no longer closes the dialog it stands in: with `historyEntry`
  on the dialog opening it did, and in Chrome on Android Back did, where it now closes the calendar.
  The same Back holds for every sheet with `closeOnBack={false}` that opens by an entry of its
  caller. Do: drop a `historyEntry` you left out because of a date in the form.
- The title of a Dialog or Sheet draws no focus ring when the surface puts focus on it.
- Tab past the last control of a Popover or Toggletip whose trigger is the last control of a dialog goes round
  to the dialog's first control; inside another Popover, both close. Before, the focus left the
  outer surface.
- In a DropdownMenu a letter goes to the next row that starts with it, as the page of the menu
  always said, and the trigger's `aria-controls` names the open menu. An `id` on the Content is
  now on the menu; with your own element (`child`) set it there, not on the element, which takes the
  Content's. A text field inside a menu loses its letters to the rows: put it in a `Popover`.
- Check: open and close such a surface twice, then press Back once: the page is left.

```json aurora-entry
{
  "changes": [
    {
      "components": ["dialog", "sheet"],
      "look": "changed",
      "was": "A surface that opened with focus on its title, without a pointer, drew the focus ring round the whole title row, the X included.",
      "now": "The title takes the focus for a screen reader and draws no ring; every control keeps its own.",
      "keep": {
        "none": "defect",
        "why": "The ring marked a heading nobody can act on and seemed to belong to the X."
      },
      "design": ["overlays"]
    },
    {
      "components": ["sveltekit", "overlay"],
      "look": "same",
      "why": "The history entry of a surface is followed until the router has added it; no markup, class or style changed."
    },
    {
      "components": ["date-field", "list-toolbar"],
      "look": "same",
      "why": "The calendar and a list's sheets keep the state of the surface around them, and go Back only over an entry of their own."
    },
    {
      "components": ["popover", "toggletip", "_shared"],
      "look": "same",
      "why": "Only where a Tab goes on after the popover has closed."
    },
    {
      "components": ["dropdown-menu"],
      "look": "same",
      "why": "The menu carries the id its keys and its trigger look for; no style changed."
    }
  ]
}
```
