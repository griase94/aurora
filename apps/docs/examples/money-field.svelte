<script lang="ts">
  import { MoneyField } from "@aurora/svelte/money-field";
  import { FieldGroup } from "@aurora/svelte/field-group";
</script>

<div lang="de" class="w-64 max-w-full">
  <FieldGroup label="Betrag" for="moneyfield-stage" hint="Mehrere Belege? Einfach mit + rechnen.">
    {#snippet children({ describedBy, invalid })}
      <MoneyField id="moneyfield-stage" name="moneyfield" cents={2460} {describedBy} {invalid} />
    {/snippet}
  </FieldGroup>
</div>
