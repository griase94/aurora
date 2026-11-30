<script lang="ts">
  import { EntityList, EntityRow } from "@aurora/svelte/entity-row";
  import { IdChip } from "@aurora/svelte/id-chip";
  import { Money } from "@aurora/svelte/money-display";
  import { StatusPill } from "@aurora/svelte/status-pill";
</script>

<EntityList label="Rechnungsliste">
  <EntityRow role="listitem" title="Standmiete Sommerfest" href="/rechnungen/r-2026-001">
    {#snippet meta()}
      <IdChip value="R-2026-001" />
      <span>fällig 12.07.2026</span>
    {/snippet}
    {#snippet trailing()}
      <StatusPill tone="success" dot>Bezahlt</StatusPill>
      <Money valueInCents={6_900} kind="einnahme" class="text-lead font-semibold" />
    {/snippet}
  </EntityRow>
</EntityList>
