<script lang="ts">
  import { FilterChips } from "@aurora/svelte/filter-chips";

  const options = [
    { value: "offen", label: "Offen" },
    { value: "bezahlt", label: "Bezahlt" },
  ];
  let value = $state(["offen"]);
</script>

<FilterChips mode="multiple" {options} bind:value />
