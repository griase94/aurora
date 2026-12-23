<script lang="ts">
  import { Tabs, tabId, tabPanelId } from "@aurora/svelte/tabs";

  const tabs = [
    { id: "stammdaten", label: "Stammdaten" },
    { id: "beitraege", label: "Beiträge", count: 3 },
    { id: "verlauf", label: "Verlauf" },
  ];
  let value = $state("beitraege");
</script>

<Tabs {tabs} bind:value aria-label="Mitglied-Reiter" />
<div
  role="tabpanel"
  id={tabPanelId(value)}
  aria-labelledby={tabId(value)}
  tabindex="0"
>
  {tabs.find((tab) => tab.id === value)?.label}
</div>
