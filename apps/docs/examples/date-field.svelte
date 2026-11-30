<script lang="ts">
  import { DateField } from "@aurora/svelte/date-field";
  import { FieldGroup } from "@aurora/svelte/field-group";
</script>

<FieldGroup label="Belegdatum" for="belegdatum" hint="Das Datum auf dem Kassenzettel.">
  {#snippet children({ describedBy })}
    <DateField id="belegdatum" name="belegdatum" aria-describedby={describedBy} />
  {/snippet}
</FieldGroup>
