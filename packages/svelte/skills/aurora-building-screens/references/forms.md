# Forms

## Rules

1. **Every control has a label, its errors and its ids wired by the library**, through one of
   two wrappers. Which one depends on the control:
   - `Field.Root` (`@aurora/svelte/field`) for the controls that join a Field: `Input`,
     `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch`. The control takes its id,
     `name`, `required` and the error wiring from the Field; set none of them on the control.
   - `FieldGroup` (`@aurora/svelte/field-group`) for every other control, the specialised
     fields below included: `label`, `for` (the control's `id`) and `error` go on the group,
     and its `children` snippet hands `describedBy` and `invalid` to the control.
     The first list is complete for this version (a release that adds one names it in its
     notes); a control not on it goes in a `FieldGroup`, or, if it is a native control of your
     own, joins through `Field.Control`. A section with a legend is a `Fieldset`
     (`@aurora/svelte/fieldset`, `headingLevel` set; inside a Dialog or Sheet it is already 3,
     and the heading a caps label below the title).
2. **Specialised fields for specialised values:** `DateField` (ISO `YYYY-MM-DD` string, empty
   for none), `MoneyField` (integer minor units in `cents`), `IbanField`, `EmailField`,
   `SmartField`. Never a plain input with a hand-written parser for these.
3. **Native forms.** Every control takes `name` and submits through a native input; the form
   works with SvelteKit form actions and without JavaScript where the app allows.
4. **Errors stand on the field** (`error` on `Field.Root` or `FieldGroup`), in words that say
   how to fix it. A refusal that belongs to no field goes to `FormFooter`'s `nonFieldError`;
   a form with a footer of its own shows it as a `Callout` (`@aurora/svelte/callout`,
   `tone="critical"`, `role="alert"`) above the submit, cleared on the next submit. A toast
   is not where an input error goes.
5. **The submit stays enabled.** `FormFooter`'s `missing` names the empty required fields
   instead of disabling the button; `submitting` shows the busy state. Each gap is
   `{ label, target }`, the target the id of its control: a press while something is
   missing moves focus there instead of submitting.
6. **Secondary actions** go into `FormFooter`'s `secondary` snippet, before the submit. On a
   phone the footer stacks with the submit on top (the default `layout="stack"`), and every
   control in it is as wide as the buttons. A `sticky` footer lays the two side by side
   instead (its default `layout="inline"`).
7. **Dates have a plausible window.** `DateField`'s `plausible` is `"recent"` by default
   (about a year around today); a birth date takes `"past"`, a due date `"future"`, a fixed
   range `{ from, to }`. Use `bind:value` on your own `$state`: a one-way `value={data.x}`
   resets on every invalidation.
8. **Checkbox or Switch.** A choice that counts when the form is submitted is a `Checkbox`; a
   `Switch` is a setting that takes effect the moment it changes (with `pending` while it
   saves). A Switch inside a submitted form still posts like a checkbox (its `name`, plus
   `uncheckedValue` while off when set); use it there only where the app decided so.
9. **Checkbox lists on touch** use the 44 px row form where the library offers it.

## Worked example

```svelte
<script lang="ts">
  import * as Field from "@aurora/svelte/field";
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { Input } from "@aurora/svelte/input";
  import { DateField } from "@aurora/svelte/date-field";
  import { MoneyField } from "@aurora/svelte/money-field";
  import { FormFooter } from "@aurora/svelte/form-footer";

  let { form } = $props();
  let title = $state("");
  let date = $state("");
  let cents = $state<number | null>(null);
  const missing = $derived(
    [
      { open: !title, label: "Title", target: "entry-title" },
      { open: !date, label: "Date", target: "entry-date" },
      { open: cents === null, label: "Amount", target: "entry-amount" },
    ].filter((gap) => gap.open),
  );
</script>

<form method="POST">
  <!-- Input joins the Field: no id, name or aria-* on the control itself. -->
  <Field.Root for="entry-title" name="title" required error={form?.errors?.title}>
    <Field.Label>Title</Field.Label>
    <Input bind:value={title} />
  </Field.Root>

  <!-- DateField and MoneyField do not join a Field: the group labels and wires them. -->
  <FieldGroup label="Date" for="entry-date" required error={form?.errors?.date}>
    {#snippet children({ describedBy, invalid })}
      <DateField
        id="entry-date"
        name="date"
        required
        bind:value={date}
        plausible="past"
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

  <FormFooter {missing} submitLabel="Save" sticky />
</form>
```

Check the exact part names against `kit.json` before you copy this: the API is the
package's, this is the shape.
