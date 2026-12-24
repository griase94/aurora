# A tap beside a dialog, sheet or popover closes it on a busy phone too

- While the page was at work (a slow phone, a surface that has just opened), a tap beside a Dialog,
  Sheet or Popover could do nothing, and the next tap, wherever it landed, closed it instead. Now
  the first tap closes it, `onInteractOutside` hears each tap once, and a tap in the surface after
  one that did not close it keeps its own effect (before, it could close the surface).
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
