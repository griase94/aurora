# A long word in a drill link breaks with a hyphen

- A word of fourteen letters or more (in Safari from twelve) in a DrillLink breaks at a syllable, with a hyphen, where the page says its
  language (`lang`). Before, it broke after any letter and without a mark. In a row a link with such a word may also
  become narrower than the word, where it pushed its neighbour before.
- Find: `grep -rn "<DrillLink" src`.
- Do: give a link whose label is an email address or an identifier `class="hyphens-manual"`, or a hyphen in it reads as
  part of it. `<html lang="de">` (or the page's language) gives the syllables.
- Check: a drill link with a long word in a narrow card or table, on a phone.

```json aurora-entry
{
  "changes": [
    {
      "components": ["drill-link"],
      "look": "changed",
      "was": "A word longer than the link's column broke after any letter, without a hyphen.",
      "now": "It breaks at a syllable, with a hyphen, on a page that says its language.",
      "keep": {
        "css": "[data-slot=\"drill-link-label\"] { hyphens: manual; }"
      },
      "story": "components-actions-drilllink--long-words",
      "design": ["navigation"]
    }
  ]
}
```
