# The line under a saved view has the brand colour

- The active saved view of a list (`ViewTabs`, and a `ListHead` or `QueryRow` with views) has the brand line of every other
  tab. It had the violet of selected data.
- To keep the earlier colour set `viewIndicator: "selection"` in a ListHead's `query`, `viewIndicator="selection"` on a `QueryRow`, or `indicator="selection"` on a `ViewTabs`
  of your own. Find: `grep -rnE "\b(ViewTabs|QueryRow|ListHead)\b" src`; only a list with saved views shows the line.
- Check: a list with saved views, in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "The line under a list's active saved view was violet, the colour of selected data.",
      "now": "It has the brand colour, as under every other tab.",
      "keep": {
        "manual": "Where a list shows saved views, add `viewIndicator: \"selection\"` to a ListHead's `query`, `viewIndicator=\"selection\"` to a QueryRow, `indicator=\"selection\"` to a ViewTabs.",
        "find": "\\b(ViewTabs|QueryRow|ListHead)\\b"
      },
      "story": "components-data-display-list-query-viewtabs--playground",
      "design": ["lists", "navigation"]
    },
    {
      "components": ["tabs"],
      "look": "same",
      "why": "Only a comment on the indicator prop changed."
    }
  ]
}
```
