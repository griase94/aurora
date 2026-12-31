# A list in a narrow column has the phone form, and `narrowBy` says what makes it narrow

- With nothing set, a list that fills its window keeps its form: the phone form in a window under 768 px,
  the wide one from there. New is a narrow part of a wide window: a `ListHead`, a `QueryRow` or a
  `StatCardStrip` under 34rem (544 px) of its own width has the phone form there too. The head: icons on a
  title line that pins, the act on a line of its own, the filters behind one button. The strip: two columns,
  in `density="compact"` one card with hairlines.
- `narrowBy` on these three says what makes it narrow: the window under 48rem, itself under 34rem, or
  `either` of the two (default). `ResultLine`, `ListStateLine` and `ViewTabs` inside a head or a query row
  follow it; outside one they ask the window, as before.
- To keep a part as it was: `narrowBy="window"`. The window alone decides, the wide form takes as many lines
  as it needs, and a head and a compact strip are no size containers: what this note says of their box, `class` and
  children is not so there. What holds at every value says so.
- With a selection a head in its phone form shows no views and no quick rows, now in a narrow column of a
  wide window too: the bar stands under the title and the figures, with the count of the list under it.
- Offered: `narrowBy="self"` asks the part's own 34rem and no window. A small tablet then has the wide form:
  the search open, the sort and the filters beside it, the act as wide as its words, the key figures in one
  row, nothing pinned.
- With `narrowBy="self"` a selection in a window under 768 px has its exit, its count and "select all" in
  the row's place where the head is in its wide form; by default they stand in the title's place, as before.
- At every value: a `ListHead` without `query` whose tools take two lines keeps their room while a selection
  runs, so the list does not move.
- At every value: where the search and the filters of a `ListHead` take two lines, 16 px stand between them,
  not 8. The name of a quick row stands on the first line of chips that wrap, not on the middle of them.
- At every value: `data-stuck` stands on the head's title line only while it is pinned; it said so at every
  width before.
- Unless `narrowBy="window"`: the `class` of a `StatCardStrip` lands on the box around the cards in
  `density="compact"` too, so it places the strip and no longer styles the card inside. To style the card,
  write for the child, its ground with the form it has one in: `*:p-4 kpis-phone:*:bg-muted`.
- Unless `narrowBy="window"`: the head and a strip in `density="compact"` fill their box, also as an item
  of a flex row. In a box that takes its width from its content (`inline-flex`, `w-fit`, `max-content`, an
  `auto` grid column) they have nothing to fill and collapse: give that box a width. A query row and a strip
  of cards needed one before, and need it at every value.
- Find: `grep -rnE "<(ListHead|QueryRow|StatCardStrip)" src`, a style or a test that reads the pinned line,
  `grep -rnE "list-head-bar|data-stuck" src tests e2e`, and in the snippets you pass to `filter`,
  `sort`, `primary` and `lens`: `grep -rnE "max-md:|\bmd:" src`.
- Unless `narrowBy="window"`: the head is a size container now, around your rows too. A container variant
  without a name (`@lg:`, `@max-md:`) and a `cqi` length in its children resolve against the head where no
  nearer container stands; before, it was a container further out (without one the variant never applied,
  and `cqi` was the window). Name the container you mean, on a box around the part, never in the `class` of a
  head, a query row or a strip: the part names its own container there.
- In browsers under the app frame's floor (Chrome 129, Firefox 133, Safari 18.4) a size container holds
  `position: fixed` content: there a fixed element inside the head, a selection's foot too, stands in the
  head's box and not on the window. Put your own beside the list, not in it.
- Do: take `max-md:hidden` and `md:hidden` out of a `filter` or `sort` snippet: the head shows the one for
  its form. On the snippet's outermost element they are harmless now. Deeper inside, or written
  `hidden md:flex`, they lose the filter in a head under 544 px in a wider window, and with `narrowBy="self"` in a
  head from 544 px in a window under 768 px. A class that has to know the form asks `list-phone:` or
  `list-wide:`, two variants of the library's stylesheet.
- `inlineClass` and `menuClass` still ask the window at every tier. A row of your own that uses them needs
  no change, inside a head too.
- Do: take content widths off the box around a head or a strip, and padding, ground and corners off a
  compact strip's `class`. A test of a list in a narrow column expects the phone form there.
- Check: a list with filters and key figures in the narrowest column you give it in a 1440 px window, at
  rest and with rows selected.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "The search and the filters of a list head stood 8 px apart where they take two lines.",
      "now": "They stand 16 px apart, as in a query row.",
      "keep": {
        "css": ":root { --au-list-line-gap: 0.5rem; }"
      },
      "story": "components-data-display-listhead--playground",
      "design": ["lists"]
    },
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "The name of a quick row stood on the middle of chips that wrap.",
      "now": "It stands on their first line.",
      "keep": {
        "css": ":root { --au-list-quick-align: center; }"
      },
      "story": "components-data-display-list-query-queryrow--playground",
      "design": ["lists"]
    },
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "In a head without `query` whose tools take two lines, the list moved up by a line when a selection started, and back when it ended.",
      "now": "The tools keep their room under the selection's bar, and the list stays where it is.",
      "keep": {
        "none": "defect",
        "why": "The docs of `selection` promise that the list below does not jump when the mode opens."
      },
      "story": "components-data-display-listhead--selection-mode",
      "design": ["lists"]
    },
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "In a narrow column of a wide window a list head spread the search, the filters, the sort and the act over many lines. It was as wide as its content asked.",
      "now": "Under 544 px of its own width it has the phone form: the filters stand behind one button, and in the docs' example, 400 px wide, the rows start about 290 px higher. It fills its box, which needs a width of its own, and is a size container for its rows.",
      "keep": {
        "prop": {
          "component": "ListHead",
          "name": "narrowBy",
          "value": "window"
        }
      },
      "story": "components-data-display-listhead--own-width",
      "design": ["lists"]
    },
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "In a narrow column of a wide window a query row showed the search, the filters and the sort on lines of their own.",
      "now": "Under 544 px of its own width it has the phone form, the filters behind one button, about 50 px less at rest; with a selection the views and the quick rows step aside.",
      "keep": {
        "prop": {
          "component": "QueryRow",
          "name": "narrowBy",
          "value": "window"
        }
      },
      "story": "components-data-display-list-query-queryrow--narrow-by",
      "design": ["lists"]
    },
    {
      "components": ["stat-card"],
      "look": "changed",
      "was": "In a narrow column of a wide window the cards of a strip wrapped as they fitted, 2 + 2 or 3 + 1, and one under the other in the narrowest. The `class` of a compact strip styled its card.",
      "now": "Under 544 px of its own width a strip has two columns; with `density=\"compact\"` it is one card with hairlines, in a 400 px column half as high. At every width the `class` of a compact strip places the box around that card, and the strip fills its box.",
      "keep": {
        "prop": {
          "component": "StatCardStrip",
          "name": "narrowBy",
          "value": "window"
        }
      },
      "story": "components-data-display-statcardstrip--playground",
      "design": ["lists"]
    },
    {
      "components": ["styles"],
      "look": "same",
      "why": "The variants `list-phone:`, `list-wide:`, `kpis-phone:` and `kpis-wide:` came to the stylesheet; nothing looks different until a class uses one."
    },
    {
      "components": ["_shared", "app-shell"],
      "look": "same",
      "why": "The rules the entries above need: the two forms, the width of the head's box, and the frame's fade, which a pinned head line now takes from the bar in every window. A head that keeps the window's form looks as before."
    }
  ]
}
```
