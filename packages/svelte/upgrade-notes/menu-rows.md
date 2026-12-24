# Menu rows: labels in one column, a second line, shortcuts and checkboxes

- `DropdownMenu.Item` and `.RadioItem` take `icon`, `description` and `shortcut`; new are
  `.CheckboxItem` (the menu stays open) and `.Group`, which a `.Label` inside names. The highlight's
  corner follows the menu's, the line between rows starts at the text, and a press shows.
- A `disabled` row with a `description` stays within reach of the arrow keys, so the reason is
  heard. It carries `aria-disabled` and `data-locked`, not `data-disabled`, and choosing it does
  nothing. A disabled row without a description is skipped as before.
- `variant="destructive"` and `inset` still work and are deprecated: `tone="critical"`, and no
  `inset`, because one row with an `icon` lines all labels up.
- Find: `grep -rnE "DropdownMenu(\.|Item|Label)" src`, and look for `variant="destructive"`,
  `inset`, an icon placed as a child, and a hand-built second line or shortcut.
- Do: move an icon from a child to `icon={Pencil}`, a second line to `description`, a hint such as
  "Ctrl+E" to `shortcut={["mod", "E"]}`. An item with `child` draws its own content and keeps it.
- Decide: an icon placed as a child does not open the column. A menu that mixes such rows with rows
  without an icon looks as before; it lines up once the icons are `icon`.
- Check: a menu with icons on some rows only, and app styles that reach into a radio row. Its tick
  is now the last element of the row, no longer the first and no longer positioned.
- Check: an icon that follows the label. In a row that starts with bare text it counts as the lead;
  put the label in a `<span>`. A hand-built second line in `text-ink-500` falls under 4.5:1 while
  the row is pressed; as `description` it does not.
- Focus goes into a DropdownMenu once per opening. Before, it went back to the trigger and in again a
  frame later, and each time a prop of the open Content changed; `onOpenAutoFocus` and
  `onCloseAutoFocus` ran along.

```json aurora-entry
{
  "changes": [
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "The highlight of a menu row had a 4px corner.",
      "now": "Its corner is concentric with the menu's: 9px in a menu with the default corner.",
      "keep": {
        "css": "[data-slot=\"dropdown-menu-item\"][data-slot], [data-slot=\"dropdown-menu-radio-item\"][data-slot] { border-radius: 4px; }"
      },
      "story": "components-overlays-dropdownmenu--rows",
      "design": ["overlays"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "The line between rows ran from edge to edge of the menu.",
      "now": "It starts and ends at the rows' padding, in line with the text.",
      "keep": {
        "css": "[data-slot=\"dropdown-menu-separator\"][data-slot] { margin-inline: calc(var(--spacing) * -1); }"
      },
      "story": "components-overlays-dropdownmenu--rows",
      "design": ["overlays", "edges"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "A pressed row looked like a highlighted one.",
      "now": "The press darkens the highlight in Light and lightens it in Dark.",
      "keep": {
        "css": [
          "[data-slot=\"dropdown-menu-item\"][data-slot]:active, [data-slot=\"dropdown-menu-radio-item\"][data-slot]:active { background-color: var(--muted); }",
          "[data-slot=\"dropdown-menu-item\"][data-slot][data-tone=\"critical\"]:active { background: var(--sev-critical-tint); }"
        ]
      },
      "design": ["overlays"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "A disabled row never took the highlight or the focus ring, and the arrow keys skipped its reason.",
      "now": "With a `description` it takes both, in the ink of a disabled row.",
      "keep": {
        "none": "accessibility",
        "why": "The reason was drawn and never read out."
      },
      "story": "components-overlays-dropdownmenu--rows",
      "design": ["overlays"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "The tick of a radio row stood 8px from the row's end.",
      "now": "It stands 10px from it, in line with the end of the lines and the shortcuts.",
      "keep": {
        "css": "[data-slot=\"dropdown-menu-radio-item\"][data-slot] { padding-inline-end: calc(var(--spacing) * 2); }"
      },
      "design": ["overlays"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "An entry with `inset` started 2px before the labels of the rows with an icon.",
      "now": "It starts in their column.",
      "keep": {
        "none": "defect",
        "why": "`inset` is there to line the label up, and it missed by 2px."
      },
      "design": ["overlays"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "On a right-to-left page a menu kept the left-to-right order, and the tick stood on the label's side.",
      "now": "The menu takes the direction of its trigger's surroundings, and the whole row mirrors.",
      "keep": {
        "none": "defect",
        "why": "The menu was set left to right whatever the page; left-to-right pages look the same."
      },
      "design": ["overlays"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "A single word longer than the menu was cut off, and forced colours hid the line between rows.",
      "now": "The word breaks onto a second line, with a hyphen where the browser knows the language, and the line is drawn.",
      "keep": {
        "none": "defect",
        "why": "Text and a separation were lost."
      },
      "design": ["overlays"]
    },
    {
      "components": ["dropdown-menu"],
      "look": "changed",
      "was": "A heading over two lines could leave one word alone on the second.",
      "now": "Its lines are about the same length.",
      "keep": {
        "css": "[data-slot=\"dropdown-menu-label\"][data-slot] { text-wrap: wrap; }"
      },
      "story": "components-overlays-dropdownmenu--long-labels",
      "design": ["overlays"]
    },
    {
      "components": ["breadcrumbs"],
      "look": "changed",
      "was": "The rows in the menu of the collapsed levels had no padding, no height for a finger and no highlight.",
      "now": "They are menu rows like all others.",
      "keep": {
        "none": "defect",
        "why": "The rows carry a slot name of their own and so missed the menu's stylesheet."
      },
      "story": "components-page-frames-breadcrumbs--playground",
      "design": ["navigation", "overlays"]
    }
  ]
}
```
