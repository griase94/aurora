<script lang="ts">
  import { Delta } from "@aurora/svelte/delta";
  import { StatCard } from "@aurora/svelte/stat-card";

  const euro = new Intl.NumberFormat("en", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const now = 4120;
  const lastYear = 3650; // can be 0: then the amount shows, printed by `format`
</script>

<StatCard label="Donations" value={euro.format(now)} format="money" sub="this year">
  {#snippet meta()}
    <Delta
      size="sm"
      value={now}
      previous={lastYear}
      better="up"
      period="last year"
      format={(amount) => euro.format(amount)}
    />
  {/snippet}
</StatCard>
