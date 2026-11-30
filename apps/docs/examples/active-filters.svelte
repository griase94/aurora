<script lang="ts">
  import { ActiveFilters } from "@aurora/svelte/list-query";

  let items = $state([
    { key: "kategorie", label: "Kategorie", value: "Bewirtung", full: "Kategorie: Bewirtung" },
    { key: "beleg", label: "Beleg fehlt", value: "", full: "Beleg fehlt", flag: true as const },
  ]);
</script>

<ActiveFilters
  {items}
  onRemove={(key) => (items = items.filter((item) => item.key !== key))}
  onReset={() => (items = [])}
/>
