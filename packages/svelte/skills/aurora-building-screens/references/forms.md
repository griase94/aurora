# Forms

## Rules

1. **Every control has a label, its errors and its ids wired by the library**, through one of
   two wrappers. Which one depends on the control:
   - `Field.Root` (`@aurora/svelte/field`) for the controls that join a Field: `Input`,
     `Textarea`, `Select`, `Combobox`, `Checkbox`, `RadioGroup`, `SegmentedControl`,
     `Switch`, `FileField`, `TimeField`. The control takes its id, `name`, `required` and the
     error wiring from the Field; set none of them on the control.
   - `FieldGroup` (`@aurora/svelte/field-group`) for every other control, the specialised
     fields below included: `label`, `for` (the control's `id`) and `error` go on the group,
     and its `children` snippet hands `describedBy` and `invalid` to the control. The names
     differ, and the control's card has them: `MoneyField`, `IbanField` and `EmailField` take
     `{describedBy} {invalid}`, a `DateField` and a native control take them as
     `aria-describedby` and `aria-invalid`. A control of the app's own takes both as props and sets
     them on the element that gets the focus, or nobody hears that its value was refused.
     The first list is complete for this version for the controls that join by themselves
     (a test in the library holds it against the code). `NumberField` joins too, through the
     `Input` inside it; either wrapper shows under the field why a number was refused or
     changed. Any other control goes in a `FieldGroup`, or, if it is a
     native control of your own, joins through `Field.Control`. A section with a legend is a `Fieldset`
     (`@aurora/svelte/fieldset`, `headingLevel` set; inside a Dialog or Sheet it is already 3,
     and the heading a caps label below the title). A bare `Label` is only for a control
     with nothing else to wire: no hint, no error, not required.
2. **Specialised fields for specialised values.** Never a plain input with a hand-written
   parser for one of these:

   | The value                                            | The field                                                                              |
   | ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
   | A date                                               | `DateField`: an ISO `YYYY-MM-DD` string, empty for none                                |
   | A period of days, from and to                        | `DateRangeField`: `{ from, to }`, both labels included, so no wrapper goes around it   |
   | A time of day                                        | `TimeField`: an `HH:mm` string, empty for none; `durationFrom` makes it an end         |
   | An amount of money                                   | `MoneyField`: integer minor units in `cents` (`AmountField` only as a form's headline) |
   | A quantity, a rate, a percentage, days or hours      | `NumberField`: `number \| null`, with `unit`, `min`, `max` and `step`                  |
   | An IBAN                                              | `IbanField`                                                                            |
   | An email address                                     | `EmailField`                                                                           |
   | A postcode with its town                             | `PostcodeCity`: one row that labels both halves itself, so no wrapper goes around it   |
   | One file (a photo, a PDF)                            | `FileField`: one `File`; `stored` for one the server has                               |
   | A structured value of the app's own (a code, a mask) | `SmartField`, the shell the library's smart fields are built on                        |

   A number is not an `Input` with `type="number"` or `inputmode="decimal"`: `NumberField`
   reads it as the reader's language writes it and posts the plain number. Two things about
   it shape the form around it. Its `value` moves when an entry is finished (leaving the
   field, Enter, a step), never while a number is half typed: a guard against leaving with
   unsaved input that compares bound values also listens for `input` on this field, or it
   misses the number being typed. And an entry it cannot read is dropped: the last number
   comes back, and the first submit after that is held once, in a form with `novalidate`
   too, with the reason under the field; the next press saves. So a submit button that
   saves nothing (Back, Delete) takes `formnovalidate`: it is never held. A Save button
   with `type="button"` sends no submit that could be held: it reads `dropped` from the
   field's `onStateChange` before it saves. Digits that are a
   name and not an amount (a phone number, a membership number) stay an `Input`. Two rarer
   cases have a page of their own: the one headline amount of an entry form (`AmountField`
   beside a `DateField` with `size="hero"`, both in a `HeroPair`; among other fields
   `size="strong"` on both keeps their height and only firms the figure), and an obligation with two
   ways through, such as a receipt or a reason for going without one (`GateLine`).

3. **The fields of a form stand at one pitch**, from a field's frame to the next label.
   Fields inside a `Fieldset` have it by themselves. A stack of your own takes the class
   `form-rows` on the element that stacks the fields, beside `flex flex-col` or `grid`, and
   no `gap-*`: the class sets the gap the pitch counts on. Without one of the two, each
   field keeps its own height and the rows drift. The pitch has a name and the app chooses
   it once. `auto`, the default, follows the screen: `dense` (12 px) on a phone, `snug` from
   768 px on; inside a Dialog or Sheet it is `dense` on a phone and `tight` from there, so
   leave the rhythm out there. All of these keep little room, and a sentence under a field,
   a hint or an error, moves the rows below it. At `regular` and `roomy` that line fits
   inside the pitch, so nothing moves when it appears. An app that wants another pitch than
   the default names it at the root: `formRhythm` on `AuroraRoot`. When a person says the default
   itself looks wrong, that is a gap although it works as designed (`refinement`, the skill
   `aurora-reporting-gaps`), and the value at the root is its workaround. An app that calls
   `provideAurora` instead gives `formRhythm` there and also spreads
   `{...formRhythmAttrs(name)}` on its root element. Set both: the provider's value reaches
   the dialogs, the sheets and every `Fieldset`, the attribute the `form-rows` stacks on the
   pages. `rhythm` on a `Fieldset` or `{...formRhythmAttrs("roomy")}` on a form
   (`@aurora/svelte/field-group`) is for the one form the app decided to set apart, not for
   making a screen look right. A row where a button stands beside a field takes
   `{...formRhythmAttrs("tight")}`, so both end on one line.
4. **Native forms.** Every control takes `name` and submits through a native input; the form
   works with SvelteKit form actions and without JavaScript where the app allows.
5. **Errors stand on the field** (`error` on `Field.Root` or `FieldGroup`), in words that say
   how to fix it. A refusal that belongs to no field goes to `FormFooter`'s `nonFieldError`;
   a form with a footer of its own shows it as a `Callout` (`@aurora/svelte/callout`,
   `tone="critical"`, `role="alert"`) above the submit, cleared on the next submit. An input
   error gets no toast, not even beside the field's. The error takes the hint's place. Where
   the hint says how to fill the field in (a password's rules, where the number stands on the
   card), the field takes `keepHint` (`keepDescription` on `Field.Root`) and shows both; a
   hint that says what the value is for does not.
6. **The submit stays enabled.** `FormFooter`'s `missing` names the empty required fields
   instead of disabling the button; `submitting` shows the busy state. Each gap is
   `{ label, target }`, the target the id of its control: a press while something is
   missing moves focus there instead of submitting.
7. **Secondary actions** go into `FormFooter`'s `secondary` snippet, before the submit. On a
   phone the footer stacks them, the submit at the bottom next to the thumb, as in a dialog
   (the default `layout="stack"`), and every control in it is as wide as the buttons. A `sticky` footer lays the two side by side
   instead (its default `layout="inline"`).
   A submit that stands alone fills the footer up to a form's width by itself: give it no
   width class.
8. **Dates have a plausible window, and the common day is one tap.** `DateField`'s
   `plausible` is `"recent"` by default (about a year around today); a birth date takes
   `"past"`, a due date `"future"`, a fixed range `{ from, to }`. A date that is nearly always
   today or yesterday takes `quick={["today", "yesterday"]}` (`"tomorrow"` exists too); a
   pick outside the field's bounds is not drawn. Where the picks stand is the app's setting
   at the root (`dateQuickAt`), `quickAt` on one field the exception. Use `bind:value` on
   your own `$state`: a one-way `value={data.x}` resets on every invalidation.
9. **Checkbox or Switch.** A choice that counts when the form is submitted is a `Checkbox`; a
   `Switch` is a setting that takes effect the moment it changes (with `pending` while it
   saves). A Switch inside a submitted form still posts like a checkbox (its `name`, plus
   `uncheckedValue` while off when set); use it there only where the app decided so.
10. **Checkbox lists on touch** use the 44 px row form where the library offers it.
11. **Every row of a form is filled.** A control alone in its row takes the whole of it, a
    date and the submit included: a narrow one between full-width neighbours reads as a
    mistake, most of all on a phone. Values that belong together share a row, and there the
    widths follow the values: a short one (`Input`'s `width`, or a narrow cell) beside a
    neighbour that takes the rest, as the house number stands beside the street.

## Worked example

```svelte
<script lang="ts">
  import * as Field from "@aurora/svelte/field";
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { Input } from "@aurora/svelte/input";
  import { DateField } from "@aurora/svelte/date-field";
  import { MoneyField } from "@aurora/svelte/money-field";
  import { NumberField } from "@aurora/svelte/number-field";
  import { FormFooter } from "@aurora/svelte/form-footer";

  let { form } = $props();
  let title = $state("");
  let date = $state("");
  let cents = $state<number | null>(null);
  let hours = $state<number | null>(null);
  const missing = $derived(
    [
      { open: !title, label: "Title", target: "entry-title" },
      { open: !date, label: "Date", target: "entry-date" },
      { open: cents === null, label: "Amount", target: "entry-amount" },
    ].filter((gap) => gap.open),
  );
</script>

<!-- form-rows gives the fields one pitch; it replaces a gap-* of your own. -->
<form method="POST" class="form-rows flex flex-col">
  <!-- Input joins the Field: no id, name or aria-* on the control itself. -->
  <Field.Root for="entry-title" name="title" required error={form?.errors?.title}>
    <Field.Label>Title</Field.Label>
    <Input bind:value={title} />
  </Field.Root>

  <!-- The specialised fields go in a FieldGroup: it labels them and hands them the wiring. -->
  <FieldGroup label="Date" for="entry-date" required error={form?.errors?.date}>
    {#snippet children({ describedBy, invalid })}
      <DateField
        id="entry-date"
        name="date"
        required
        bind:value={date}
        plausible="past"
        quick={["today", "yesterday"]}
        aria-describedby={describedBy}
        aria-invalid={invalid}
      />
    {/snippet}
  </FieldGroup>
  <FieldGroup label="Amount" for="entry-amount" required error={form?.errors?.amount}>
    {#snippet children({ describedBy, invalid })}
      <MoneyField id="entry-amount" name="amount" required bind:cents {describedBy} {invalid} />
    {/snippet}
  </FieldGroup>
  <FieldGroup label="Hours" for="entry-hours" error={form?.errors?.hours}>
    {#snippet children({ describedBy, invalid })}
      <NumberField
        id="entry-hours"
        name="hours"
        bind:value={hours}
        unit="h"
        min={0}
        step={0.25}
        aria-describedby={describedBy}
        {invalid}
      />
    {/snippet}
  </FieldGroup>

  <FormFooter {missing} submitLabel="Save" sticky />
</form>
```

Check the exact names against the cards (`pnpm exec aurora-skills component <Name>`) before
you copy this: the API is the package's, this is the shape.
