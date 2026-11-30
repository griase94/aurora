<script lang="ts">
  import { ErrorSummary } from "@aurora/svelte/field-messages";

  const items = [
    { key: "betrag", label: "Betrag", message: "Gib einen Betrag über 0,00 € ein.", target: "betrag" },
    { key: "datum", label: "Belegdatum", message: "Das Datum fehlt noch.", target: "belegdatum" },
  ];
</script>

<ErrorSummary {items} />
