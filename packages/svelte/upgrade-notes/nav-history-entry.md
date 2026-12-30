# The app shell's drawer can own a history entry, so Back closes it in every browser

- Offered: `navHistoryEntry="menu"` on `AppShell`. While the drawer is open it owns a history entry
  under that key, through the Aurora router: Back closes the drawer in every browser, the swipe of
  an iPhone included, where `navCloseOnBack` reaches Chromium only. Without it nothing changes.
- A link in the drawer gives the entry back and then leads on, so one Back from the next page leads
  to the page before, with the drawer closed. Forward and a reload do not open the drawer again; after
  them one Back is used up by the entry.
- Fixed on the way: a dialog or a sheet with `historyEntry`, open during a reload of a server-rendered
  page and opened again after it, took two Backs to close. It takes one.
- Find: `grep -rnE "pushState|popstate" src` beside an `AppShell`, for an entry of your own that
  `navOpen` follows.
- Do: nothing. To use it, set `navHistoryEntry`, drop such an entry of your own, and provide a router
  that keeps its state in history (`sveltekitRouter` in a SvelteKit app).
- Check: open the drawer on a phone and go Back: the page stays. Open it, follow a link and go Back:
  the page before, without the drawer.

```json aurora-entry
{
  "changes": [
    {
      "components": ["app-shell", "overlay"],
      "look": "same",
      "why": "A history entry is behaviour, and only where the app names one; no style changes."
    }
  ]
}
```
