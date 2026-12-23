# AppShell's top bar and notice stand on the page's column

- The top bar never gets narrower than a 75rem page, so its controls stand still between a list and a form. The notice stands on the page's column instead of the main area's edges. With `pageAnchor="anchored"` or `"rail"` the bar starts where the page starts. With `scroll="main"` main keeps the width of a classic scrollbar free. PageShell, PageHeader and Breadcrumbs are new.
- Find: `grep -rn "<AppShell" src`, and `grep -rn -e "--page-max" -e "--page-pad" src` for a page frame of the app's own.
- Decide/Do: nothing has to change. An app's own frame keeps lining up through `--page-max` and `--page-pad`. Where a narrow page should pull the bar in as before, set `--au-app-shell-bar-min: 0rem`. An app that moves to PageShell replaces its frame and reads `--au-page-max` and `--au-page-pad` inside it.
- Check: a list and a form page at 1440 px, with a notice, and a page with `scroll="main"`.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "app-shell"
      ],
      "look": "changed",
      "was": "The top bar followed every page's width, centred, and the notice stood on the main area's edges.",
      "now": "The bar is never narrower than a 75rem page, starts where an anchored page starts, and the notice stands on the page's column.",
      "keep": {
        "css": [
          ":root { --au-app-shell-bar-min: 0rem; }",
          "[data-slot=\"app-shell\"][data-slot][data-slot] [data-slot=\"app-shell-topbar-row\"] { --_page-start-max: 100%; --_main-sb: 0px; }",
          "[data-slot=\"app-shell\"][data-slot][data-slot] [data-slot=\"app-shell-notice\"] { padding-inline: var(--au-page-pad, var(--page-pad, var(--_gutter))); }",
          "[data-slot=\"app-shell\"][data-slot][data-slot][data-scroll=\"main\"] [data-slot=\"app-shell-main\"] { scrollbar-gutter: auto; }"
        ]
      },
      "design": [
        "layout",
        "navigation"
      ]
    },
    {
      "components": [
        "app-shell"
      ],
      "look": "changed",
      "was": "With scroll=\"main\", content that sticks below --au-app-shell-inset-top stopped a bar's height under the bar.",
      "now": "It sticks right under the bar.",
      "keep": {
        "none": "defect",
        "why": "Nothing covers the main area's top there, so the content stuck below an empty strip."
      },
      "design": [
        "layout"
      ]
    },
    {
      "components": [
        "_shared"
      ],
      "look": "same",
      "why": "The new column styles match only a PageShell, which no app has yet."
    }
  ]
}
```
