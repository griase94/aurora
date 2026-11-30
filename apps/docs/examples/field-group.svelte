<script lang="ts">
  import { FieldGroup } from "@aurora/svelte/field-group";
  import { Input } from "@aurora/svelte/input";
</script>

<div class="w-72">
  <FieldGroup label="Verwendungszweck" for="verwendungszweck" hint="Steht später auf dem Kontoauszug.">
    {#snippet children({ describedBy, invalid })}
      <Input id="verwendungszweck" placeholder="Beitrag 2026" aria-describedby={describedBy} aria-invalid={invalid} />
    {/snippet}
  </FieldGroup>
</div>
