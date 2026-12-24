<script lang="ts">
  import { Delta } from "@aurora/svelte/delta";
  import { StatCard } from "@aurora/svelte/stat-card";
</script>

<StatCard label="Donations" value="€4,120" format="money" sub="this year">
  {#snippet meta()}
    <Delta size="sm" value={4120} previous={3650} better="up" period="last year" />
  {/snippet}
</StatCard>
