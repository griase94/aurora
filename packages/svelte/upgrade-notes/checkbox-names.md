# Checkbox: `class` is the whole control

- `class` on a Checkbox styles the whole control now, as on every other component; before, it
  styled the drawn box. The box takes `boxProps={{ class }}`, the element around the words
  `labelProps={{ class }}`. `labelClass` and `contentClass` still work and warn in development.
- Find: `grep -rnE "<Checkbox( |$)" src`, and in tests and scripts
  `grep -rnE "labelClass|contentClass" src`.
- Do: `pnpm exec aurora-codemods --rule choice-controls --write src`, before anyone writes a
  `class` for the whole control. It moves `class` first, then the two old names, and lists what it
  leaves: tags with a spread, and tags with an old and a new name. Finish those and run it again:
  until then some `labelClass` stay. A wrapper of your own that passes `class` on to a Checkbox
  needs a look by hand.
- Do: keep the comment `aurora-codemods choice-controls/checkbox` where the codemod writes it. It
  tells a later run that `class` in that file is the new one. A file written after the change gets
  the same line, or leave this rule out of later runs. Where the codemod moved a `class` that was
  written for the whole control, move it back and put the comment
  `aurora-codemods choice-controls/checkbox` above the import.
- Do: where the note on the choice controls says `labelClass`, write `class`.
- Check: the size and the margins of every Checkbox that had a `class`. New beside the names:
  `invalid`, `description` and the sizes `lg` and `xl`.
- On screen, nothing to do: the error line of a `RadioGroup` starts with the alert icon, as a
  Checkbox's does, and its own sentence ends with a full stop ("Choose one option."), as does a
  `Textarea`'s over its limit ("15 characters too many."); a test that compares these texts needs
  the stop. A word longer than its column breaks inside the label of a Checkbox and a CheckboxRow.

```json aurora-entry
{
  "changes": [
    {
      "components": ["radio-group"],
      "look": "changed",
      "was": "The error line of a RadioGroup was its sentence alone.",
      "now": "It starts with the alert icon, as the line of every other field does.",
      "keep": {
        "css": "[data-slot=\"radio-group-error\"][data-slot] > svg { display: none; }"
      },
      "design": ["fields", "forms"]
    },
    {
      "components": ["checkbox"],
      "look": "changed",
      "was": "A word longer than its column ran out of the label.",
      "now": "It breaks inside the label.",
      "keep": {
        "none": "defect",
        "why": "The end of the word lay on what stands beside it."
      },
      "design": ["fields"]
    },
    {
      "components": [
        "field",
        "list-query",
        "list-toolbar",
        "selection-bar",
        "textarea"
      ],
      "look": "same",
      "why": "They use the new class names of the Checkbox. Two sentences end with a full stop."
    }
  ],
  "codemods": ["choice-controls"]
}
```
