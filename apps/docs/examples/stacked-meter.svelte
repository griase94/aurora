<script lang="ts">
  import { StackedMeter } from "@aurora/svelte/meter";

  const parts = [
    { id: "paid", name: "Paid", count: 52, tone: "success" as const },
    { id: "open", name: "Open", count: 18, tone: "open" as const },
    { id: "overdue", name: "Overdue", count: 4, tone: "critical" as const },
  ];
</script>

<StackedMeter
  label="Fees"
  items={parts}
  getKey={(part) => part.id}
  getLabel={(part) => part.name}
  getValue={(part) => part.count}
  getTone={(part) => part.tone}
  legend="list"
/>
