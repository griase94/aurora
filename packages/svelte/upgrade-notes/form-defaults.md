# Forms start closer, and follow the screen

- The fields of a form (`Fieldset.Root`, or the class `form-rows`) stand 16 px apart on a phone
  and 20 px from 768 px on, frame to next label; it was 32 px everywhere. The value is
  `formRhythm="auto"`. A sentence under a field now moves what follows by up to a line.
  Two sections (`Fieldset.Root variant="section"`) in a form with the class `form-rows` follow:
  40 px apart on a phone, 48 px from 768 px on, 64 px as before at `regular`. In a stack of your
  own they come 4 to 8 px closer, and a section that ends with a plain empty field no longer
  stands closer to the next one than a section that ends with any other field.
  - Keep the older pitch, where nothing moves: `formRhythm="regular"` on `AuroraRoot`, or
    `rhythm="regular"` on one group. An app that calls `provideAurora` itself names it there, for
    dialogs and sheets, and as `data-aurora-form-rhythm="regular"` on `<html>`, for its pages.
    A part with a density of its own starts afresh, so name the rhythm there again:
    `{...formRhythmAttrs("regular")}`. Find: `grep -rnE "data-aurora-density|densityAttrs" src`.
  - An own rule that counts on 32 px reads `--au-form-row-gap` instead.
    Find: `grep -rnE "form-row-gap|formRhythm|rhythm=" src`.
- Below 360 px a smart field in such a form no longer keeps a second empty row at the closer
  pitches: every field stands at the same distance.
- In a column too narrow for one row, the two halves of a `PostcodeCity` stand 16 px apart, as
  two fields do; it was 12.
- The padding of a `CheckboxRow` in a form lies in the form's gap: the box stands at the pitch
  of the fields, 8 px closer than before, and two rows touch. What follows a group of checkboxes
  (`Fieldset.Root` in the form) stands a full pitch away.
- The quick picks of a `DateField` stand in the frame from 768 px on, where they fit, and in the
  row under it on a phone. The value is `quickAt="auto"`.
  - Keep them under the frame everywhere: `dateQuickAt="line"` on `AuroraRoot`.
  - In the frame they go with the first character, and a field that holds a date shows none. A
    test that presses a pick there, or a second one after the first, names `quickAt="line"` or
    clears the field first. Unit tests in happy-dom count as a wide screen (1024 px).
- The groups of an IBAN have a plain word space between them, in `IbanField` and `IbanText`.
  - Keep the tighter one: `tightGroups` on both.
- New: `numberSteppers` on `AuroraRoot` names where the step buttons of every `NumberField` stand.
- Check: the longest form of the app at 390 and 1440 px, once with an error in it.
