# Items under a parent in the navigation are lower with a mouse

- In SideNav and AppShell the items under a parent are 32 px tall instead of 36 with a mouse. Under a finger they stay at 44 px.
- Find: `grep -rnE "<(SideNav|AppShell)|nav-subitem-height" src`.
- Decide: `subitemHeight="regular"` brings the 36 px back, `"row"` makes them as tall as their parent, and any CSS length is a height of your own. An app that sets `--au-app-shell-nav-subitem-height` keeps its height.
- Check: the sidebar with an open group, and tests that measure or click by position in it.
