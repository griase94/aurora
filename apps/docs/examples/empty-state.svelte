<script lang="ts">
  import { EmptyState } from "@aurora/svelte/empty-state";
  import { Button } from "@aurora/svelte/button";
  import UsersIcon from "@lucide/svelte/icons/users";
</script>

<div class="w-full max-w-md">
  <EmptyState headingLevel={3} title="Noch keine Mitglieder" description="Leg das erste Mitglied an – Beiträge und Erinnerungen bauen darauf auf.">
    {#snippet icon()}<UsersIcon />{/snippet}
    {#snippet action()}<Button size="cta">Mitglied anlegen</Button>{/snippet}
  </EmptyState>
</div>
