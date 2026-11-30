<script lang="ts">
  import { OptionGrid } from "@aurora/svelte/option-grid";

  const options = [
    { value: "beleg", label: "Beleg fehlt" },
    { value: "betrag", label: "Betrag stimmt nicht" },
    { value: "sonstiges", label: "Sonstiges" },
  ];
  let value = $state("beleg");
</script>

<OptionGrid legend="Grund der Ablehnung" name="grund" {options} bind:value />
