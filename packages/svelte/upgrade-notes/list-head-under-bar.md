# A list's head pins under the app shell's bar on a phone

- `ListHead` in an `AppShell` whose page scrolls: on a phone the head pinned at the window's top,
  behind the shell's bar, so its title was gone and the rows showed half a line under the bar. It
  pins right under the bar now, opaque, and its title stays in sight. It reads
  `--au-app-shell-inset-top`; a frame of your own that sets this property gets the same.
- `--list-head-h`, which a month row or a column head of the list pins at, now counts the shell's
  bar too, at every width. Find: `grep -rn "list-head-h" src`. Do: where an app adds the shell's
  height to it by hand, take that part out.
- An `EntityList` with a column head and no `ListHead` around it is unchanged: set `--list-head-h`
  to `var(--au-app-shell-inset-top)` on it where the page scrolls under the shell's bar.
- Nothing changes without a shell, with `scroll="main"`, or in a box that scrolls by itself. Such a
  box is known once the page runs: `[--au-app-shell-inset-top:0px]` on it says so to the server's
  page too. A sticky row of your own in a scrolling box below a `ListHead` resets `--list-head-h`.
- An app that moved the head down itself takes that out. Find:
  `grep -rnE "list-head-bar|list-head-scope" src`.
- Check by eye at 390 px: a list of some length, scrolled.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "On a phone the head of a scrolled list pinned behind the app shell's bar: its title was hidden and cut rows showed under the bar.",
      "now": "It pins right under the shell's bar with its title in sight.",
      "keep": {
        "none": "defect",
        "why": "Text stood behind pinned chrome and the list's name was gone."
      },
      "story": "components-data-display-listhead--in-shell",
      "design": ["lists", "navigation"]
    },
    {
      "components": ["entity-row"],
      "look": "changed",
      "was": "In a page that scrolls under an app shell's bar, the column head of a list inside a ListHead pinned behind that bar.",
      "now": "It pins under the bar, and at the top of a box that scrolls by itself.",
      "keep": {
        "none": "defect",
        "why": "The names of the columns stood behind pinned chrome."
      },
      "design": ["lists"]
    },
    {
      "components": ["styles"],
      "look": "same",
      "why": "The room a focused row keeps above itself leaves out the shell's bar, which the page's own scroll padding counts already."
    }
  ]
}
```
