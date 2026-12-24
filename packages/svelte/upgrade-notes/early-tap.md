# A tap beside a dialog, sheet or popover closes it on a busy phone too

- While the page was at work (a slow phone, a surface that has just opened), a tap or a mouse press
  beside a Dialog, Sheet or Popover could do nothing, and the next tap, wherever it landed, closed it
  instead. Now the first one closes it, from the moment the surface opens, `onInteractOutside` hears
  each press once, and a tap in the surface after one that did not close it keeps its own effect
  (before, it could close the surface). A tap on the dimmed page closes a dialog or a sheet that
  is still sliding in, too.
- With a mouse, a press on the trigger of a menu or a Select closes a Popover that stands open beside
  it. Before, the press ended in an uncaught "Illegal invocation" and the Popover stayed.
- `onOpenChangeComplete` of Dialog, Sheet and Popover now says `true` once the surface stands, as
  its description always promised. Before, only `false` ever came.
- Find: `grep -rn "onOpenChangeComplete" src`.
- Do: a handler that reads its argument needs nothing. One that takes every call for a closing
  (`onOpenChangeComplete={() => reset()}`) checks it: `(open) => { if (!open) reset(); }`.
- Check: open such a surface; what the handler does on closing does not happen yet.

```json aurora-entry
{
  "changes": [
    {
      "components": ["overlay", "dialog", "sheet", "popover"],
      "look": "same",
      "why": "Only when a surface closes and what it reports; nothing is drawn differently."
    }
  ]
}
```
