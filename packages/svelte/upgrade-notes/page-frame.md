# AppShell's top bar and notice stand on the page's column

- The top bar never gets narrower than a 75rem page, so its controls stand still between a list and a form. The notice stands on the page's column instead of the main area's edges. With `pageAnchor="anchored"` or `"rail"` the bar starts where the page starts. With `scroll="main"` main keeps the width of a classic scrollbar free. PageShell, PageHeader and Breadcrumbs are new.
- Find: `grep -rn "<AppShell" src`, and `grep -rn -e "--page-max" -e "--page-pad" src` for a page frame of the app's own.
- Decide/Do: nothing has to change. An app's own frame keeps lining up through `--page-max` and `--page-pad`. Where a narrow page should pull the bar in as before, set `--au-app-shell-bar-min: 0rem`. An app that moves to PageShell replaces its frame and reads `--au-page-max` and `--au-page-pad` inside it.
- Check: a list and a form page at 1440 px, with a notice, and a page with `scroll="main"`.
