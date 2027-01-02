# A list has the form its own width asks for, on a small tablet the wide one

- Before, a `ListHead`, a `QueryRow` and a `StatCardStrip` asked the window: the phone form under 768 px, the
  wide one from there. Now each asks its own width: the phone form under 34rem (544 px), the wide one from
  there. A list that fills a window of 390, 1024 or 1440 px keeps its form.
- New in a window from about 576 to 767 px (a small tablet): the wide form. The search stands open with the
  sort and the filters, the act is as wide as its words, the key figures stand in one row, and the head
  scrolls away with the page.
- New in a narrow column of a wide window: the phone form. The head has icons on a title line that pins, the
  act on a line of its own and the filters behind one button. The strip has two columns, in
  `density="compact"` one card with hairlines.
- The cards of a strip from 34 to 45rem wide may go down to 120 px, not 160, so more of them stand in one row:
  five from about 41rem.
- To keep the old form for now, set `narrowBy="window"` on the `ListHead`, and on a `QueryRow` or a
  `StatCardStrip` that stands in no head: the phone form in a window under 768 px, the wide one from there,
  at any width of the part. What stands inside follows it, a head in the rows too. The upgrade command sets it.
- `narrowBy` is deprecated from the start, with `"window"` as its only value: it is there for moving over, and
  a cleanup release takes it out once no app keeps it. Take the new form for all lists at once, through the
  upgrade command: while an app keeps the old look, the command puts the prop back where it is missing. By hand,
  take it from a head together with the strips and rows in it, since a part's own value wins.
- `narrowBy="window"` is the old look as a whole. It brings back the cap of the search, the place of a selection
  on the first of two lines, the 8 px between the lines and the place of a quick row's name as well, without the
  recipes of their own, and it makes the head no size container. Only the list that moved when a selection
  started does not come back.
- `ResultLine`, `ListStateLine` and `ViewTabs` inside a head or a query row have its form; outside one they ask
  the window, as before.
- With a selection a head in its phone form shows no views and no quick rows, in a narrow column of a wide
  window too: there the bar stands under the title and the figures, with the count of the list under it. In a
  window under 768 px the head draws the exit, the count and "select all" as before: in the title's place in
  the phone form, in the row's place in the wide one.
- Over tools of two lines a selection stands on the last one, next to the list. A `ListHead` without `query`
  keeps the room of both lines while a selection runs, so the list does not move.
- In a query row of two lines the search fills the first.
- Where the search and the filters of a `ListHead` take two lines, 16 px stand between them, not 8. The name of
  a quick row stands on the first line of chips that wrap, not on the middle of them.
- `data-stuck` stands on the head's title line only while it is pinned; it said so at every width before.
- The `class` of a `StatCardStrip` lands on the box around the cards in `density="compact"` too, so it places
  the strip and no longer styles the card inside. To style the card, write for the child, its ground with the
  form it has one in: `*:p-4 kpis-phone:*:bg-muted`.
- The head and a strip in `density="compact"` fill their box, also as an item of a flex row. In a box that takes
  its width from its content (`inline-flex`, `w-fit`, `max-content`, an `auto` grid column) they have nothing to
  fill and collapse: give that box a width. A query row and a strip of cards needed one before.
- Find: `grep -rnE "<(ListHead|QueryRow|StatCardStrip)" src`, a style or a test that reads the pinned line,
  `grep -rnE "list-head-bar|data-stuck" src tests e2e`, a test of a small tablet,
  `grep -rnE "(57[6-9]|5[89][0-9]|6[0-9]{2}|7[0-5][0-9]|76[0-7])" tests e2e`, and in the snippets you pass to `filter`,
  `sort`, `primary` and `lens`: `grep -rnE "max-md:|\bmd:" src`.
- The head is a size container now, around your rows too. A container variant without a name (`@lg:`,
  `@max-md:`) and a `cqi` length in its children resolve against the head where no nearer container stands;
  before, it was a container further out (without one the variant never applied, and `cqi` was the window). Name
  the container you mean, on a box around the part, never in the `class` of a head, a query row or a strip: the
  part names its own container there.
