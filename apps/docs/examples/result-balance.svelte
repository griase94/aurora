<script lang="ts">
  import { ResultBalance } from "@aurora/svelte/result-balance";
  import FileText from "@lucide/svelte/icons/file-text";
  import Lock from "@lucide/svelte/icons/lock";

  const rows = [
    { label: "Buchungen anonymisiert", value: 14, icon: FileText },
    { label: "Übersprungen: festgeschriebene Jahre", value: 3, icon: Lock, tone: "skip" as const },
  ];
</script>

<ResultBalance title="Pseudonymisierung abgeschlossen" subtitle="Julia Brenner" {rows} footnote="Audit-Hash-Kette intakt" />
