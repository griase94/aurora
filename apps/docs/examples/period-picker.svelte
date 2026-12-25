<script lang="ts">
  import { PeriodPicker } from "@aurora/svelte/period-picker";

  let month = $state<string | null>("2026-03");
</script>

<PeriodPicker aria-label="Period" bind:value={month} min="2024-01" />
