<script lang="ts">
  import { IconSwap } from "@aurora/svelte/icon-swap";
  import Check from "@lucide/svelte/icons/check";
  import Copy from "@lucide/svelte/icons/copy";

  let copied = $state(false);
</script>

<button type="button" onclick={() => (copied = !copied)} class="inline-flex min-h-11 items-center gap-2">
  <IconSwap swapped={copied} label="Kopiert">
    {#snippet a()}<Copy />{/snippet}
    {#snippet b()}<Check />{/snippet}
  </IconSwap>
  Link kopieren
</button>
