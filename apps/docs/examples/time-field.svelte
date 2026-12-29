<script lang="ts">
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { TimeField } from "@aurora/svelte/time-field";

  let start = $state("09:00");
  let end = $state("10:30");
</script>

<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] items-start gap-3">
  <FieldGroup label="Start" for="start">
    {#snippet children({ describedBy, invalid })}
      <TimeField id="start" name="start" bind:value={start} aria-describedby={describedBy} {invalid} />
    {/snippet}
  </FieldGroup>
  <FieldGroup label="End" for="end">
    {#snippet children({ describedBy, invalid })}
      <TimeField id="end" name="end" bind:value={end} durationFrom={start} aria-describedby={describedBy} {invalid} />
    {/snippet}
  </FieldGroup>
</div>
