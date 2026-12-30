<script lang="ts">
  import { SegmentedControl } from "@aurora/svelte/segmented-control";

  const items = [
    { value: "2025", label: "2025" },
    { value: "2026", label: "2026" },
  ];
  let value = $state("2026");
</script>

<SegmentedControl aria-label="Beitragsjahr" {items} bind:value />
