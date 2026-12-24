<script lang="ts">
  import { AmountField } from "@aurora/svelte/hero-field";
  import { FieldGroup } from "@aurora/svelte/field-group";
</script>

<FieldGroup label="Betrag" for="betrag">
  {#snippet children({ describedBy })}
    <AmountField id="betrag" name="betrag" direction="out" sign="minus" aria-describedby={describedBy} />
  {/snippet}
</FieldGroup>
