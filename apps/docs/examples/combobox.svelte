<script lang="ts">
  import { Combobox } from "@aurora/svelte/combobox";
  import { FieldGroup } from "@aurora/svelte/field-group";

  const options = [
    { value: "bewirtung", label: "Bewirtung" },
    { value: "reisekosten", label: "Reisekosten" },
    { value: "veranstaltungen", label: "Veranstaltungen" },
  ];
  let value = $state(["bewirtung"]);
</script>

<FieldGroup label="Kategorie" for="kategorie">
  {#snippet children({ describedBy })}
    <Combobox id="kategorie" {options} bind:value aria-label="Kategorie" aria-describedby={describedBy} />
  {/snippet}
</FieldGroup>
