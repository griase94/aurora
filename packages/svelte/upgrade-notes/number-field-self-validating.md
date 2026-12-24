# NumberField holds one submit after it dropped an entry

- An entry that is no number (`22,,5`) is dropped on leaving the field and the last number comes
  back. A form with `novalidate`, or a submit button with `data-guard="off"`, saved that last
  number with the same click. Now the first submit after it is held: focus goes back to the field,
  a FieldGroup's line says why, and the next press goes through. A submit while the person is still
  typing puts the number so far into `value` and leaves the text alone; it is held, without a word,
  while the text is no number.
- The submit guard of the smart fields says a control's own `setCustomValidity` sentence instead of
  its general one.
- New: `onStateChange` tells the field's state while typing (`verdict`, `parsed`, `canonical`,
  `invalid`, `dirty`, `focused`, `dropped`), for a form's own check and for unsaved changes.
- Find: `grep -rln "<NumberField" src` lists the fields. For each, look at the form around it, which
  may be in a parent component: `grep -rnE "novalidate|data-guard|requestSubmit|\.submit\(\)" src`,
  and at Save buttons that send no submit: `grep -rn 'type="button"' src`.
- Do: give a submit button that saves nothing (Back, Delete) `formnovalidate`; it is never held. A
  Save button with `type="button"` is not held by the field: stop it while
  `verdict === "malformed" || (dropped && !focused)` and focus the field. A question before leaving with unsaved
  changes reads `parsed` and `verdict` instead of `value`.
- Check: type `22,,5` over a number and click Save. The first click stays, the second saves.

```json aurora-entry
{
  "changes": [
    {
      "components": ["number-field"],
      "look": "same",
      "why": "The new constants belong to the check before a submit. No class, style or default of the field changed."
    }
  ]
}
```
