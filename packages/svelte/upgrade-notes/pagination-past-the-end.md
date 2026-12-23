# A pager past the last page leads back

- When a list shrinks while someone stands on its last page, `Pagination` shows the last real range
  and Previous leads to the last real page. Before, it printed an impossible range or disappeared.
- It still never changes `page` itself: a caller that sets `page` back on its own keeps doing so.
- Keyboard focus moves to the other button when a press reaches the first or the last page.
- Find: `grep -rn "<Pagination" src`.
- Do: remove a guard that hid the bar, or a notice that led back, for a page past the end.
- Check: filter a list on its last page until fewer pages are left.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "pagination"
      ],
      "look": "changed",
      "was": "With `page` past the last page the bar printed an impossible range (\"51-50 of 50\"), or was gone when one page was left.",
      "now": "It shows the last real range and stays while `page` is above 1 and there are rows.",
      "keep": {
        "none": "defect",
        "why": "The earlier bar left a person on an empty page without a way back."
      },
      "story": "components-data-display-pagination--states",
      "design": [
        "lists"
      ]
    }
  ]
}
```
