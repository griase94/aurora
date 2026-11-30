<script lang="ts">
  import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
  import { IdChip } from "@aurora/svelte/id-chip";
</script>

<EntityList label="Mitgliederliste">
  <EntityRow role="listitem" title="Huber, Anna" href="/mitglieder/m-0001">
    {#snippet meta()}
      <IdChip value="M-0001" />
      <span>Ordentliches Mitglied</span>
      <span>seit 2024</span>
    {/snippet}
  </EntityRow>
  <EntityRow role="listitem" title="Berger, Julia" href="/mitglieder/m-0002">
    {#snippet meta()}
      <IdChip value="M-0002" />
      <span>Fördermitglied</span>
      <span>seit 2025</span>
    {/snippet}
  </EntityRow>
</EntityList>
