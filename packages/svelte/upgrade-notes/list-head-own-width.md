# The list head, the query row and the key figures arrange themselves by their own width

- `ListHead` and `QueryRow` asked the window at 768 px whether they are a phone's. They ask their own
  width now, both at 34rem (544 px). A small tablet has the wide form: the search open, the sort and the
  filters beside it, the act as wide as its words at the end of the title line, the key figures in a row.
  A list in a narrow column of a wide window has the phone's form.
- From 34rem of the head its title line is not pinned any more, also in a window under 768 px. It
  carries `data-stuck` only while it is pinned; it said so at every width before.
- `StatCardStrip` and the cards in it do the same: two columns, or one card with hairlines in
  `density="compact"`, under 34rem of the strip, a row from there. Four figures stand side by side from
  544 px. The strip's `class` lands on the box around the cards in `compact` too, so it places the strip
  and no longer styles the card inside.
- `ResultLine`, `ListStateLine` and the views of `ViewTabs` change at 34rem of their own list as well.
  `sumUnfiltered="md"` means that width; `"lg"` still asks the window.
- The controls of the row are 44 px high under a finger and 40 px with a mouse at every width. They were
  44 px in every window under 768 px and 40 px in every wider one, also on a touch tablet.
- With a selection the exit, the count and "select all" are drawn once, by the bar or by the head. The
  head looks at the bar in use: a `SelectionBar` draws them always, a bar of your own while its exit or the
  box with `allOpenLabel` is visible. Then the title stays, in a narrow head too, and so do the views, the
  quick rows and the result line. A bar that leaves them out (a `StickyActionBar` whose controls are
  `max-md:hidden`, on a phone) gets the head's own line: from 34rem in the row's place, under the title,
  and in a narrower head in the title's place.
- Do: give the exit in a selection bar of your own `data-slot="selection-exit"`, so that it is known while
  the bar has no "select all" too. A bar without a mark and without that box counts as drawing them in a
  window from 768 px.
- Where the search and the filters of a `ListHead` take two lines, 16 px stand between them, not 8. The
  name of a quick row that wraps stands on its first line, not on its middle.
- The head and the strip fill their box, also as an item of a flex row. In a box that takes its width
  from its content (`inline-flex`, `w-fit`, `max-content`, an `auto` grid column) they have nothing to
  fill and collapse: give that box a width.
- Find: `grep -rnE "<(ListHead|QueryRow|StatCardStrip|ResultLine)" src`, and in the snippets you pass to
  `filter`, `sort`, `primary` and `lens`: `grep -rnE "max-md:|\bmd:" src`.
- The head is a size container now, around your rows too. A container variant without a name (`@lg:`,
  `@max-md:`) and a `cqi` length in its children resolve against the head where no nearer container
  stands; before, it was a container further out (without one the variant never applied, and `cqi`
  was the window). Name the container you mean.
- In browsers under the app frame's floor (Chrome 129, Firefox 133, Safari 18.4) a size container
  holds `position: fixed` content: there a fixed element inside the head, a selection's foot too, stands
  in the head's box and not on the window. Put your own beside the list, not in it.
- Do: take `max-md:hidden` and `md:hidden` out of a `filter` or `sort` snippet: the head shows the one for
  its form. On the snippet's outermost element they are harmless now. Deeper inside, or written
  `hidden md:flex`, they lose the filter twice: in a head from 544 px in a window under 768 px, and in a
  head under 544 px in a window from 768 px.
- `inlineClass` and `menuClass` still ask the window at every tier. A row of your own that uses them
  needs no change, inside a head too.
- Do: take content widths off the box around a head or a strip, and padding, ground and corners off a
  compact strip's `class`. A test that expects one form sets the width of the list's box, not only the
  window's.
- Check: a list with filters and key figures at 390, 744 and 1440 px, at rest and with rows selected.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar", "list-query"],
      "look": "changed",
      "was": "In a window under 768 px the head had the phone's form, however wide it was: icons on a pinned title line, the filters behind one button, the act a full-width bar. In a wider window it had the wide form, however narrow its column.",
      "now": "The head and its query row ask their own width: the phone's form under 544 px, from there the open search, the filters and the sort beside it, the act as wide as its words, and a title line that scrolls away.",
      "keep": {
        "manual": "No setting asks the window again. A list in a box narrower than 544 px has the phone's form at every window, so the box around it decides. A `filter` or `sort` snippet needs no class of its own to show the right control.",
        "find": "<(ListHead|QueryRow)\\b"
      },
      "story": "components-data-display-listhead--own-width",
      "design": ["lists", "layout"]
    },
    {
      "components": ["stat-card"],
      "look": "changed",
      "was": "A strip of key figures had two columns in a window under 768 px and a row in a wider one, where four cards could wrap three and one.",
      "now": "The strip asks its own width: two columns under 544 px, a row from there, with four cards side by side.",
      "keep": {
        "manual": "No setting asks the window again. A strip in a box narrower than 544 px has two columns at every window.",
        "find": "<StatCardStrip\\b"
      },
      "story": "components-data-display-statcardstrip--all-variants",
      "design": ["lists", "layout"]
    },
    {
      "components": ["list-toolbar", "list-query"],
      "look": "changed",
      "was": "The controls of the row were 40 px high in a window from 768 px, also under a finger, and 44 px in a narrower one, also with a mouse.",
      "now": "They are 44 px under a finger and 40 px with a mouse, at every width.",
      "keep": {
        "none": "accessibility",
        "why": "On a touch tablet the controls were smaller than a finger needs."
      },
      "story": "components-data-display-listhead--playground",
      "design": ["lists"]
    },
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "With rows selected in a window under 768 px, the exit, the count and select-all took the title's place.",
      "now": "They do so in the phone's form only, and only where the bar does not draw them. In a head from 544 px the title stays, and they stand in the place of the search and the filters. Where the bar draws them, as in a narrow column of a wide window, the title and the result line stay.",
      "keep": {
        "manual": "No setting moves the line. A head in a box narrower than 544 px has it in the title's place while the bar leaves the three out."
      },
      "story": "components-data-display-listhead--selection-mode",
      "design": ["lists"]
    },
    {
      "components": ["list-toolbar", "list-query"],
      "look": "changed",
      "was": "The search and the filters of a list head stood 8 px apart where they take two lines, and the name of a wrapped quick row stood on the middle of its lines.",
      "now": "They stand 16 px apart, and the name stands on the first line of its chips.",
      "keep": {
        "manual": "No setting. A head wide enough for one line looks as before."
      },
      "story": "components-data-display-listhead--playground",
      "design": ["lists"]
    }
  ]
}
```
