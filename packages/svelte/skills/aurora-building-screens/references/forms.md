# Forms

## Rules

1. **Every control sits in a `Field`** (`@aurora/svelte/field`): `Field.Root` gives the
   label, the description, the error and the ids to the control inside it. A group of
   controls under one label is a `FieldGroup` (`@aurora/svelte/field-group`); a section with a
   legend is a `Fieldset` (`@aurora/svelte/fieldset`, `headingLevel` set).
2. **Specialised fields for specialised values:** `DateField` (ISO `YYYY-MM-DD` string, empty
   for none), `MoneyField` (integer minor units in `cents`), `IbanField`, `EmailField`,
   `SmartField`. Never a plain input with a hand-written parser for these.
3. **Native forms.** Every control takes `name` and submits through a native input; the form
   works with SvelteKit form actions and without JavaScript where the app allows.
4. **Errors stand on the field** (`error` on `Field.Root`), in words that say how to fix it.
   A form-wide refusal goes to `FormFooter`'s `nonFieldError`. A toast is not where an input
   error goes.
5. **The submit stays enabled.** `FormFooter`'s `missing` names the empty required fields
   instead of disabling the button; `submitting` shows the busy state.
6. **Secondary actions** go into `FormFooter`'s `secondary` snippet, before the submit. On a
   phone the footer stacks with the submit on top (the default `layout="stack"`), and every
   control in it is as wide as the buttons.
7. **Dates have a plausible window.** `DateField`'s `plausible` is `"recent"` by default
   (about a year around today); a birth date takes `"past"`, a due date `"future"`, a fixed
   range `{ from, to }`. Use `bind:value` on your own `$state`: a one-way `value={data.x}`
   resets on every invalidation.
8. **Checkbox lists on touch** use the 44 px row form where the library offers it.

## Worked example

```svelte
<script lang="ts">
  import * as Field from "@aurora/svelte/field";
  import { DateField } from "@aurora/svelte/date-field";
  import { MoneyField } from "@aurora/svelte/money-field";
  import { FormFooter } from "@aurora/svelte/form-footer";

  let { form } = $props();
  let date = $state("");
  let cents = $state<number | null>(null);
  const missing = $derived([!date && "Date", cents === null && "Amount"].filter(Boolean));
</script>

<form method="POST">
  <Field.Root name="date" required error={form?.errors?.date}>
    <Field.FieldLabel>Date</Field.FieldLabel>
    <DateField name="date" bind:value={date} plausible="past" />
  </Field.Root>
  <Field.Root name="amount" required error={form?.errors?.amount}>
    <Field.FieldLabel>Amount</Field.FieldLabel>
    <MoneyField id="amount" name="amount" bind:cents />
  </Field.Root>
  <FormFooter {missing} submitLabel="Save" sticky />
</form>
```

Check the exact part names against `kit.json` before you copy this: the API is the
package's, this is the shape.
