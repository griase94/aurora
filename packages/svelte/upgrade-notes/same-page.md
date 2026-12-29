# The app shell can keep main's place between two addresses of one page

- Offered: `samePage` on `AppShell` with `scroll="main"`, `(from: URL, to: URL) => boolean`. Where it
  says yes main keeps its place, though the path is another: a form with an address of its own that
  opens as a dialog over its list. Without it nothing changes: the paths decide.
- Fixed on the way: a press on the bar's title scrolls to the top and stays there, also while main is
  still held at the place Back returned to.
- Find: `grep -rn 'scroll="main"' src`, and a route that draws a dialog over the page of another.
- Do: nothing. To use it, give `samePage` a function that is true for the two addresses, and drop code
  of your own that puts main back.
- Check: scroll the list, open the form, close it: the same row stands at the top all the time.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell"],
      "look": "same",
      "why": "Where main stands after a change of address, and only where the app says so; no style changes."
    }
  ]
}
```
