<script lang="ts">
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { NumberField } from "@aurora/svelte/number-field";

  let hours = $state<number | null>(1.5);
</script>

<FieldGroup label="Hours" for="hours">
  {#snippet children({ describedBy })}
    <NumberField id="hours" bind:value={hours} min={0} max={24} step={0.25} unit="h" aria-describedby={describedBy} />
  {/snippet}
</FieldGroup>
