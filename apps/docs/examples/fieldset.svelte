<script lang="ts">
  import * as Fieldset from "@aurora/svelte/fieldset";
  import * as Field from "@aurora/svelte/field";
  import { Input } from "@aurora/svelte/input";
</script>

<Fieldset.Root variant="section" description="Where we send the membership card.">
  <Fieldset.Legend>Home address</Fieldset.Legend>
  <Field.Root name="street" required>
    <Field.Label>Street and number</Field.Label>
    <Input autocomplete="street-address" />
  </Field.Root>
  <Field.Root name="postcode" required width="xs">
    <Field.Label>Postcode</Field.Label>
    <Input autocomplete="postal-code" />
  </Field.Root>
</Fieldset.Root>
