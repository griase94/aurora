# A list's head stays inside a small tablet's window

- `ListHead`, below 768 px: the pinned head reached 24 px to each side from 640 px of window on,
  also where the page keeps 16 px, so the page scrolled sideways on an iPad mini. It reaches out by
  the page's own gutter now: `--au-page-pad`, which `PageShell` sets, else `--page-pad`, which a
  page frame marked `data-page-shell` has, else 1rem.
- A page of your own with neither of the two and a gutter other than 1rem names it, and the head's
  ground runs to the window's edges: a box with `sm:px-6` adds `sm:[--au-page-pad:1.5rem]`. Find:
  `grep -rn "ListHead" src`.
- The reset in the line above a filtered list takes a finger at tablet widths too: 44 px to touch,
  drawn as before.
- Check by eye at 744 px: a list of some length, scrolled.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "Between 640 and 768 px the pinned head of a list reached 24 px past the content on each side and could make the page scroll sideways.",
      "now": "It reaches out by the page's own gutter: --au-page-pad, else --page-pad, else 1rem.",
      "keep": {
        "none": "defect",
        "why": "A page wider than its window is a fault at any width."
      },
      "story": "components-data-display-listhead--in-shell",
      "design": ["lists"]
    }
  ]
}
```
