# NumberField holds one submit after it dropped an entry

- An entry that is no number (`22,,5`) is dropped on leaving the field and the last number comes
  back. A form with `novalidate`, or a submit button with `data-guard="off"`, saved that last
  number with the same click. Now the first submit after it is held: focus goes back to the field,
  its sentence says why, and the next press goes through. A submit from inside the field
  (`requestSubmit()`) also takes the typed number into `value` first.
- New: `onStateChange` tells the field's state while typing (`verdict`, `parsed`, `canonical`,
  `invalid`, `dirty`, `focused`, `refusing`), for a form's own check and for unsaved changes.
- Find: `grep -rln "<NumberField" src | xargs grep -nE "novalidate|data-guard|requestSubmit"`.
- Do: give a submit button that saves nothing (Back, Delete) `formnovalidate`; it is never held. A
  Save button with `type="button"` sends no submit: stop it while `refusing` is true. A question
  before leaving with unsaved changes reads `parsed` and `verdict` instead of `value`.
- Check: type `22,,5` over a number and click Save. The first click stays, the second saves.
