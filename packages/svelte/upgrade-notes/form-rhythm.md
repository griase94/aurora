# The fields of a form group stand at one pitch

- Fields inside `Fieldset.Root` sit 32 px apart, frame to next label, whatever they have to
  say. The container gives 16 px of it and the field the rest. A `Field.Root` with nothing to
  say is 6 px shorter, one with a description 4 px.
- Find: `grep -rn "Fieldset.Root" src`.
- Do: a grid or column of your own around the fields keeps `gap-4`; another gap shifts the
  pitch by the difference. A hand-made section (a `div` around the fields) opts in with the
  class `form-rows` beside `flex flex-col` or `grid`, which replaces its `gap-*`. On a row
  where a button stands beside a field, spread `formRhythmAttrs("tight")`, so both end on one
  line.
- Decide: the older, denser look is `rhythm="tight"` on the group or `formRhythm="tight"` on
  `AuroraRoot`; `snug` and `roomy` stand between and beyond.
- Check: a form with an error and one with a hint, on a phone.
