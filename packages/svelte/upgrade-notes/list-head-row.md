# The list head's view switch shows its glyphs, and its search field keeps a readable width

- `ListHead` with `view`: from 768 px the switch draws the `glyphs` of its options. Before, it
  drew an empty track unless every option brought an `icon` of its own; an option's own `icon`
  still wins. Find: `grep -rn "glyphs:" src`. An app that gave both the same picture can drop
  the `icon`.
- `ListHead` with the deprecated `search` prop, from 768 px: view and search are one group, lens,
  filter and tools the other. Where the two do not fit on one line, the second takes the next
  line as a whole and the search fills the first. Before, the search shrank to a box of 40 px on
  a tablet and the last tools stood alone on a second line. In a row wider than 90rem
  the field is at most 320 px wide; below that it takes a share of the free room, or the whole
  line where the row has two, and is never under 200 px.
- A list with `query` changes only in the glyphs.
- Check by eye at 768 and 1024 px: a list head with a view switch, a search and four or more
  filter chips. Tests that expect a control as a direct child of `toolbar-row` drop the `>`.

```json aurora-entry
{
  "changes": [
    {
      "components": ["list-toolbar"],
      "look": "changed",
      "was": "From 768 px the view switch of a list head was an empty track. On a tablet the search field shrank to 40 px, and the last tools stood alone on a second line.",
      "now": "The switch shows its glyphs. The search keeps at least 200 px, and where the row does not fit, lens, filter and tools take the next line together.",
      "keep": {
        "none": "defect",
        "why": "A switch without pictures and a field too narrow to read a word in."
      },
      "story": "components-data-display-listhead--view-switch",
      "design": ["lists"]
    }
  ]
}
```
