<script lang="ts">
  import { Tabs } from "@aurora/svelte/tabs";

  const sections = [
    { id: "stammdaten", title: "Stammdaten", text: "Mitglied seit 2019." },
    { id: "beitraege", title: "Beiträge", open: 3, text: "Drei sind offen." },
    { id: "verlauf", title: "Verlauf", text: "Zuletzt geändert im Mai." },
  ];
  let value = $state("beitraege");
</script>

<Tabs
  aria-label="Mitglied-Reiter"
  items={sections}
  getKey={(section) => section.id}
  getLabel={(section) => section.title}
  getCount={(section) => section.open}
  bind:value
>
  {#snippet panel(section)}
    <p class="mt-6">{section.text}</p>
  {/snippet}
</Tabs>
