# PageHeader's description starts under the title beside a leading part

- With `leading`, the description and the `meta` line of `PageHeader` start under the title. Until
  now they started under the avatar or the icon tile. A header narrower than 18rem keeps the old
  layout, and one without `leading` does not change.
- Find: `grep -rnE "<PageHeader" src`, and look for a `leading` snippet or prop together with
  `description` or `meta`.
- Do: nothing in most apps. Drop an indent of the app's own that put the text beside the picture.
- Check: such a header on a phone, where the text column is narrower than before by the picture.

```json aurora-entry
{
  "changes": [
    {
      "components": ["page-header"],
      "look": "changed",
      "was": "With a leading part, the description and the facts started under the picture.",
      "now": "They start under the title, beside the picture; a header narrower than 18rem keeps the old layout.",
      "why": "What is said about the page stands in one column.",
      "keep": {
        "css": [
          "[data-slot=\"page-header-text\"][data-slot][data-slot][data-slot]:has(> * > [data-slot=\"page-header-leading\"]) { display: block; }",
          "[data-slot=\"page-header-text\"][data-slot][data-slot][data-slot]:has(> * > [data-slot=\"page-header-leading\"]) > :has(> [data-slot=\"page-header-leading\"]) { display: flex; }",
          "[data-slot=\"page-header-text\"][data-slot][data-slot][data-slot] > * > [data-slot=\"page-header-leading\"] { align-self: auto; min-block-size: 0; }",
          "[data-slot=\"page-header-text\"][data-slot][data-slot][data-slot] > * > [data-slot=\"page-header-leading\"] ~ * { align-content: normal; min-block-size: 0; }"
        ]
      },
      "design": ["layout"]
    }
  ]
}
```
