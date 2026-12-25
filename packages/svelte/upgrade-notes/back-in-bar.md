# AppShell can show the way back in its top bar; PageHeader's back link takes attributes

- `backInBar="scrolled"` on `AppShell` shows an arrow before the title in the top bar once the heading of the page's
  `PageHeader` has gone under it. It leads where the header's `back` leads. The default, `never`, is as before.
- `backProps` on `PageHeader` gives the back link attributes and handlers, such as an `onclick` that returns to the
  list as it was, or a test id. A press on the arrow in the bar runs them too.
- Find: `grep -rnE "page-header-back|<PageHeader" src`, for handlers around a header that look for its link.
- Decide: long records that people read to the end and leave for the list are the case for `backInBar`; move a
  handler that searches for the link into `backProps`.
- Check: a long record at 390 px, scrolled: arrow, title, and a press leads to the list.

```json aurora-entry
{
  "changes": [
    {
      "components": ["_shared", "app-shell", "page-header"],
      "look": "same",
      "why": "New choices only: the arrow is off by default, and the back link looks as it did."
    }
  ]
}
```
