<script lang="ts">
  import { Button } from "@aurora/svelte/button";
  import { StickyActionBar } from "@aurora/svelte/sticky-action-bar";
  import Check from "@lucide/svelte/icons/check";
</script>

<StickyActionBar desktop="inset">
  3 ausgewählt
  {#snippet actions()}
    <Button variant="primary" tone="success"><Check />Als bezahlt markieren</Button>
  {/snippet}
</StickyActionBar>
