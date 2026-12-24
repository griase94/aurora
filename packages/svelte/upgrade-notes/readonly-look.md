# Read-only fields have one look, `boxed` or `plain` (`data-aurora-readonly`)

- Every read-only field keeps the box of the editable one, with a quieter edge and a lock at the
  inline end (at the start of a hero amount or date). Input, Textarea and Combobox get their edge and ground back; the smart fields,
  DateField, PostcodeCity and any input that wears `FIELD_CLASS` get the lock. An invalid one
  shows the red edge and the alert as before, a disabled one no lock.
- `data-aurora-readonly="plain"` on the root, or on any part of a page, shows the value as a line
  of text: the look Input, Textarea and Combobox had, tighter, without insets, control height or
  lock.
  - Find: `grep -rnE "readonly" src --include='*.svelte'`.
  - Decide per page: nothing on it is editable (a detail page), then `plain` on the page's
    container; one locked field among editable ones, or a form that opens for editing, then
    leave it.
- A class of your own on a read-only field (`h-*`, `min-h-*`, `px-*`, `border-0`) counts as it
  does on an editable one, in both looks. Only the end inset is the lock's (`pe-9`, as on an
  invalid field) while a lock is drawn.
  - Find: a read-only field with a class that flattens it, in the hits above.
  - Do: remove the class and use `plain`; a `min-h-*` or `px-*` left on the field keeps its
    space there.
- `forced-colors` always shows the box and the lock.
- Check: a form with one locked field, a detail page, each in Light and Dark.

```json aurora-entry
{
  "changes": [
    {
      "components": ["input", "textarea", "combobox"],
      "look": "changed",
      "was": "A read-only Input, Textarea or Combobox had no edge and no ground; the value stood at the inset of an editable one, with a lock.",
      "now": "It keeps the box of an editable one, with the quieter edge all other read-only fields have.",
      "why": "A read-only field looked different from one component to the next.",
      "keep": {
        "css": "[data-readonly]:is([data-slot=\"input\"], [data-slot=\"textarea\"], [data-slot=\"combobox-trigger\"]):not([data-aurora-readonly], [data-aurora-readonly] *) { --au-field-edge-readonly: transparent; --field-edge-readonly: transparent; --au-field-readonly-ground: transparent; --au-readonly-lock: 1; }"
      },
      "design": ["fields", "forms"]
    },
    {
      "components": ["date-field", "field-class", "money-field", "smart-field"],
      "look": "changed",
      "was": "A read-only smart field, DateField, PostcodeCity or input in FIELD_CLASS had its box and no lock.",
      "now": "A lock stands at its inline end, and at the start of a hero amount.",
      "why": "Nothing but a quieter edge told that the field cannot be changed.",
      "keep": {
        "css": ":where([data-aurora-brand], [data-theme]):where(:not([data-aurora-readonly], [data-aurora-readonly] *)) { --au-readonly-lock: 0; }"
      },
      "design": ["fields", "forms"]
    },
    {
      "components": ["date-field", "hero-field"],
      "look": "changed",
      "was": "A read-only hero date showed the calendar glyph of an editable one.",
      "now": "The lock stands in its place.",
      "keep": {
        "none": "defect",
        "why": "The glyph offered a calendar that did not open."
      },
      "design": ["fields"]
    },
    {
      "components": ["_shared", "number-field", "select", "styles", "tokens"],
      "look": "same",
      "why": "The shared lock, the tokens and the look axis behind it."
    }
  ]
}
```
