<script lang="ts">
  import { Callout } from "@aurora/svelte/callout";
  import LockIcon from "@lucide/svelte/icons/lock";
</script>

<Callout tone="neutral" title="Buchungsjahr 2025 ist festgeschrieben." subtitle="Einträge aus diesem Jahr können nicht mehr geändert werden (GoBD).">
  {#snippet icon()}<LockIcon />{/snippet}
</Callout>
