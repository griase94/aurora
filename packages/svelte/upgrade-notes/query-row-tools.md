# The query row's boxes are one height, and a sort can be a box

- `SearchField`, alone, in a `QueryRow` and in a `ListHead`: with a mouse it is 40 px high like
  the tools beside it (it was 44, and 46 with tokens in it); under a finger it is 44.
- `QueryRow` and a `ListHead` with `query`, from 768 px: two filters stand 8 px apart (they were
  4), 16 px part the search, the filters and the tools (it was 8), and the sort stands 8 px from
  the page's actions (it was 16). In a tight row one filter more may stand in the filter menu.
- A `selectionBar` of your own that is higher than 40 px moves the list by the difference when it
  opens, with a mouse. Do: put `data-control-scope="row"` on the box around its buttons and give
  them the size `md`: they are 40 px there with a mouse and 44 under a finger.
  A bar of your own around the library's inline `SelectionBar` stays higher: its button is 44 px. Dock it instead, with
  `placement="dock"` and `reserve={false}`, and keep its height free at the end of the list (`--au-selection-bar-dock-h`).
  The bar's place in the row is then empty: put a line of text there, as the `index-list` template does, so a short list does not move either.
- `SortButton` has `look="box"`: it shows the sort like `look="pill"`, in a box like the actions
  beside it. `"pill"` stays and draws as before, now 8 px from the actions; the `index-list` template and the examples use
  `"box"`. Find: `grep -rnE 'look=("pill"|\{)|data-look' src`. Do: write `look="box"` where the button stands in a
  query row. A pill there is a filter, and a sort narrows nothing.
  The button's `data-look` is then `box`: a selector or test on `data-look="pill"` follows.
- Check by eye at 768, 1024 and 1440 px: a list with a search, three or more filters, a sort and
  an action.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "With a mouse the search of a list's tool row was 44 px high beside tools of 40.",
      "now": "The search is as high as the tools: 40 px with a mouse, 44 under a finger.",
      "keep": {
        "none": "defect",
        "why": "The field was meant to be 40 px; a second rule in it overruled that."
      },
      "story": "components-data-display-list-query-queryrow--playground",
      "design": ["lists"]
    },
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "Two filters stood 4 px apart, the search, the filters and the tools 8 px, and the sort 16 px from the page's actions.",
      "now": "Inside a group everything stands 8 px apart, and 16 px part the search, the filters and the tools.",
      "keep": {
        "manual": "No setting brings the old gaps back: the row measures with them which filters fit."
      },
      "story": "components-data-display-list-query-queryrow--filtered",
      "design": ["lists", "layout"]
    },
    {
      "components": ["list-toolbar"],
      "look": "same",
      "why": "The sort button gains a look of its own name, `box`; the looks an app already uses draw the same."
    }
  ]
}
```
