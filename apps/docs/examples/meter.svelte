<script lang="ts">
  import { Meter } from "@aurora/svelte/meter";

  const euros = (amount: number) =>
    amount.toLocaleString("en", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
</script>

<div class="flex max-w-md flex-col gap-6">
  <Meter label="Receipts checked" value={18} max={24} />
  <Meter label="Travel budget" meaning="limit" value={5100} max={6000} format={euros} />
</div>
