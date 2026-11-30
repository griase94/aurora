<script lang="ts">
  import { Tabs } from "@aurora/svelte/tabs";

  const tabs = [
    { id: "stammdaten", label: "Stammdaten" },
    { id: "beitraege", label: "Beiträge", count: 3 },
    { id: "verlauf", label: "Verlauf" },
  ];
  let value = $state("beitraege");
</script>

<Tabs {tabs} bind:value aria-label="Mitglied-Reiter" />
