# The query row's boxes are one height, and a sort can be a box

- `QueryRow` and a `ListHead` with `query`: with a mouse the search field is 40 px high like the
  tools beside it (it was 44); under a finger both stay 44. Two filters stand 8 px apart (they
  were 4), and 16 px part the search, the filters and the tools. In a tight row one filter more
  may stand in the filter menu.
- `SortButton` has `look="box"`: it shows the sort like `look="pill"`, in a box like the actions
  beside it. `"pill"` stays and looks as before; the `index-list` template and the examples use
  `"box"`. Find: `grep -rn 'look="pill"' src`. Do: write `look="box"` where the button stands in a
  query row. A pill there is a filter, and a sort narrows nothing.
- Check by eye at 768, 1024 and 1440 px: a list with a search, three or more filters, a sort and
  an action.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "In a list's tool row the search was 44 px high beside tools of 40, and two filters stood 4 px apart.",
      "now": "The search is as high as the tools. Filters stand 8 px apart, and 16 px part search, filters and tools.",
      "keep": {
        "none": "defect",
        "why": "The field was meant to be 40 px and a second rule overruled it; two outlines 4 px apart read as one shape."
      },
      "story": "components-data-display-list-query-queryrow--playground",
      "design": ["lists"]
    },
    {
      "components": ["list-toolbar"],
      "look": "same",
      "why": "The sort button gains a look of its own name, `box`; the looks an app already uses draw the same."
    }
  ]
}
```
