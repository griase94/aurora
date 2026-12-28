# The selection bar arranges itself by its own width

- `SelectionBar` asked the window at 768 px whether its button takes a line of its own. It asks its
  own width now, in both placements: under 34rem (544 px) the button has a full-width line, from
  there everything stands on one line, and from 100rem the button follows the content instead of
  standing at the far end. In a narrow column of a wide window the bar is stacked now.
- `placement="dock"`: the card on its ground starts at a 640 px window (it was 768). Between the two
  it stood flush across the page and wider than the list.
- The exit and "select all" are 44 px high under a finger and 32 px with a mouse at every width. They
  were 44 px in every window under 768 px and 32 px in every wider one, also on a touch tablet.
- The bar fills its box, also as an item of a flex row, where it used to be as wide as its content.
  In a box that takes its width from its content (`inline-flex`, `w-fit`, `max-content`, an `auto` grid
  column) it has nothing to fill and collapses: give that box a width.
- The bar's parts stand in an element of their own (`data-slot="selection-bar-row"`), which holds the
  padding. Padding, gap or flex classes in the bar's `class` land on the frame around it now.
- `ListContinuation`: the size control reads its full label from 34rem (it was 40rem).
- Find: `grep -rn "<SelectionBar" src`, and in styles and tests
  `grep -rnE "selection-(bar|exit|all|commit)" src tests e2e`.
- Do: take padding, gap and flex classes off the bar's `class`. In a flex row that holds more than the
  bar, give the bar's neighbours `shrink-0`, or the bar a width. A test that expects the button on its
  own line sets the width of the bar's box, not only the window's.
- Check: a list with rows selected at 390, 744 and 1440 px, docked and in the flow.

```json aurora-entry
{
  "changes": [
    {
      "components": ["selection-bar"],
      "look": "changed",
      "was": "In a window under 768 px the button took a full-width line of its own, however wide the bar was; in a wider one it stood on the line, however narrow. The dock was flush across the page up to 768 px.",
      "now": "The bar asks its own width: one line from 544 px, the button on its own line below. The dock is a card on the list's edges from a 640 px window.",
      "keep": {
        "manual": "No setting asks the window again. A bar in a box narrower than 544 px has the stacked form at every window, so a box around an inline bar decides it."
      },
      "story": "components-actions-selectionbar--own-width",
      "design": ["lists", "layout"]
    },
    {
      "components": ["selection-bar"],
      "look": "changed",
      "was": "The exit and select-all were 32 px high in a window from 768 px, also under a finger, and 44 px in a narrower one, also with a mouse.",
      "now": "They are 44 px under a finger and 32 px with a mouse, at every width.",
      "keep": {
        "none": "accessibility",
        "why": "On a touch tablet the two were smaller than a finger needs."
      },
      "story": "components-actions-selectionbar--mixed-select-all",
      "design": ["lists"]
    },
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "ListContinuation shortened the label of its size control in a list under 640 px.",
      "now": "It shortens it under 544 px.",
      "keep": {
        "manual": "No setting moves the width. A `messages` pack whose `perPage` is the short label shows the short one at every width."
      },
      "story": "components-data-display-list-query-listcontinuation--playground",
      "design": ["lists"]
    }
  ]
}
```