- In browsers under the app frame's floor (Chrome 129, Firefox 133, Safari 18.4) a size container holds
  `position: fixed` content: there a fixed element inside the head, a selection's foot too, stands in the
  head's box and not on the window. Put your own beside the list, not in it.
- Do: take `max-md:hidden` and `md:hidden` out of a `filter` or `sort` snippet: the head shows the one for
  its form. On the snippet's outermost element they are harmless now. Deeper inside, or written
  `hidden md:flex`, they lose the filter in a head whose form the window does not share. A class that has to
  know the form asks `list-phone:` or `list-wide:`, two variants of the library's stylesheet.
- `inlineClass` and `menuClass` still ask the window at every tier. A row of your own that uses the two
  together needs no change, inside a head too. One that pairs `inlineClass("md")` with
  `<ToolbarOverflow placement="row">` can lose an action in a window under 768 px: the overflow follows the head
  and leaves `md` to the row, and the class hides it there. Use `<ToolbarActions>` for the actions of that row.
- Do: take content widths off the box around a head or a strip, and padding, ground and corners off a
  compact strip's `class`.
- Do: change tests that expect the phone form in a window from 576 px: there the search is a field and no
  button opens it, the filters are triggers, the title line does not pin, and there is no "Filter" button that
  opens a sheet. A test of a list in a narrow column of a wide window expects the phone form.
- Check: a list with filters and key figures at 744 px and in the narrowest column you give it in a 1440 px
  window, at rest and with rows selected.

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
      "components": ["list-query", "list-toolbar"],
      "look": "changed",
      "was": "Over tools of two lines a selection stood on the first, with an empty line between it and the list.",
      "now": "It stands on the last, next to the list. The list does not move.",
      "keep": {
        "css": ":root { --au-list-selection-align: flex-start; }"
      },
      "story": "components-data-display-list-query-queryrow--list-page",
      "design": ["lists"]
    },
    {
      "components": ["list-query"],
      "look": "changed",
      "was": "Where a query row takes two lines (up to 960 px of its own width) the search stopped at 352 px and left the rest of its line empty.",
      "now": "The search fills its line.",
      "keep": {
        "css": "@container qr (34rem <= width < 60rem) { [data-slot=\"query-row\"] [data-testid=\"list-query-row\"] > [data-slot=\"search-field\"] { max-inline-size: 22rem; } }"
      },
      "story": "components-data-display-list-query-queryrow--list-page",
      "design": ["lists"]
    },
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "A list head took its form from the window. On a small tablet it had a phone's: icons on a pinned title line, the filters behind one button. In a narrow column of a wide window it spread its tools over many lines.",
      "now": "From 544 px of its own width it has the wide form: the search, the filters and the sort stand open, and the head scrolls away. Under that it has the phone form, in a wide window too. It fills its box, which needs a width of its own, and is a size container for its rows.",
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
      "was": "A query row took its form from the window: on a small tablet the filters stood behind one button, in a narrow column of a wide window each group of tools on a line of its own.",
      "now": "From 544 px of its own width the search, the filters and the sort stand open; under that the filters stand behind one button, and with a selection the views and the quick rows step aside.",
      "keep": {
        "prop": {
          "component": "QueryRow",
          "name": "narrowBy",
          "value": "window"
        }
      },
      "story": "components-data-display-list-query-queryrow--list-page",
      "design": ["lists"]
    },
    {
      "components": ["stat-card"],
      "look": "changed",
      "was": "A strip of key figures had two columns in every window under 768 px. In a narrow column of a wide window its cards wrapped as they fitted, 2 + 2 or 3 + 1. A card was at least 160 px wide. The `class` of a compact strip styled its card.",
      "now": "From 544 px of its own width the cards stand in a row, four side by side on a small tablet. In a strip of 34 to 45rem a card may go down to 120 px, so five stand in one row from about 41rem. Under 544 px they have two columns, and with `density=\"compact\"` one card with hairlines. The `class` of a compact strip places the box around that card, and the strip fills its box.",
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
      "why": "The rules the entries above need: the two forms, the width of the head's box, and the frame's fade, which a pinned head line now takes from the bar in every window."
    }
  ]
}
```
