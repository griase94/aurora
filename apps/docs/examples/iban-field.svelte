<script lang="ts">
  import { IbanField } from "@aurora/svelte/iban-field";
  import { FieldGroup } from "@aurora/svelte/field-group";
</script>

<div lang="de" class="w-[22rem] max-w-full">
  <FieldGroup label="IBAN" for="ibanfield-stage" hint="Für die Erstattung auf dein Konto.">
    {#snippet children({ describedBy, invalid })}
      <IbanField id="ibanfield-stage" name="ibanfield" value="DE89370400440532013000" {describedBy} {invalid} />
    {/snippet}
  </FieldGroup>
</div>
