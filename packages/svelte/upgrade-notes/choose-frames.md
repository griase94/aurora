# The catalogue has a decision table for frames, and a tab bar is navigation

- `aurora-skills choose` has a table for the frame of an app and of a page: which of AppShell, PageShell, PageHeader, SideNav and StickyActionBar does what. A request for a "tab bar" no longer prints the table for picking one of several. No component changed.
- Find: nothing to look for.
- Decide/Do: run `pnpm exec aurora-skills` after the bump and commit the installed skills.
- Check: `pnpm exec aurora-skills choose "app frame with a sidebar"` prints the table "Frames: the app, the page and its parts".
