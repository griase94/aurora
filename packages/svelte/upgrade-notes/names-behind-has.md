# Markup of your own that borrows a part's data-slot may need a name more

- In a long list, a few changed rows no longer make the browser look at every row. Some rules of the
  library go by a class of the part now, or by the row's own markup, instead of the `data-slot`
  behind a `:has()` or in front of a `+`. The components look
  as before: apart from the cases below, an app that uses them changes nothing.
- Find: `grep -rnE "data-slot=.(sheet-body|sheet-close-anchor|dialog-header|dialog-close-anchor|list-head-bar|page-shell-column|field-problem|field-error-icon|button-spinner|checkbox-row|table-scroll|table-cell-link|fieldset-legend|switch-input|switch-marks|side-nav-(section|item|toggle)|skeleton-row|app-shell-[a-z-]+)" src`.
  Do, for markup of your own that carries one of these: use the component, or add a class of the
  same name beside the `data-slot` (`class="sheet-body"`). The mark inside a `button-spinner` of
  your own takes the class `button-spinner-mark`, or it loses its size.
- Find: `grep -rn "entity-row-grid" src`. A row of your own with `data-phone-layout` keeps its look
  with the documented markup: name, facts and trail are direct children of the body, in this order.
  Do: bring another order, or a trail beside the body, into this one.
- Find: `grep -rnE "<t[dh]\b" src`. A bare cell in a `Table.Row` whose row header is a link or a button
  draws no part of the focus ring. Do: use `Table.Cell`.
- Find: `grep -rnE "<(Fieldset|Field)\.Root" src`, and of these the ones in a form that hold no
  `Field.Label` and no `FieldGroup`: groups of checkboxes, switches or radios (a `Fieldset.Root`
  without `variant="section"`, a `Field.Root` without a label). What follows such a group keeps its
  distance by the group's margin, no longer by its own. Do: a margin class of your own (`mt-*`) on
  the part right after such a group adds to that step now; make it smaller by the step. One on the
  group itself (`mb-*`, `my-*`) replaces the step.
- Find: `grep -rn "data-variant=.group.*margin-block-start: 0" src --include=aurora-keep.css`. The
  recipe that keeps the older distance after such a group has another selector. Do: run `apply` of the
  upgrade command again, which writes the file anew.
- Find: `grep -rnE "au-table-row-(tint|hover)" src`. The band under the pointer reads both at the row.
  Do: set them on the row or the table, not on a single cell.
- One rule of this kind in an app's own CSS hides the gain on every page that loads it. Find:
  `grep -rnE ":has\(.*\) .*\[data-slot|\[data-slot=[^]]*\][^ ]* [+~] " src --include=*.css --include=*.svelte`.
  Do, where the last part of the selector has only a `data-slot`, a tag or nothing for a name: ask
  for it by a class only it has, and in front of a `+` or a `~` write a class in place of the
  `[data-slot]`.
- Find a class of your own with one of these names, which would style the library's part now:
  `grep -rnE "\.(sheet-body|sheet-close-anchor|dialog-header|dialog-close-anchor|list-head-bar|page-shell-column|field-problem|field-error-icon|button-spinner|button-spinner-mark|checkbox-row|form-footer-sticky|table-scroll|table-cell-link|fieldset-legend|fieldset-section|switch-input|switch-marks|side-nav-(section|item|toggle)|skeleton-row|app-shell-(main|topbar|column|home|brand|lead|title|back|menu-button|bottom-bar|command|actions))([^a-z0-9_-]|$)" src`.
  Do: rename yours.

```json aurora-entry
{
  "changes": [
    {
      "components": [
        "_shared",
        "FormFooter",
        "app-shell",
        "banner",
        "button",
        "checkbox",
        "date-range-field",
        "dialog",
        "field",
        "field-group",
        "fieldset",
        "file-field",
        "hero-field",
        "list-toolbar",
        "page-shell",
        "sheet",
        "side-nav",
        "skeleton",
        "styles",
        "switch",
        "table"
      ],
      "look": "same",
      "why": "The same rules, and their targets have a name of their own."
    }
  ]
}
```
