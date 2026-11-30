<script lang="ts">
  import { FactsTable } from "@aurora/svelte/facts-table";

  const rows = [
    { label: "Mitglied", value: "Anna Huber" },
    { label: "Beitragsjahr", value: "2026" },
    { label: "Betrag", value: "69,00 €" },
  ];
</script>

<FactsTable {rows} />
